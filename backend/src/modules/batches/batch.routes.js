import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { generateQrDataUrl, signQrToken } from '../../utils/qr.js';
import { Batch } from './batch.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { PurchaseOrder } from '../purchaseOrders/purchaseOrder.model.js';
import { SalesOrder } from '../salesOrders/salesOrder.model.js';
import { Recall } from '../recalls/recall.model.js';
import { receiveStock } from '../inventory/inventory.service.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const createBatchSchema = z.object({
  batchNumber: z.string().min(2).max(60),
  productId: z.string(),
  warehouseId: z.string(),
  supplierId: z.string().optional(),
  manufacturingDate: z.string().optional(),
  expiryDate: z.string().optional(),
  quantity: z.number().positive(),
  unitCost: z.number().min(0).optional(),
  notes: z.string().optional(),
});

const deriveEffectiveStatus = (batch) => {
  if (['QUARANTINED', 'RECALLED', 'EXPIRED', 'DEPLETED'].includes(batch.status)) {
    return batch.status;
  }
  const now = new Date();
  if (batch.expiryDate && new Date(batch.expiryDate) <= now) {
    return 'EXPIRED';
  }
  if (batch.availableQuantity === 0 && (batch.reservedQuantity || 0) === 0) {
    return 'DEPLETED';
  }
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  if (batch.expiryDate && new Date(batch.expiryDate) <= in30Days) {
    return 'EXPIRING_SOON';
  }
  return batch.status;
};

