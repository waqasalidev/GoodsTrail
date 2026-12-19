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
import { Recall } from './recall.model.js';
import { Batch } from '../batches/batch.model.js';
import { SalesOrder } from '../salesOrders/salesOrder.model.js';
import { PurchaseOrder } from '../purchaseOrders/purchaseOrder.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { quarantineBatchStock } from '../inventory/inventory.service.js';
import { createNotification } from '../notifications/notification.service.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const createRecallSchema = z.object({
  batchId: z.string(),
  title: z.string().max(160).optional(),
  description: z.string().max(1000).optional(),
  reason: z.string().min(4).max(500),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  status: z.enum(['DRAFT', 'ACTIVE']).optional(),
});

const executeRecallActivation = async ({ recall, batch, organizationId, userId }) => {
  const { quarantinedQty } = await quarantineBatchStock({
    organizationId,
    batchId: batch._id,
    reason: recall.reason,
    performedBy: userId,
  });

  const affectedOrders = await SalesOrder.find({
    organizationId,
    'dispatchedBatches.batchId': batch._id,
  }).lean();

  let dispatchedQty = 0;
  const affectedCustomers = [];
  for (const so of affectedOrders) {
    const qty = so.dispatchedBatches
      .filter((db) => db.batchId.toString() === batch._id.toString())
      .reduce((sum, db) => sum + db.quantity, 0);
    if (qty > 0) {
      dispatchedQty += qty;
      affectedCustomers.push({
        customerId: so.customerId,
        salesOrderId: so._id,
        orderNumber: so.orderNumber,
        quantity: qty,
      });
    }
  }

  recall.status = 'ACTIVE';
  recall.quarantinedQty = quarantinedQty;
  recall.dispatchedQty = dispatchedQty;
  recall.affectedCustomers = affectedCustomers;
  await recall.save();

  await recordAudit({
    organizationId,
    userId,
    action: 'RECALL_ACTIVATED',
    entityType: 'Recall',
    entityId: recall._id,
    metadata: { batchNumber: batch.batchNumber, quarantinedQty, dispatchedQty },
  });

  await createNotification({
    organizationId,
    type: 'RECALL_ALERT',
    severity: 'CRITICAL',
    title: `Batch Recall Active: ${batch.batchNumber}`,
    message: `${quarantinedQty} units quarantined; ${dispatchedQty} units previously dispatched. Reason: ${recall.reason}`,
    entityType: 'Recall',
    entityId: recall._id,
  });

  return recall;
};

router.get(
  '/',
  requirePermission(PERMISSIONS.RECALLS_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;

    const [items, total] = await Promise.all([
      Recall.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('batchId', 'batchNumber status expiryDate')
        .populate('productId', 'name sku')
        .populate('initiatedBy', 'name email')
        .populate('affectedCustomers.customerId', 'name company email')
        .lean(),
      Recall.countDocuments(filter),
    ]);
    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.RECALLS_MANAGE),
  validate(createRecallSchema),
  asyncHandler(async (req, res) => {
    const batch = await Batch.findOne({ _id: req.body.batchId, organizationId: req.organizationId });
    if (!batch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');

    const recallNumber = await getNextOrderNumber(req.organizationId, 'RCL');
    const isDraft = req.body.status === 'DRAFT';

    const recall = await Recall.create({
      organizationId: req.organizationId,
      recallNumber,
      title: req.body.title || `Recall: ${batch.batchNumber}`,
      description: req.body.description || '',
      batchId: batch._id,
      productId: batch.productId,
      affectedProducts: [batch.productId],
      affectedBatches: [batch._id],
      affectedWarehouses: [batch.warehouseId],
      reason: req.body.reason,
      severity: req.body.severity || 'HIGH',
      status: isDraft ? 'DRAFT' : 'ACTIVE',
      initiatedBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'RECALL_CREATED',
      entityType: 'Recall',
      entityId: recall._id,
      metadata: { recallNumber, status: recall.status },
    });

    if (!isDraft) {
      await executeRecallActivation({
        recall,
        batch,
        organizationId: req.organizationId,
        userId: req.user._id,
      });
    }

    return sendSuccess(res, {
      statusCode: 201,
      message: isDraft ? 'Draft recall created' : 'Batch recall initiated and stock quarantined',
      data: recall,
    });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.RECALLS_READ),
  asyncHandler(async (req, res) => {
    const recall = await Recall.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    })
      .populate({
        path: 'batchId',
        populate: [
          { path: 'supplierId', select: 'name email phone' },
          { path: 'warehouseId', select: 'name code' },
        ],
      })
      .populate('productId', 'name sku category')
      .populate('initiatedBy', 'name email')
      .populate('resolvedBy', 'name email')
      .populate('affectedCustomers.customerId', 'name company email')
      .lean();
    if (!recall) throw new AppError('Recall not found', 404, 'RECALL_NOT_FOUND');

    const [movements, purchaseOrder, salesOrders] = await Promise.all([
      StockMovement.find({
        organizationId: req.organizationId,
        batchId: recall.batchId?._id,
      })
        .sort({ createdAt: -1 })
        .populate('warehouseId', 'name code')
        .lean(),
      recall.batchId?.purchaseOrderId
        ? PurchaseOrder.findOne({
            _id: recall.batchId.purchaseOrderId,
            organizationId: req.organizationId,
          }).lean()
        : null,
      SalesOrder.find({
        organizationId: req.organizationId,
        'dispatchedBatches.batchId': recall.batchId?._id,
      })
        .populate('customerId', 'name company email')
        .lean(),
    ]);

    return sendSuccess(res, {
      data: {
        recall,
        movements,
        purchaseOrder,
        salesOrders,
      },
    });
  })
);

