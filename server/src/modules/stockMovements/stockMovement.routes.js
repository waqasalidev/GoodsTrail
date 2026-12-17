import { Router } from 'express';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { StockMovement } from './stockMovement.model.js';

const router = Router();
router.use(authenticate);

// Immutable stock movement ledger (read-only)
router.get(
  '/',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.productId) filter.productId = req.query.productId;
    if (req.query.warehouseId) filter.warehouseId = req.query.warehouseId;
    if (req.query.batchId) filter.batchId = req.query.batchId;
    if (req.query.type) filter.type = req.query.type;

    const [items, total] = await Promise.all([
      StockMovement.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('productId', 'name sku')
        .populate('warehouseId', 'name code')
        .populate('batchId', 'batchNumber status')
        .populate('performedBy', 'name email')
        .lean(),
      StockMovement.countDocuments(filter),
    ]);

    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

export default router;