router.get(
  '/',
  requirePermission(PERMISSIONS.BATCHES_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.productId) filter.productId = req.query.productId;
    if (req.query.warehouseId) filter.warehouseId = req.query.warehouseId;
    if (req.query.supplierId) filter.supplierId = req.query.supplierId;
    if (req.query.search) {
      filter.batchNumber = { $regex: req.query.search, $options: 'i' };
    }
    if (req.query.expiryBefore || req.query.expiryAfter) {
      filter.expiryDate = {};
      if (req.query.expiryAfter) filter.expiryDate.$gte = new Date(req.query.expiryAfter);
      if (req.query.expiryBefore) filter.expiryDate.$lte = new Date(req.query.expiryBefore);
    }

    const [items, total] = await Promise.all([
      Batch.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('productId', 'name sku unitOfMeasure')
        .populate('warehouseId', 'name code')
        .populate('supplierId', 'name')
        .lean(),
      Batch.countDocuments(filter),
    ]);

    const enriched = items.map((b) => ({
      ...b,
      effectiveStatus: deriveEffectiveStatus(b),
    }));

    return sendSuccess(res, { data: enriched, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.BATCHES_WRITE),
  validate(createBatchSchema),
  asyncHandler(async (req, res) => {
    if (req.body.manufacturingDate && req.body.expiryDate) {
      if (new Date(req.body.expiryDate) <= new Date(req.body.manufacturingDate)) {
        throw new AppError(
          'Expiry date must be after manufacturing date',
          400,
          'INVALID_DATE_RANGE'
        );
      }
    }

    const existing = await Batch.findOne({
      organizationId: req.organizationId,
      batchNumber: req.body.batchNumber.toUpperCase(),
      warehouseId: req.body.warehouseId,
    }).lean();
    if (existing) {
      throw new AppError('Batch number already exists in this warehouse', 409, 'DUPLICATE_BATCH');
    }

    const result = await receiveStock({
      organizationId: req.organizationId,
      productId: req.body.productId,
      warehouseId: req.body.warehouseId,
      supplierId: req.body.supplierId || null,
      batchNumber: req.body.batchNumber,
      manufacturingDate: req.body.manufacturingDate ? new Date(req.body.manufacturingDate) : null,
      expiryDate: req.body.expiryDate ? new Date(req.body.expiryDate) : null,
      quantity: req.body.quantity,
      unitCost: req.body.unitCost || 0,
      referenceType: 'MANUAL',
      reason: 'Initial batch created',
      notes: req.body.notes || '',
      performedBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'BATCH_CREATED',
      entityType: 'Batch',
      entityId: result.batch._id,
      metadata: { batchNumber: result.batch.batchNumber, quantity: req.body.quantity },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Batch created', data: result.batch });
  })
);

router.get(
  '/expiring',
  requirePermission(PERMISSIONS.BATCHES_READ),
  asyncHandler(async (req, res) => {
    const days = Math.min(365, Math.max(1, parseInt(req.query.days, 10) || 30));
    const now = new Date();
    const cutoff = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const items = await Batch.find({
      organizationId: req.organizationId,
      status: { $in: ['ACTIVE', 'EXPIRING_SOON'] },
      availableQuantity: { $gt: 0 },
      expiryDate: { $gt: now, $lte: cutoff },
    })
      .sort({ expiryDate: 1 })
      .populate('productId', 'name sku')
      .populate('warehouseId', 'name code')
      .populate('supplierId', 'name')
      .lean();

    return sendSuccess(res, { data: items, meta: { days, total: items.length } });
  })
);

router.get(
  '/expired',
  requirePermission(PERMISSIONS.BATCHES_READ),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const items = await Batch.find({
      organizationId: req.organizationId,
      $or: [
        { status: 'EXPIRED' },
        { status: { $in: ['ACTIVE', 'EXPIRING_SOON'] }, expiryDate: { $lte: now } },
      ],
    })
      .sort({ expiryDate: 1 })
      .populate('productId', 'name sku')
      .populate('warehouseId', 'name code')
      .lean();

    return sendSuccess(res, { data: items, meta: { total: items.length } });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.BATCHES_READ),
  asyncHandler(async (req, res) => {
    const batch = await Batch.findOne({ _id: req.params.id, organizationId: req.organizationId })
      .populate('productId', 'name sku category unitOfMeasure')
      .populate('warehouseId', 'name code address')
      .populate('supplierId', 'name email phone contactName')
      .populate('locationId', 'code zone aisle rack bin')
      .lean();
    if (!batch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');
    return sendSuccess(res, { data: { ...batch, effectiveStatus: deriveEffectiveStatus(batch) } });
  })
);

router.get(
  '/:id/qr',
  requirePermission(PERMISSIONS.BATCHES_READ),
  asyncHandler(async (req, res) => {
    const batch = await Batch.findOne({ _id: req.params.id, organizationId: req.organizationId }).lean();
    if (!batch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');

    const token = signQrToken('BATCH', batch._id.toString(), req.organizationId.toString());
    const qrUrl = `/batches/${batch._id}?qr=${encodeURIComponent(token)}`;
    const qrDataUrl = await generateQrDataUrl(qrUrl);

    return sendSuccess(res, { data: { qrDataUrl, qrUrl, batchNumber: batch.batchNumber } });
  })
);

const buildBatchTimelineHandler = asyncHandler(async (req, res) => {
  const batch = await Batch.findOne({ _id: req.params.id, organizationId: req.organizationId })
    .populate('productId', 'name sku category unitOfMeasure')
    .populate('warehouseId', 'name code address')
    .populate('supplierId', 'name email phone contactName')
    .lean();
  if (!batch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');

  const [movements, purchaseOrder, salesOrders, recalls] = await Promise.all([
    StockMovement.find({ organizationId: req.organizationId, batchId: batch._id })
      .sort({ createdAt: 1 })
      .populate('warehouseId', 'name code')
      .populate('performedBy', 'name email')
      .lean(),
    batch.purchaseOrderId
      ? PurchaseOrder.findOne({ _id: batch.purchaseOrderId, organizationId: req.organizationId })
          .populate('supplierId', 'name email')
          .lean()
      : null,
    SalesOrder.find({
      organizationId: req.organizationId,
      'dispatchedBatches.batchId': batch._id,
    })
      .populate('customerId', 'name company email')
      .populate('warehouseId', 'name code')
      .lean(),
    Recall.find({ organizationId: req.organizationId, batchId: batch._id })
      .populate('initiatedBy', 'name email')
      .lean(),
  ]);

  const timeline = [
    {
      stage: 'ORIGIN',
      title: batch.supplierId ? `Supplied by ${batch.supplierId.name}` : 'Batch Created / Received',
      timestamp: batch.createdAt,
      details: {
        batchNumber: batch.batchNumber,
        manufacturingDate: batch.manufacturingDate,
        expiryDate: batch.expiryDate,
        initialQuantity: batch.initialQuantity,
        purchaseOrderNumber: purchaseOrder?.orderNumber || null,
      },
    },
    ...movements.map((m) => ({
      stage: m.type,
      title: `${m.type.replace(/_/g, ' ')} (${m.quantity > 0 ? `+${m.quantity}` : m.quantity})`,
      timestamp: m.createdAt,
      details: {
        warehouse: m.warehouseId?.name,
        reason: m.reason,
        referenceType: m.referenceType,
        referenceNumber: m.referenceNumber,
        performedBy: m.performedBy?.name,
        balanceAfter: m.balanceAfter,
      },
    })),
    ...recalls.map((r) => ({
      stage: 'RECALL',
      title: `Recall Initiated (${r.status})`,
      timestamp: r.createdAt,
      details: {
        recallNumber: r.recallNumber,
        reason: r.reason,
        quarantinedQty: r.quarantinedQty,
        dispatchedQty: r.dispatchedQty,
      },
    })),
  ].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  return sendSuccess(res, {
    data: {
      batch: { ...batch, effectiveStatus: deriveEffectiveStatus(batch) },
      supplier: batch.supplierId || null,
      purchaseOrder,
      warehouse: batch.warehouseId,
      movements,
      customerDispatches: salesOrders.map((so) => ({
        orderId: so._id,
        orderNumber: so.orderNumber,
        status: so.status,
        customer: so.customerId,
        dispatchedAt: so.dispatchedAt,
        quantity: so.dispatchedBatches
          .filter((db) => db.batchId.toString() === batch._id.toString())
          .reduce((s, db) => s + db.quantity, 0),
      })),
      recalls,
      timeline,
    },
  });
});

router.get('/:id/timeline', requirePermission(PERMISSIONS.BATCHES_READ), buildBatchTimelineHandler);
router.get('/:id/traceability', requirePermission(PERMISSIONS.BATCHES_READ), buildBatchTimelineHandler);

router.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.BATCHES_WRITE),
  validate(
    z.object({
      status: z.enum(['ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'QUARANTINED', 'RECALLED', 'DEPLETED']),
      reason: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const batch = await Batch.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: { status: req.body.status } },
      { returnDocument: 'after' }
    ).lean();
    if (!batch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'BATCH_STATUS_UPDATED',
      entityType: 'Batch',
      entityId: batch._id,
      metadata: { batchNumber: batch.batchNumber, status: req.body.status, reason: req.body.reason },
    });

    return sendSuccess(res, { message: 'Batch status updated', data: batch });
  })
);

export default router;
