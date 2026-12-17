import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { PurchaseOrder } from './purchaseOrder.model.js';
import { receiveStock } from '../inventory/inventory.service.js';
import { createNotification } from '../notifications/notification.service.js';

const router = Router();
router.use(authenticate);

const createPoSchema = z.object({
  supplierId: z.string(),
  warehouseId: z.string(),
  expectedDate: z.string().optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        quantity: z.number().positive(),
        unitPrice: z.number().min(0),
        batchNumber: z.string().optional(),
        expiryDate: z.string().optional(),
      })
    )
    .min(1),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.PO_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;

    const [items, total] = await Promise.all([
      PurchaseOrder.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('supplierId', 'name')
        .populate('warehouseId', 'name code')
        .populate('items.productId', 'name sku')
        .lean(),
      PurchaseOrder.countDocuments(filter),
    ]);
    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.PO_WRITE),
  validate(createPoSchema),
  asyncHandler(async (req, res) => {
    const totalAmount = req.body.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const orderNumber = `PO-${Date.now().toString(36).toUpperCase()}`;

    const po = await PurchaseOrder.create({
      ...req.body,
      orderNumber,
      totalAmount,
      status: 'DRAFT',
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Purchase order created', data: po });
  })
);

router.post(
  '/:id/submit',
  requirePermission(PERMISSIONS.PO_WRITE),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId, status: 'DRAFT' },
      { $set: { status: 'SUBMITTED' } },
      { new: true }
    );
    if (!po) throw new AppError('Draft purchase order not found', 404, 'PO_NOT_FOUND');
    return sendSuccess(res, { message: 'Purchase order submitted', data: po });
  })
);

router.post(
  '/:id/approve',
  requirePermission(PERMISSIONS.PO_APPROVE),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.organizationId,
        status: { $in: ['DRAFT', 'SUBMITTED'] },
      },
      { $set: { status: 'APPROVED', approvedBy: req.user._id } },
      { new: true }
    );
    if (!po) throw new AppError('Purchase order not eligible for approval', 404, 'PO_NOT_FOUND');

    await createNotification({
      organizationId: req.organizationId,
      type: 'PO_UPDATE',
      severity: 'INFO',
      title: `PO Approved: ${po.orderNumber}`,
      message: `Purchase Order ${po.orderNumber} has been approved for receiving.`,
      entityType: 'PurchaseOrder',
      entityId: po._id,
    });

    return sendSuccess(res, { message: 'Purchase order approved', data: po });
  })
);

router.post(
  '/:id/receive',
  requirePermission(PERMISSIONS.INVENTORY_RECEIVE),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    });
    if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');

    if (po.status === 'RECEIVED' || po.status === 'COMPLETED') {
      return sendSuccess(res, { message: 'Purchase order already received (idempotent)', data: po });
    }
    if (po.status !== 'APPROVED') {
      throw new AppError('Purchase order must be APPROVED before receiving', 409, 'PO_INVALID_STATUS');
    }

    const batchesCreated = [];
    for (let idx = 0; idx < po.items.length; idx++) {
      const item = po.items[idx];
      const batchNumber =
        req.body?.items?.[idx]?.batchNumber ||
        item.batchNumber ||
        `${po.orderNumber}-${idx + 1}`;
      const expiryDate = req.body?.items?.[idx]?.expiryDate || item.expiryDate;

      const resReceive = await receiveStock({
        organizationId: req.organizationId,
        productId: item.productId,
        warehouseId: po.warehouseId,
        supplierId: po.supplierId,
        purchaseOrderId: po._id,
        batchNumber,
        expiryDate,
        quantity: item.quantity,
        unitCost: item.unitPrice,
        referenceType: 'PURCHASE_ORDER',
        referenceId: po._id,
        referenceNumber: po.orderNumber,
        idempotencyKey: `po-receive:${po._id}:${item.productId}:${idx}`,
        reason: `Received from ${po.orderNumber}`,
        performedBy: req.user._id,
      });

      item.receivedQty = item.quantity;
      if (resReceive.batch) batchesCreated.push(resReceive.batch);
    }

    po.status = 'RECEIVED';
    po.receivedAt = new Date();
    await po.save();

    await createNotification({
      organizationId: req.organizationId,
      type: 'PO_UPDATE',
      severity: 'INFO',
      title: `PO Received: ${po.orderNumber}`,
      message: `All items from ${po.orderNumber} have been received into inventory.`,
      entityType: 'PurchaseOrder',
      entityId: po._id,
    });

    return sendSuccess(res, { message: 'Purchase order received', data: { po, batches: batchesCreated } });
  })
);

router.post(
  '/:id/complete',
  requirePermission(PERMISSIONS.PO_APPROVE),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId, status: 'RECEIVED' },
      { $set: { status: 'COMPLETED' } },
      { new: true }
    );
    if (!po) throw new AppError('Received purchase order not found', 404, 'PO_NOT_FOUND');
    return sendSuccess(res, { message: 'Purchase order completed', data: po });
  })
);

export default router;
