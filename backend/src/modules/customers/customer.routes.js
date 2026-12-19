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
import { Customer } from './customer.model.js';
import { SalesOrder } from '../salesOrders/salesOrder.model.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const customerSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().max(40).optional(),
  company: z.string().max(120).optional(),
  address: z
    .object({
      line1: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      postalCode: z.string().optional(),
    })
    .optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
  notes: z.string().optional(),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.CUSTOMERS_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;
    else if (req.query.includeArchived !== 'true') filter.isArchived = false;

    if (req.query.search) {
      const safeSearch = escapeRegex(req.query.search);
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { company: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      Customer.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Customer.countDocuments(filter),
    ]);
    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.CUSTOMERS_WRITE),
  validate(customerSchema),
  asyncHandler(async (req, res) => {
    const customer = await Customer.create({
      ...req.body,
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'CUSTOMER_CREATED',
      entityType: 'Customer',
      entityId: customer._id,
      metadata: { name: customer.name },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Customer created', data: customer });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.CUSTOMERS_READ),
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    }).lean();
    if (!customer) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');

    const orders = await SalesOrder.find({
      organizationId: req.organizationId,
      customerId: customer._id,
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('warehouseId', 'name code')
      .lean();

    const totalSpent = orders.reduce((s, o) => s + (o.totalAmount || 0), 0);

    return sendSuccess(res, {
      data: {
        customer,
        metrics: {
          totalOrders: orders.length,
          totalSpent: Math.round(totalSpent * 100) / 100,
        },
        recentOrders: orders,
      },
    });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.CUSTOMERS_WRITE),
  validate(customerSchema.partial()),
  asyncHandler(async (req, res) => {
    const update = { ...req.body };
    if (update.status === 'ARCHIVED') update.isArchived = true;
    else if (update.status === 'ACTIVE') update.isArchived = false;

    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: update },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (!customer) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');
    return sendSuccess(res, { message: 'Customer updated', data: customer });
  })
);

router.delete(
  '/:id',
  requirePermission(PERMISSIONS.CUSTOMERS_WRITE),
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: { isArchived: true, status: 'ARCHIVED' } },
      { returnDocument: 'after' }
    ).lean();
    if (!customer) throw new AppError('Customer not found', 404, 'CUSTOMER_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'CUSTOMER_ARCHIVED',
      entityType: 'Customer',
      entityId: customer._id,
      metadata: { name: customer.name },
    });

    return sendSuccess(res, { message: 'Customer archived', data: customer });
  })
);

export default router;
