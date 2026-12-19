import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { Inventory } from './inventory.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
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
  notes: z.string().optional(),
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

const adjustmentSchema = z.object({
  productId: z.string(),
  warehouseId: z.string(),
  batchId: z.string().optional().nullable(),
  direction: z.enum(['INCREASE', 'DECREASE']),
  quantity: z.number().positive(),
  reason: z.string().min(2),
  notes: z.string().max(500).optional(),
  idempotencyKey: z.string().optional(),
});

const legacyAdjustSchema = z.object({
  productId: z.string(),
  warehouseId: z.string(),
  batchId: z.string().optional().nullable(),
  quantityDelta: z.number().refine((v) => v !== 0, 'Delta cannot be zero'),
  reason: z.string().min(2),
  notes: z.string().optional(),
  idempotencyKey: z.string().optional(),
});

const reserveReleaseSchema = z.object({
  productId: z.string(),
  warehouseId: z.string(),
  batchId: z.string().optional().nullable(),
  quantity: z.number().positive(),
  idempotencyKey: z.string().optional(),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.warehouseId) filter.warehouseId = req.query.warehouseId;
    if (req.query.productId) filter.productId = req.query.productId;

    const isEmployee = req.user.role === 'EMPLOYEE';
    const allItems = await Inventory.find(filter)
      .sort(sort)
      .populate(
        'productId',
        isEmployee
          ? 'name sku category unitOfMeasure minStockLevel reorderLevel maxStockLevel'
          : 'name sku category unitOfMeasure unitCost minStockLevel reorderLevel maxStockLevel'
      )
      .populate('warehouseId', 'name code')
      .lean();

    let enriched = allItems.map((inv) => ({
      ...inv,
      stockStatus: inventoryService.computeStockStatus(inv, inv.productId),
    }));

    if (req.query.search) {
      const q = req.query.search.toLowerCase();
      enriched = enriched.filter(
        (i) =>
          i.productId?.name?.toLowerCase().includes(q) ||
          i.productId?.sku?.toLowerCase().includes(q) ||
          i.warehouseId?.name?.toLowerCase().includes(q)
      );
    }

    if (req.query.stockStatus) {
      enriched = enriched.filter((i) => i.stockStatus === req.query.stockStatus);
    }

    const total = enriched.length;
    const paged = enriched.slice(skip, skip + limit);

    return sendSuccess(res, { data: paged, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.get(
  '/summary',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const items = await Inventory.find({ organizationId: req.organizationId })
      .populate('productId', 'unitCost minStockLevel reorderLevel maxStockLevel')
      .lean();

    let totalUnits = 0;
    let availableUnits = 0;
    let reservedUnits = 0;
    let totalValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;

    for (const inv of items) {
      totalUnits += inv.onHandQty || 0;
      availableUnits += inv.availableQty || 0;
      reservedUnits += inv.reservedQty || 0;
      totalValue += (inv.onHandQty || 0) * (inv.productId?.unitCost || 0);
      const st = inventoryService.computeStockStatus(inv, inv.productId);
      if (st === 'OUT_OF_STOCK') outOfStockCount += 1;
      else if (st === 'LOW_STOCK') lowStockCount += 1;
    }

    return sendSuccess(res, {
      data: {
        totalUnits,
        availableUnits,
        reservedUnits,
        ...(req.user.role === 'EMPLOYEE' ? {} : { totalValue: Math.round(totalValue * 100) / 100 }),
        lowStockCount,
        outOfStockCount,
      },
    });
  })
);

router.get(
  '/movements',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.warehouseId) filter.warehouseId = req.query.warehouseId;
    if (req.query.productId) filter.productId = req.query.productId;
    if (req.query.type) filter.type = req.query.type;
    if (req.query.startDate || req.query.endDate) {
      filter.createdAt = {};
      if (req.query.startDate) filter.createdAt.$gte = new Date(req.query.startDate);
      if (req.query.endDate) filter.createdAt.$lte = new Date(req.query.endDate);
    }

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

router.get(
  '/movements/:id',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const mov = await StockMovement.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    })
      .populate('productId', 'name sku')
      .populate('warehouseId', 'name code')
      .populate('batchId', 'batchNumber status')
      .populate('performedBy', 'name email')
      .lean();
    if (!mov) throw new AppError('Stock movement not found', 404, 'MOVEMENT_NOT_FOUND');
    return sendSuccess(res, { data: mov });
  })
);

router.get(
  '/product/:productId',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const items = await Inventory.find({
      organizationId: req.organizationId,
      productId: req.params.productId,
    })
      .populate('warehouseId', 'name code')
      .lean();
    return sendSuccess(res, { data: items });
  })
);

router.get(
  '/warehouse/:warehouseId',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const items = await Inventory.find({
      organizationId: req.organizationId,
      warehouseId: req.params.warehouseId,
    })
      .populate('productId', 'name sku minStockLevel')
      .lean();
    return sendSuccess(res, { data: items });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const inv = await Inventory.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    })
      .populate('productId', 'name sku category unitOfMeasure unitCost minStockLevel reorderLevel')
      .populate('warehouseId', 'name code')
      .lean();
    if (!inv) throw new AppError('Inventory record not found', 404, 'INVENTORY_NOT_FOUND');
    return sendSuccess(res, {
      data: { ...inv, stockStatus: inventoryService.computeStockStatus(inv, inv.productId) },
    });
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
  '/adjustments',
  requirePermission(PERMISSIONS.INVENTORY_ADJUST),
  validate(adjustmentSchema),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.adjustStock({
      ...req.body,
      organizationId: req.organizationId,
      performedBy: req.user._id,
    });
    return sendSuccess(res, {
      statusCode: result.duplicate ? 200 : 201,
      message: result.duplicate ? 'Adjustment already processed (idempotent)' : 'Stock adjusted',
      data: result,
    });
  })
);

router.post(
  '/adjust',
  requirePermission(PERMISSIONS.INVENTORY_ADJUST),
  validate(legacyAdjustSchema),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.adjustStock({
      ...req.body,
      organizationId: req.organizationId,
      performedBy: req.user._id,
    });
    return sendSuccess(res, { message: 'Stock adjusted', data: result });
  })
);

router.post(
  '/reserve',
  requirePermission(PERMISSIONS.INVENTORY_ADJUST),
  validate(reserveReleaseSchema),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.reserveStock({
      ...req.body,
      referenceType: 'MANUAL',
      organizationId: req.organizationId,
      performedBy: req.user._id,
    });
    return sendSuccess(res, { message: 'Stock reserved', data: result });
  })
);

router.post(
  '/release',
  requirePermission(PERMISSIONS.INVENTORY_ADJUST),
  validate(reserveReleaseSchema),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.releaseReservation({
      ...req.body,
      referenceType: 'MANUAL',
      organizationId: req.organizationId,
      performedBy: req.user._id,
    });
    return sendSuccess(res, { message: 'Reservation released', data: result });
  })
);

export default router;
