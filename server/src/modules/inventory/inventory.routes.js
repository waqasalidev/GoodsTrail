import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { Inventory } from './inventory.model.js';
import * as inventoryService from './inventory.service.js';

const router = Router();
router.use(authenticate);

const receiveSchema = z.object({
  productId: z.string(),
  warehouseId: z.string(),
  locationId: z.string().optional(),
  supplierId: z.string().optional(),
  batchNumber: z.string().optional(),
  manufacturingDate: z.string().optional(),
  expiryDate: z.string().optional(),
  quantity: z.number().positive(),
  unitCost: z.number().min(0).optional(),
  idempotencyKey: z.string().optional(),
  reason: z.string().optional(),
});

const dispatchSchema = z.object({
  productId: z.string(),
  warehouseId: z.string(),
  batchId: z.string().optional(),
  quantity: z.number().positive(),
  strategy: z.enum(['FEFO', 'FIFO']).optional(),
  idempotencyKey: z.string().optional(),
  reason: z.string().optional(),
});

const adjustSchema = z.object({
  productId: z.string(),
  warehouseId: z.string(),
  batchId: z.string(),
  quantityDelta: z.number().refine((v) => v !== 0, 'Delta cannot be zero'),
  reason: z.string().min(2),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.warehouseId) filter.warehouseId = req.query.warehouseId;
    if (req.query.productId) filter.productId = req.query.productId;

    const [items, total] = await Promise.all([
      Inventory.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('productId', 'name sku category unitOfMeasure unitCost minStockLevel')
        .populate('warehouseId', 'name code')
        .lean(),
      Inventory.countDocuments(filter),
    ]);

    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/receive',
  requirePermission(PERMISSIONS.INVENTORY_RECEIVE),
  validate(receiveSchema),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.receiveStock({
      ...req.body,
      organizationId: req.organizationId,
      performedBy: req.user._id,
    });
    return sendSuccess(res, {
      statusCode: result.duplicate ? 200 : 201,
      message: result.duplicate ? 'Stock receive already processed (idempotent)' : 'Stock received',
      data: result,
    });
  })
);

router.post(
  '/dispatch',
  requirePermission(PERMISSIONS.INVENTORY_DISPATCH),
  validate(dispatchSchema),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.dispatchStock({
      ...req.body,
      organizationId: req.organizationId,
      performedBy: req.user._id,
    });
    return sendSuccess(res, {
      message: result.duplicate ? 'Dispatch already processed (idempotent)' : 'Stock dispatched',
      data: result,
    });
  })
);

router.post(
  '/adjust',
  requirePermission(PERMISSIONS.INVENTORY_ADJUST),
  validate(adjustSchema),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.adjustStock({
      ...req.body,
      organizationId: req.organizationId,
      performedBy: req.user._id,
    });
    return sendSuccess(res, { message: 'Stock adjusted', data: result });
  })
);

export default router;