router.post(
  '/:id/activate',
  requirePermission(PERMISSIONS.RECALLS_MANAGE),
  asyncHandler(async (req, res) => {
    const recall = await Recall.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!recall) throw new AppError('Recall not found', 404, 'RECALL_NOT_FOUND');
    if (recall.status !== 'DRAFT') {
      throw new AppError('Only DRAFT recalls can be activated', 409, 'RECALL_INVALID_STATUS');
    }

    const batch = await Batch.findOne({ _id: recall.batchId, organizationId: req.organizationId });
    if (!batch) throw new AppError('Affected batch not found', 404, 'BATCH_NOT_FOUND');

    await executeRecallActivation({
      recall,
      batch,
      organizationId: req.organizationId,
      userId: req.user._id,
    });

    return sendSuccess(res, { message: 'Recall activated and stock quarantined', data: recall });
  })
);

router.post(
  '/:id/resolve',
  requirePermission(PERMISSIONS.RECALLS_MANAGE),
  validate(z.object({ resolutionNotes: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const recall = await Recall.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.organizationId,
        status: { $in: ['ACTIVE', 'INITIATED', 'IN_PROGRESS'] },
      },
      {
        $set: {
          status: 'RESOLVED',
          resolvedBy: req.user._id,
          resolvedAt: new Date(),
          resolutionNotes: req.body?.resolutionNotes || '',
        },
      },
      { returnDocument: 'after' }
    );
    if (!recall) throw new AppError('Active recall not found', 404, 'RECALL_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'RECALL_RESOLVED',
      entityType: 'Recall',
      entityId: recall._id,
      metadata: { resolutionNotes: recall.resolutionNotes },
    });

    return sendSuccess(res, { message: 'Recall resolved', data: recall });
  })
);

router.post(
  '/:id/cancel',
  requirePermission(PERMISSIONS.RECALLS_MANAGE),
  asyncHandler(async (req, res) => {
    const recall = await Recall.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.organizationId,
        status: { $in: ['DRAFT', 'ACTIVE', 'INITIATED'] },
      },
      { $set: { status: 'CANCELLED', cancelledAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!recall) throw new AppError('Recall cannot be cancelled in current status', 409, 'RECALL_INVALID_STATUS');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'RECALL_CANCELLED',
      entityType: 'Recall',
      entityId: recall._id,
    });

    return sendSuccess(res, { message: 'Recall cancelled', data: recall });
  })
);

router.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.RECALLS_MANAGE),
  validate(
    z.object({
      status: z.enum(['DRAFT', 'ACTIVE', 'INITIATED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED']),
      resolutionNotes: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const recall = await Recall.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: req.body },
      { returnDocument: 'after' }
    ).lean();
    if (!recall) throw new AppError('Recall not found', 404, 'RECALL_NOT_FOUND');
    return sendSuccess(res, { message: 'Recall status updated', data: recall });
  })
);

export default router;
