import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { escapeRegex } from '../../utils/regex.js';
import { Warehouse } from './warehouse.model.js';
import { Inventory } from '../inventory/inventory.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { Transfer } from '../transfers/transfer.model.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const warehouseSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(24).optional(),
  description: z.string().max(500).optional(),
  type: z.enum(['MAIN', 'REGIONAL', 'COLD_STORAGE', 'FULFILLMENT', 'TRANSIT']).optional(),
  address: z
    .object({
      line1: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      postalCode: z.string().optional(),
    })
    .optional(),
  contactPerson: z.string().max(100).optional(),
  phone: z.string().max(40).optional(),
  email: z.string().email().optional().or(z.literal('')),
  managerId: z.string().optional(),
  assignedEmployees: z.array(z.string()).optional(),
  capacityUnits: z.number().min(0).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
  isActive: z.boolean().optional(),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.WAREHOUSES_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) {
      filter.status = req.query.status;
    } else if (req.query.includeArchived !== 'true') {
      filter.isArchived = false;
    }
    if (req.query.type) filter.type = req.query.type;
    if (req.query.search) {
      const safeSearch = escapeRegex(req.query.search);
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { code: { $regex: safeSearch, $options: 'i' } },
        { 'address.city': { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      Warehouse.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('managerId', 'name email')
        .lean(),
      Warehouse.countDocuments(filter),
    ]);
    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.WAREHOUSES_WRITE),
  validate(warehouseSchema),
  asyncHandler(async (req, res) => {
    const code =
      req.body.code?.toUpperCase() ||
      `WH-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const status = req.body.status || (req.body.isActive === false ? 'INACTIVE' : 'ACTIVE');

    const warehouse = await Warehouse.create({
      ...req.body,
      code,
      status,
      isActive: status === 'ACTIVE',
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'WAREHOUSE_CREATED',
      entityType: 'Warehouse',
      entityId: warehouse._id,
      metadata: { name: warehouse.name, code: warehouse.code },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Warehouse created', data: warehouse });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.WAREHOUSES_READ),
  asyncHandler(async (req, res) => {
    const warehouse = await Warehouse.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    })
      .populate('managerId', 'name email')
      .populate('assignedEmployees', 'name email role')
      .lean();
    if (!warehouse) throw new AppError('Warehouse not found', 404, 'WAREHOUSE_NOT_FOUND');

    const [inventory, recentMovements, recentTransfers] = await Promise.all([
      Inventory.find({
        organizationId: req.organizationId,
        warehouseId: warehouse._id,
      })
        .populate('productId', 'name sku unitOfMeasure unitCost minStockLevel')
        .lean(),
      StockMovement.find({
        organizationId: req.organizationId,
        warehouseId: warehouse._id,
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('productId', 'name sku')
        .populate('batchId', 'batchNumber')
        .lean(),
      Transfer.find({
        organizationId: req.organizationId,
        $or: [{ sourceWarehouseId: warehouse._id }, { destinationWarehouseId: warehouse._id }],
      })
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('productId', 'name sku')
        .populate('sourceWarehouseId', 'name code')
        .populate('destinationWarehouseId', 'name code')
        .lean(),
    ]);

    let totalUnits = 0;
    let totalValue = 0;
    const lowStockItems = [];
    for (const inv of inventory) {
      totalUnits += inv.onHandQty || 0;
      totalValue += (inv.onHandQty || 0) * (inv.productId?.unitCost || 0);
      if (inv.productId && inv.availableQty <= inv.productId.minStockLevel) {
        lowStockItems.push(inv);
      }
    }

    return sendSuccess(res, {
      data: {
        warehouse,
        inventory,
        metrics: {
          totalProducts: inventory.length,
          totalUnits,
          totalValue: Math.round(totalValue * 100) / 100,
          lowStockCount: lowStockItems.length,
        },
        lowStockItems,
        recentMovements,
        recentTransfers,
      },
    });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.WAREHOUSES_WRITE),
  validate(warehouseSchema.partial()),
  asyncHandler(async (req, res) => {
    const update = { ...req.body };
    if (update.code) update.code = update.code.toUpperCase();
    if (update.status) {
      update.isActive = update.status === 'ACTIVE';
      update.isArchived = update.status === 'ARCHIVED';
    }

    const warehouse = await Warehouse.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: update },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (!warehouse) throw new AppError('Warehouse not found', 404, 'WAREHOUSE_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'WAREHOUSE_UPDATED',
      entityType: 'Warehouse',
      entityId: warehouse._id,
      metadata: { updatedFields: Object.keys(update) },
    });

    return sendSuccess(res, { message: 'Warehouse updated', data: warehouse });
  })
);

router.delete(
  '/:id',
  requirePermission(PERMISSIONS.WAREHOUSES_WRITE),
  asyncHandler(async (req, res) => {
    const warehouse = await Warehouse.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: { isArchived: true, isActive: false, status: 'ARCHIVED' } },
      { returnDocument: 'after' }
    ).lean();
    if (!warehouse) throw new AppError('Warehouse not found', 404, 'WAREHOUSE_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'WAREHOUSE_ARCHIVED',
      entityType: 'Warehouse',
      entityId: warehouse._id,
      metadata: { code: warehouse.code },
    });

    return sendSuccess(res, { message: 'Warehouse archived', data: warehouse });
  })
);

export default router;
