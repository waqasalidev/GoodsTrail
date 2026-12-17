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

const router = Router();
router.use(authenticate);

router.get(
  '/',
  requirePermission(PERMISSIONS.BATCHES_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.productId) filter.productId = req.query.productId;
    if (req.query.warehouseId) filter.warehouseId = req.query.warehouseId;
    if (req.query.search) {
      filter.batchNumber = { $regex: req.query.search, $options: 'i' };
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

    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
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
    return sendSuccess(res, { data: batch });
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

/**
 * Full Batch Traceability Lifecycle:
 * SUPPLIER -> RECEIVING (PO) -> WAREHOUSE -> STOCK MOVEMENTS -> CUSTOMER DISPATCH (SO) -> RECALLS
 */
router.get(
  '/:id/traceability',
  requirePermission(PERMISSIONS.BATCHES_READ),
  asyncHandler(async (req, res) => {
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
        title: `${m.type.replace('_', ' ')} (${m.quantity > 0 ? `+${m.quantity}` : m.quantity})`,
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
        batch,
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
  })
);

router.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.BATCHES_WRITE),
  validate(z.object({ status: z.enum(['ACTIVE', 'QUARANTINED', 'EXPIRED', 'RECALLED']) })),
  asyncHandler(async (req, res) => {
    const batch = await Batch.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: { status: req.body.status } },
      { new: true }
    ).lean();
    if (!batch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');
    return sendSuccess(res, { message: 'Batch status updated', data: batch });
  })
);

export default router;
