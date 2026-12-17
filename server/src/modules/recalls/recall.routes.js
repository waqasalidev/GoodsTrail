import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { Recall } from './recall.model.js';
import { Batch } from '../batches/batch.model.js';
import { Inventory } from '../inventory/inventory.model.js';
import { SalesOrder } from '../salesOrders/salesOrder.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { createNotification } from '../notifications/notification.service.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const createRecallSchema = z.object({
  batchId: z.string(),
  reason: z.string().min(4).max(500),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
});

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

    const qtyToQuarantine = batch.availableQuantity;
    batch.status = 'RECALLED';
    batch.availableQuantity = 0;
    await batch.save();

    let inv = null;
    if (qtyToQuarantine > 0) {
      inv = await Inventory.findOneAndUpdate(
        {
          organizationId: req.organizationId,
          productId: batch.productId,
          warehouseId: batch.warehouseId,
        },
        {
          $inc: {
            availableQty: -qtyToQuarantine,
            quarantinedQty: qtyToQuarantine,
          },
          $set: { lastMovementAt: new Date() },
        },
        { new: true }
      );

      await StockMovement.create({
        organizationId: req.organizationId,
        productId: batch.productId,
        warehouseId: batch.warehouseId,
        batchId: batch._id,
        type: 'RECALL_QUARANTINE',
        quantity: -qtyToQuarantine,
        balanceAfter: inv?.onHandQty || 0,
        referenceType: 'RECALL',
        reason: `Batch recalled: ${req.body.reason}`,
        performedBy: req.user._id,
      });
    }

    // Identify dispatched quantities and affected customers
    const affectedOrders = await SalesOrder.find({
      organizationId: req.organizationId,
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

    const recallNumber = `RCL-${Date.now().toString(36).toUpperCase()}`;
    const recall = await Recall.create({
      organizationId: req.organizationId,
      recallNumber,
      batchId: batch._id,
      productId: batch.productId,
      reason: req.body.reason,
      severity: req.body.severity || 'HIGH',
      status: 'INITIATED',
      quarantinedQty: qtyToQuarantine,
      dispatchedQty,
      affectedCustomers,
      initiatedBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'RECALL_INITIATED',
      entityType: 'Recall',
      entityId: recall._id,
      metadata: { batchNumber: batch.batchNumber, quarantinedQty: qtyToQuarantine, dispatchedQty },
    });

    await createNotification({
      organizationId: req.organizationId,
      type: 'RECALL_ALERT',
      severity: 'CRITICAL',
      title: `Batch Recall Initiated: ${batch.batchNumber}`,
      message: `${qtyToQuarantine} units quarantined; ${dispatchedQty} units previously dispatched. Reason: ${req.body.reason}`,
      entityType: 'Recall',
      entityId: recall._id,
    });

    return sendSuccess(res, { statusCode: 201, message: 'Batch recall initiated and stock quarantined', data: recall });
  })
);

router.patch(
  '/:id/status',
  requirePermission(PERMISSIONS.RECALLS_MANAGE),
  validate(
    z.object({
      status: z.enum(['INITIATED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
      resolutionNotes: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const recall = await Recall.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: req.body },
      { new: true }
    ).lean();
    if (!recall) throw new AppError('Recall not found', 404, 'RECALL_NOT_FOUND');
    return sendSuccess(res, { message: 'Recall status updated', data: recall });
  })
);

export default router;
