import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { Warehouse } from './warehouse.model.js';
import { Inventory } from '../inventory/inventory.model.js';

const router = Router();
router.use(authenticate);

const warehouseSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().min(2).max(24).optional(),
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
  managerId: z.string().optional(),
  assignedEmployees: z.array(z.string()).optional(),
  capacityUnits: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.WAREHOUSES_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { code: { $regex: req.query.search, $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      Warehouse.find(filter).sort(sort).skip(skip).limit(limit).populate('managerId', 'name email').lean(),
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
    const warehouse = await Warehouse.create({
      ...req.body,
      code,
      organizationId: req.organizationId,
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

    const inventory = await Inventory.find({
      organizationId: req.organizationId,
      warehouseId: warehouse._id,
    })
      .populate('productId', 'name sku unitOfMeasure unitCost minStockLevel')
      .lean();

    return sendSuccess(res, { data: { warehouse, inventory } });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.WAREHOUSES_WRITE),
  validate(warehouseSchema.partial()),
  asyncHandler(async (req, res) => {
    const warehouse = await Warehouse.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: req.body },
      { new: true, runValidators: true }
    ).lean();
    if (!warehouse) throw new AppError('Warehouse not found', 404, 'WAREHOUSE_NOT_FOUND');
    return sendSuccess(res, { message: 'Warehouse updated', data: warehouse });
  })
);

export default router;
