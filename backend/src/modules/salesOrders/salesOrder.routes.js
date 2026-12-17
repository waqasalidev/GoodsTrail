import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { SalesOrder } from './salesOrder.model.js';
import { reserveStock, dispatchStock } from '../inventory/inventory.service.js';
import { createNotification } from '../notifications/notification.service.js';

const router = Router();
router.use(authenticate);

const createSoSchema = z.object({
  customerId: z.string(),
  warehouseId: z.string(),
  allocationStrategy: z.enum(['FEFO', 'FIFO']).optional(),
  notes: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string(),
        quantity: z.number().positive(),
        unitPrice: z.number().min(0),
      })
    )
    .min(1),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.SO_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;

    const [items, total] = await Promise.all([
      SalesOrder.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('customerId', 'name company email')
        .populate('warehouseId', 'name code')
        .populate('items.productId', 'name sku')
        .lean(),
      SalesOrder.countDocuments(filter),
    ]);
    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.SO_WRITE),
  validate(createSoSchema),
  asyncHandler(async (req, res) => {
    const totalAmount = req.body.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const orderNumber = `SO-${Date.now().toString(36).toUpperCase()}`;

    const so = await SalesOrder.create({
      ...req.body,
      orderNumber,
      totalAmount,
      status: 'DRAFT',
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Sales order created', data: so });
  })
);

router.post(
  '/:id/confirm',
  requirePermission(PERMISSIONS.SO_WRITE),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId, status: 'DRAFT' },
      { $set: { status: 'CONFIRMED' } },
      { new: true }
    );
    if (!so) throw new AppError('Draft sales order not found', 404, 'SO_NOT_FOUND');
    return sendSuccess(res, { message: 'Sales order confirmed', data: so });
  })
);

router.post(
  '/:id/reserve',
  requirePermission(PERMISSIONS.SO_WRITE),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');
    if (so.status === 'RESERVED') {
      return sendSuccess(res, { message: 'Sales order already reserved', data: so });
    }
    if (!['DRAFT', 'CONFIRMED'].includes(so.status)) {
      throw new AppError('Sales order cannot be reserved in current status', 409, 'SO_INVALID_STATUS');
    }

    for (const item of so.items) {
      await reserveStock({
        organizationId: req.organizationId,
        productId: item.productId,
        warehouseId: so.warehouseId,
        quantity: item.quantity,
        strategy: so.allocationStrategy || 'FEFO',
        referenceType: 'SALES_ORDER',
        referenceId: so._id,
        referenceNumber: so.orderNumber,
        performedBy: req.user._id,
      });
    }

    so.status = 'RESERVED';
    await so.save();
    return sendSuccess(res, { message: 'Inventory reserved for sales order', data: so });
  })
);

router.post(
  '/:id/dispatch',
  requirePermission(PERMISSIONS.SO_DISPATCH),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');

    if (so.status === 'DISPATCHED' || so.status === 'DELIVERED') {
      return sendSuccess(res, { message: 'Sales order already dispatched (idempotent)', data: so });
    }
    if (!['CONFIRMED', 'RESERVED'].includes(so.status)) {
      throw new AppError('Sales order must be CONFIRMED or RESERVED before dispatch', 409, 'SO_INVALID_STATUS');
    }

    const fromReserved = so.status === 'RESERVED';
    const dispatchedBatches = [];

    for (let idx = 0; idx < so.items.length; idx++) {
      const item = so.items[idx];
      const resDispatch = await dispatchStock({
        organizationId: req.organizationId,
        productId: item.productId,
        warehouseId: so.warehouseId,
        quantity: item.quantity,
        fromReserved,
        strategy: so.allocationStrategy || 'FEFO',
        referenceType: 'SALES_ORDER',
        referenceId: so._id,
        referenceNumber: so.orderNumber,
        idempotencyKey: `so-dispatch:${so._id}:${item.productId}:${idx}`,
        reason: `Dispatched for ${so.orderNumber}`,
        performedBy: req.user._id,
      });

      if (resDispatch.dispatchedBatches) {
        for (const db of resDispatch.dispatchedBatches) {
          dispatchedBatches.push({
            productId: item.productId,
            batchId: db.batchId,
            batchNumber: db.batchNumber,
            quantity: db.quantity,
          });
        }
      }
    }

    so.status = 'DISPATCHED';
    so.dispatchedAt = new Date();
    so.dispatchedBatches = dispatchedBatches;
    await so.save();

    await createNotification({
      organizationId: req.organizationId,
      type: 'SO_UPDATE',
      severity: 'INFO',
      title: `SO Dispatched: ${so.orderNumber}`,
      message: `Sales Order ${so.orderNumber} has been dispatched.`,
      entityType: 'SalesOrder',
      entityId: so._id,
    });

    return sendSuccess(res, { message: 'Sales order dispatched', data: so });
  })
);

router.post(
  '/:id/deliver',
  requirePermission(PERMISSIONS.SO_DISPATCH),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId, status: 'DISPATCHED' },
      { $set: { status: 'DELIVERED', deliveredAt: new Date() } },
      { new: true }
    );
    if (!so) throw new AppError('Dispatched sales order not found', 404, 'SO_NOT_FOUND');
    return sendSuccess(res, { message: 'Sales order marked as delivered', data: so });
  })
);

export default router;
