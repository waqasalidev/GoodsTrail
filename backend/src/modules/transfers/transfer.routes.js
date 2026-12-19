import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { Transfer } from './transfer.model.js';
import { Batch } from '../batches/batch.model.js';
import { dispatchStock, receiveStock } from '../inventory/inventory.service.js';
import { createNotification } from '../notifications/notification.service.js';

const router = Router();
router.use(authenticate);

const transferSchema = z.object({
  sourceWarehouseId: z.string(),
  destinationWarehouseId: z.string(),
  productId: z.string(),
  batchId: z.string().optional(),
  quantity: z.number().positive(),
  notes: z.string().optional(),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.TRANSFERS_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;

    const [items, total] = await Promise.all([
      Transfer.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('sourceWarehouseId', 'name code')
        .populate('destinationWarehouseId', 'name code')
        .populate('productId', 'name sku')
        .lean(),
      Transfer.countDocuments(filter),
    ]);
    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.TRANSFERS_WRITE),
  validate(transferSchema),
  asyncHandler(async (req, res) => {
    if (req.body.sourceWarehouseId === req.body.destinationWarehouseId) {
      throw new AppError('Source and destination warehouses must differ', 400, 'SAME_WAREHOUSE');
    }

    const transferNumber = `TRF-${Date.now().toString(36).toUpperCase()}`;
    const transfer = await Transfer.create({
      ...req.body,
      transferNumber,
      status: 'REQUESTED',
      organizationId: req.organizationId,
      requestedBy: req.user._id,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Transfer requested', data: transfer });
  })
);

router.post(
  '/:id/approve',
  requirePermission(PERMISSIONS.TRANSFERS_APPROVE),
  asyncHandler(async (req, res) => {
    const transfer = await Transfer.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId, status: 'REQUESTED' },
      { $set: { status: 'APPROVED', approvedBy: req.user._id } },
      { returnDocument: 'after' }
    );
    if (!transfer) throw new AppError('Requested transfer not found', 404, 'TRANSFER_NOT_FOUND');
    return sendSuccess(res, { message: 'Transfer approved', data: transfer });
  })
);

router.post(
  '/:id/dispatch',
  requirePermission(PERMISSIONS.TRANSFERS_WRITE),
  asyncHandler(async (req, res) => {
    const transfer = await Transfer.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!transfer) throw new AppError('Transfer not found', 404, 'TRANSFER_NOT_FOUND');
    if (transfer.status === 'IN_TRANSIT' || transfer.status === 'RECEIVED') {
      return sendSuccess(res, { message: 'Transfer already dispatched', data: transfer });
    }
    if (transfer.status !== 'APPROVED') {
      throw new AppError('Transfer must be APPROVED before dispatch', 409, 'TRANSFER_INVALID_STATUS');
    }

    const resDispatch = await dispatchStock({
      organizationId: req.organizationId,
      productId: transfer.productId,
      warehouseId: transfer.sourceWarehouseId,
      batchId: transfer.batchId || null,
      quantity: transfer.quantity,
      referenceType: 'TRANSFER',
      referenceId: transfer._id,
      referenceNumber: transfer.transferNumber,
      idempotencyKey: `trf-out:${transfer._id}`,
      reason: `Transfer out ${transfer.transferNumber}`,
      performedBy: req.user._id,
    });

    const batchIds = (resDispatch.dispatchedBatches || []).map((b) => b.batchId);
    const batchDocs = await Batch.find({ _id: { $in: batchIds } }).lean();
    const batchMap = new Map(batchDocs.map((b) => [b._id.toString(), b]));

    transfer.dispatchedBatches = (resDispatch.dispatchedBatches || []).map((db) => {
      const bDoc = batchMap.get(db.batchId.toString());
      return {
        batchId: db.batchId,
        batchNumber: db.batchNumber,
        expiryDate: bDoc?.expiryDate,
        supplierId: bDoc?.supplierId,
        unitCost: bDoc?.unitCost || 0,
        quantity: db.quantity,
      };
    });

    transfer.status = 'IN_TRANSIT';
    transfer.dispatchedAt = new Date();
    await transfer.save();

    return sendSuccess(res, { message: 'Transfer dispatched from source warehouse', data: transfer });
  })
);

router.post(
  '/:id/receive',
  requirePermission(PERMISSIONS.TRANSFERS_WRITE),
  asyncHandler(async (req, res) => {
    const transfer = await Transfer.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!transfer) throw new AppError('Transfer not found', 404, 'TRANSFER_NOT_FOUND');
    if (transfer.status === 'RECEIVED') {
      return sendSuccess(res, { message: 'Transfer already received (idempotent)', data: transfer });
    }
    if (transfer.status !== 'IN_TRANSIT') {
      throw new AppError('Transfer must be IN_TRANSIT before receipt', 409, 'TRANSFER_INVALID_STATUS');
    }

    for (let i = 0; i < transfer.dispatchedBatches.length; i++) {
      const db = transfer.dispatchedBatches[i];
      await receiveStock({
        organizationId: req.organizationId,
        productId: transfer.productId,
        warehouseId: transfer.destinationWarehouseId,
        supplierId: db.supplierId,
        batchNumber: `${db.batchNumber}`,
        expiryDate: db.expiryDate,
        quantity: db.quantity,
        unitCost: db.unitCost,
        referenceType: 'TRANSFER',
        referenceId: transfer._id,
        referenceNumber: transfer.transferNumber,
        idempotencyKey: `trf-in:${transfer._id}:${i}`,
        reason: `Transfer in ${transfer.transferNumber}`,
        performedBy: req.user._id,
      });
    }

    transfer.status = 'RECEIVED';
    transfer.receivedAt = new Date();
    await transfer.save();

    await createNotification({
      organizationId: req.organizationId,
      type: 'TRANSFER_UPDATE',
      severity: 'INFO',
      title: `Transfer Received: ${transfer.transferNumber}`,
      message: `Transfer ${transfer.transferNumber} arrived at destination warehouse.`,
      entityType: 'Transfer',
      entityId: transfer._id,
    });

    return sendSuccess(res, { message: 'Transfer received at destination warehouse', data: transfer });
  })
);

export default router;
