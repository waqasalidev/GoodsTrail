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
import { Supplier } from './supplier.model.js';
import { PurchaseOrder } from '../purchaseOrders/purchaseOrder.model.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const supplierSchema = z.object({
  name: z.string().min(2).max(140),
  code: z.string().max(24).optional(),
  contactName: z.string().max(100).optional(),
  email: z.string().email().optional().or(z.literal('')),
  phone: z.string().max(40).optional(),
  website: z.string().max(200).optional(),
  address: z
    .object({
      line1: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      postalCode: z.string().optional(),
    })
    .optional(),
  taxId: z.string().max(64).optional(),
  paymentTerms: z.string().max(80).optional(),
  leadTimeDays: z.number().min(0).optional(),
  rating: z.number().min(1).max(5).optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'BLOCKED', 'ARCHIVED']).optional(),
  notes: z.string().max(1000).optional(),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.SUPPLIERS_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) {
      filter.status = req.query.status;
    } else if (req.query.includeArchived !== 'true') {
      filter.isArchived = false;
    }
    if (req.query.search) {
      const safeSearch = escapeRegex(req.query.search);
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { contactName: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } },
      ];
    }
    const [items, total] = await Promise.all([
      Supplier.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      Supplier.countDocuments(filter),
    ]);
    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.SUPPLIERS_WRITE),
  validate(supplierSchema),
  asyncHandler(async (req, res) => {
    const payload = { ...req.body };
    if (!payload.email) delete payload.email;
    if (!payload.code) delete payload.code;

    const supplier = await Supplier.create({
      ...payload,
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'SUPPLIER_CREATED',
      entityType: 'Supplier',
      entityId: supplier._id,
      metadata: { name: supplier.name },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Supplier created', data: supplier });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.SUPPLIERS_READ),
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    }).lean();
    if (!supplier) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');

    const purchaseOrders = await PurchaseOrder.find({
      organizationId: req.organizationId,
      supplierId: supplier._id,
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('warehouseId', 'name code')
      .populate('items.productId', 'name sku')
      .lean();

    const totalPurchaseValue = purchaseOrders.reduce((sum, po) => sum + (po.totalAmount || 0), 0);
    const outstandingOrders = purchaseOrders.filter((po) =>
      ['DRAFT', 'SUBMITTED', 'APPROVED'].includes(po.status)
    ).length;

    const productMap = new Map();
    for (const po of purchaseOrders) {
      for (const item of po.items || []) {
        if (item.productId) {
          productMap.set(item.productId._id.toString(), item.productId);
        }
      }
    }

    return sendSuccess(res, {
      data: {
        supplier,
        metrics: {
          totalPurchaseOrders: purchaseOrders.length,
          totalPurchaseValue: Math.round(totalPurchaseValue * 100) / 100,
          outstandingOrders,
        },
        recentPurchases: purchaseOrders,
        suppliedProducts: Array.from(productMap.values()),
      },
    });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.SUPPLIERS_WRITE),
  validate(supplierSchema.partial()),
  asyncHandler(async (req, res) => {
    const update = { ...req.body };
    if (update.status === 'ARCHIVED') update.isArchived = true;
    else if (update.status === 'ACTIVE') update.isArchived = false;

    const supplier = await Supplier.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: update },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (!supplier) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'SUPPLIER_UPDATED',
      entityType: 'Supplier',
      entityId: supplier._id,
      metadata: { updatedFields: Object.keys(update) },
    });

    return sendSuccess(res, { message: 'Supplier updated', data: supplier });
  })
);

router.delete(
  '/:id',
  requirePermission(PERMISSIONS.SUPPLIERS_WRITE),
  asyncHandler(async (req, res) => {
    const supplier = await Supplier.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: { isArchived: true, status: 'ARCHIVED' } },
      { returnDocument: 'after' }
    ).lean();
    if (!supplier) throw new AppError('Supplier not found', 404, 'SUPPLIER_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'SUPPLIER_ARCHIVED',
      entityType: 'Supplier',
      entityId: supplier._id,
      metadata: { name: supplier.name },
    });

    return sendSuccess(res, { message: 'Supplier archived', data: supplier });
  })
);

export default router;
