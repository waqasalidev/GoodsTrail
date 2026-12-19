import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { getNextOrderNumber } from '../../utils/sequence.js';
import { PurchaseOrder } from './purchaseOrder.model.js';
import { Supplier } from '../suppliers/supplier.model.js';
import { Warehouse } from '../warehouses/warehouse.model.js';
import { Product } from '../products/product.model.js';
import { receiveStock } from '../inventory/inventory.service.js';
import { createNotification } from '../notifications/notification.service.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const poItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().positive(),
  unitPrice: z.number().min(0),
  tax: z.number().min(0).optional(),
  discount: z.number().min(0).optional(),
  batchNumber: z.string().optional(),
  expiryDate: z.string().optional(),
});

const createPoSchema = z.object({
  supplierId: z.string(),
  warehouseId: z.string(),
  expectedDate: z.string().optional(),
  tax: z.number().min(0).optional(),
  discount: z.number().min(0).optional(),
  notes: z.string().optional(),
  items: z.array(poItemSchema).min(1),
});

const receivePoSchema = z.object({
  idempotencyKey: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().optional(),
        quantity: z.number().positive().optional(),
        batchNumber: z.string().optional(),
        expiryDate: z.string().optional(),
      })
    )
    .optional(),
});

const computeTotals = (items, orderTax = 0, orderDiscount = 0) => {
  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const totalAmount = Math.max(0, subtotal + orderTax - orderDiscount);
  return { subtotal, totalAmount };
};

router.get(
  '/',
  requirePermission(PERMISSIONS.PO_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) filter.orderNumber = { $regex: req.query.search, $options: 'i' };

    const [items, total] = await Promise.all([
      PurchaseOrder.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('supplierId', 'name email')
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
    const [supplier, warehouse] = await Promise.all([
      Supplier.findOne({ _id: req.body.supplierId, organizationId: req.organizationId }).lean(),
      Warehouse.findOne({ _id: req.body.warehouseId, organizationId: req.organizationId }).lean(),
    ]);
    if (!supplier) throw new AppError('Supplier not found in organization', 404, 'SUPPLIER_NOT_FOUND');
    if (!warehouse) throw new AppError('Warehouse not found in organization', 404, 'WAREHOUSE_NOT_FOUND');

    const productIds = req.body.items.map((i) => i.productId);
    const validProducts = await Product.countDocuments({
      _id: { $in: productIds },
      organizationId: req.organizationId,
    });
    if (validProducts !== new Set(productIds).size) {
      throw new AppError('One or more products not found in organization', 404, 'PRODUCT_NOT_FOUND');
    }

    const { subtotal, totalAmount } = computeTotals(
      req.body.items,
      req.body.tax || 0,
      req.body.discount || 0
    );
    const orderNumber = await getNextOrderNumber(req.organizationId, 'PO');

    const po = await PurchaseOrder.create({
      ...req.body,
      orderNumber,
      subtotal,
      totalAmount,
      status: 'DRAFT',
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'PO_CREATED',
      entityType: 'PurchaseOrder',
      entityId: po._id,
      metadata: { orderNumber, totalAmount },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Purchase order created', data: po });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.PO_READ),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    })
      .populate('supplierId', 'name email phone contactName')
      .populate('warehouseId', 'name code')
      .populate('items.productId', 'name sku unitOfMeasure')
      .populate('createdBy', 'name email')
      .populate('approvedBy', 'name email')
      .lean();
    if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');
    return sendSuccess(res, { data: po });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.PO_WRITE),
  validate(createPoSchema.partial()),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');
    if (po.status !== 'DRAFT') {
      throw new AppError('Only DRAFT purchase orders can be edited', 409, 'PO_INVALID_STATUS');
    }

    if (req.body.supplierId) po.supplierId = req.body.supplierId;
    if (req.body.warehouseId) po.warehouseId = req.body.warehouseId;
    if (req.body.expectedDate !== undefined) po.expectedDate = req.body.expectedDate;
    if (req.body.notes !== undefined) po.notes = req.body.notes;
    if (req.body.tax !== undefined) po.tax = req.body.tax;
    if (req.body.discount !== undefined) po.discount = req.body.discount;
    if (req.body.items) po.items = req.body.items;

    const { subtotal, totalAmount } = computeTotals(po.items, po.tax, po.discount);
    po.subtotal = subtotal;
    po.totalAmount = totalAmount;
    await po.save();

    return sendSuccess(res, { message: 'Purchase order updated', data: po });
  })
);

router.post(
  '/:id/submit',
  requirePermission(PERMISSIONS.PO_WRITE),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId, status: 'DRAFT' },
      { $set: { status: 'SUBMITTED' } },
      { returnDocument: 'after' }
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
      { returnDocument: 'after' }
    );
    if (!po) throw new AppError('Purchase order not eligible for approval', 409, 'PO_INVALID_STATUS');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'PO_APPROVED',
      entityType: 'PurchaseOrder',
      entityId: po._id,
      metadata: { orderNumber: po.orderNumber },
    });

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
  '/:id/cancel',
  requirePermission(PERMISSIONS.PO_WRITE),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.organizationId,
        status: { $in: ['DRAFT', 'SUBMITTED', 'APPROVED'] },
      },
      { $set: { status: 'CANCELLED', cancelledAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!po) {
      throw new AppError('Only unreceived purchase orders can be cancelled', 409, 'PO_INVALID_STATUS');
    }

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'PO_CANCELLED',
      entityType: 'PurchaseOrder',
      entityId: po._id,
      metadata: { orderNumber: po.orderNumber },
    });

    return sendSuccess(res, { message: 'Purchase order cancelled', data: po });
  })
);

