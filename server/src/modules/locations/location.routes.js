import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { Location } from './location.model.js';
import { Warehouse } from '../warehouses/warehouse.model.js';

const router = Router();
router.use(authenticate);

const locationSchema = z.object({
  warehouseId: z.string(),
  code: z.string().min(1).max(32),
  zone: z.string().optional(),
  aisle: z.string().optional(),
  rack: z.string().optional(),
  bin: z.string().optional(),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.WAREHOUSES_READ),
  asyncHandler(async (req, res) => {
    const filter = { organizationId: req.organizationId };
    if (req.query.warehouseId) filter.warehouseId = req.query.warehouseId;
    const locations = await Location.find(filter).populate('warehouseId', 'name code').lean();
    return sendSuccess(res, { data: locations });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.WAREHOUSES_WRITE),
  validate(locationSchema),
  asyncHandler(async (req, res) => {
    const warehouse = await Warehouse.findOne({
      _id: req.body.warehouseId,
      organizationId: req.organizationId,
    });
    if (!warehouse) throw new AppError('Warehouse not found', 404, 'WAREHOUSE_NOT_FOUND');

    const location = await Location.create({
      ...req.body,
      code: req.body.code.toUpperCase(),
      organizationId: req.organizationId,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Storage location created', data: location });
  })
);

export default router;