router.post(
  '/:id/receive',
  requirePermission(PERMISSIONS.INVENTORY_RECEIVE),
  validate(receivePoSchema),
  asyncHandler(async (req, res) => {
    const po = await PurchaseOrder.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    });
    if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');

    const reqIdemKey = req.body?.idempotencyKey || req.headers['idempotency-key'];

    if (po.status === 'RECEIVED' || po.status === 'COMPLETED') {
      return sendSuccess(res, { message: 'Purchase order already received (idempotent)', data: { po, batches: [] } });
    }
    if (!['APPROVED', 'PARTIALLY_RECEIVED'].includes(po.status)) {
      throw new AppError('Purchase order must be APPROVED before receiving', 409, 'PO_INVALID_STATUS');
    }

    const incomingItems = req.body?.items;
    const batchesCreated = [];
    let anyReceived = false;

    for (let idx = 0; idx < po.items.length; idx++) {
      const item = po.items[idx];
      const remaining = item.quantity - (item.receivedQty || 0);
      if (remaining <= 0) continue;

      let qtyToReceive = remaining;
      let batchNumberOverride = item.batchNumber;
      let expiryDateOverride = item.expiryDate;

      if (Array.isArray(incomingItems) && incomingItems.length > 0) {
        const match =
          incomingItems.find((x) => x.productId && x.productId === item.productId.toString()) ||
          incomingItems[idx];
        if (!match || !match.quantity) continue;
        qtyToReceive = match.quantity;
        batchNumberOverride = match.batchNumber || batchNumberOverride;
        expiryDateOverride = match.expiryDate || expiryDateOverride;
      }

      if (qtyToReceive > remaining) {
        throw new AppError(
          `Cannot receive ${qtyToReceive} units; only ${remaining} remaining for line item`,
          400,
          'OVER_RECEIVE'
        );
      }

      const idempotencyKey = reqIdemKey
        ? `${reqIdemKey}:${item.productId}:${idx}`
        : `po-receive:${po._id}:${item.productId}:${idx}:r${item.receivedQty || 0}`;

      const resReceive = await receiveStock({
        organizationId: req.organizationId,
        productId: item.productId,
        warehouseId: po.warehouseId,
        supplierId: po.supplierId,
        purchaseOrderId: po._id,
        batchNumber: batchNumberOverride || `${po.orderNumber}-${idx + 1}`,
        expiryDate: expiryDateOverride,
        quantity: qtyToReceive,
        unitCost: item.unitPrice,
        referenceType: 'PURCHASE_ORDER',
        referenceId: po._id,
        referenceNumber: po.orderNumber,
        idempotencyKey,
        reason: `Received from ${po.orderNumber}`,
        performedBy: req.user._id,
      });

      if (!resReceive.duplicate) {
        item.receivedQty = (item.receivedQty || 0) + qtyToReceive;
        anyReceived = true;
      }
      if (resReceive.batch) batchesCreated.push(resReceive.batch);
    }

    const allReceived = po.items.every((i) => (i.receivedQty || 0) >= i.quantity);
    po.status = allReceived ? 'RECEIVED' : anyReceived ? 'PARTIALLY_RECEIVED' : po.status;
    if (allReceived) po.receivedAt = new Date();
    await po.save();

    if (anyReceived) {
      await recordAudit({
        organizationId: req.organizationId,
        userId: req.user._id,
        action: 'PO_RECEIVED',
        entityType: 'PurchaseOrder',
        entityId: po._id,
        metadata: { orderNumber: po.orderNumber, status: po.status },
      });

      await createNotification({
        organizationId: req.organizationId,
        type: 'PO_UPDATE',
        severity: 'INFO',
        title: `PO ${allReceived ? 'Received' : 'Partially Received'}: ${po.orderNumber}`,
        message: `Goods from ${po.orderNumber} have been received into inventory.`,
        entityType: 'PurchaseOrder',
        entityId: po._id,
      });
    }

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
      { returnDocument: 'after' }
    );
    if (!po) throw new AppError('Received purchase order not found', 404, 'PO_NOT_FOUND');
    return sendSuccess(res, { message: 'Purchase order completed', data: po });
  })
);

export default router;
