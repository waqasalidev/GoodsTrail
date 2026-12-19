import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate, requirePermission, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS, ROLES } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { generateQrDataUrl, signQrToken } from '../../utils/qr.js';
import { Product } from './product.model.js';
import { Category } from '../../models/Category.js';
import { Inventory } from '../inventory/inventory.model.js';
import { Batch } from '../batches/batch.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const productSchema = z.object({
  name: z.string().min(2).max(160),
  sku: z.string().min(2).max(40).optional(),
  barcode: z.string().max(64).optional().or(z.literal('')),
  brand: z.string().max(80).optional(),
  category: z.string().max(80).optional(),
  categoryId: z.string().optional().nullable(),
  description: z.string().max(1000).optional(),
  unitOfMeasure: z.string().max(24).optional(),
  reorderLevel: z.number().min(0).optional(),
  minStockLevel: z.number().min(0).optional(),
  maxStockLevel: z.number().min(0).optional().nullable(),
  unitCost: z.number().min(0).optional(),
  sellingPrice: z.number().min(0).optional(),
  imageUrl: z.string().max(500).optional().or(z.literal('')),
  trackBatches: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional(),
  isArchived: z.boolean().optional(),
});

const ALLOWED_SORT_FIELDS = new Set(['name', 'sku', 'sellingPrice', 'unitCost', 'createdAt']);
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get(
  '/',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPaginationParams(req.query);
    const sortBy = ALLOWED_SORT_FIELDS.has(req.query.sortBy) ? req.query.sortBy : 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;

    const filter = { organizationId: req.organizationId };
    if (req.query.status) {
      filter.status = req.query.status;
    } else if (req.query.includeArchived !== 'true') {
      filter.isArchived = false;
    }

    if (req.query.category) filter.category = req.query.category;
    if (req.query.categoryId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.categoryId)) {
        throw new AppError('Invalid categoryId filter', 400, 'INVALID_ID');
      }
      filter.categoryId = req.query.categoryId;
    }
    if (req.query.brand) filter.brand = { $regex: escapeRegex(req.query.brand), $options: 'i' };
    if (req.query.isPublished === 'true') filter.isPublished = true;
    if (req.query.isPublished === 'false') filter.isPublished = false;

    if (req.query.search) {
      const safeSearch = escapeRegex(req.query.search);
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { sku: { $regex: safeSearch, $options: 'i' } },
        { barcode: { $regex: safeSearch, $options: 'i' } },
        { category: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    if (req.query.lowStock === 'true') {
      const lowInv = await Inventory.aggregate([
        { $match: { organizationId: req.organizationId } },
        {
          $lookup: {
            from: 'products',
            localField: 'productId',
            foreignField: '_id',
            as: 'product',
          },
        },
        { $unwind: '$product' },
        { $match: { $expr: { $lte: ['$availableQty', '$product.minStockLevel'] } } },
        { $group: { _id: '$productId' } },
      ]);
      filter._id = { $in: lowInv.map((i) => i._id) };
    }

    const selectFields = req.user.role === 'EMPLOYEE' ? '-unitCost' : '';
    const [items, total] = await Promise.all([
      Product.find(filter)
        .select(selectFields)
        .sort({ [sortBy]: sortOrder })
        .skip(skip)
        .limit(limit)
        .populate('categoryId', 'name slug')
        .lean(),
      Product.countDocuments(filter),
    ]);

    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.PRODUCTS_WRITE),
  validate(productSchema),
  asyncHandler(async (req, res) => {
    let categoryName = req.body.category || 'General';
    if (req.body.categoryId) {
      if (!mongoose.Types.ObjectId.isValid(req.body.categoryId)) {
        throw new AppError('Invalid categoryId', 400, 'INVALID_CATEGORY');
      }
      const cat = await Category.findOne({
        _id: req.body.categoryId,
        organizationId: req.organizationId,
      }).lean();
      if (!cat) {
        throw new AppError('Category not found in organization', 404, 'CATEGORY_NOT_FOUND');
      }
      categoryName = cat.name;
    }

    const sku =
      req.body.sku?.toUpperCase() ||
      `SKU-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

    const minStock = req.body.minStockLevel ?? req.body.reorderLevel ?? 10;

    const product = await Product.create({
      ...req.body,
      sku,
      barcode: req.body.barcode?.trim() || undefined,
      category: categoryName,
      categoryId: req.body.categoryId || undefined,
      minStockLevel: minStock,
      reorderLevel: req.body.reorderLevel ?? minStock,
      status: req.body.status || 'ACTIVE',
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'PRODUCT_CREATED',
      entityType: 'Product',
      entityId: product._id,
      metadata: { name: product.name, sku: product.sku },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Product created', data: product });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const isEmployee = req.user.role === 'EMPLOYEE';
    const product = await Product.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    })
      .select(isEmployee ? '-unitCost' : '')
      .populate('categoryId', 'name slug')
      .populate('createdBy', isEmployee ? 'name' : 'name email')
      .lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const [inventory, batches, recentMovements] = await Promise.all([
      Inventory.find({
        organizationId: req.organizationId,
        productId: product._id,
      })
        .populate('warehouseId', 'name code')
        .lean(),
      Batch.find({
        organizationId: req.organizationId,
        productId: product._id,
      })
        .sort({ createdAt: -1 })
        .limit(15)
        .populate('warehouseId', 'name code')
        .lean(),
      StockMovement.find({
        organizationId: req.organizationId,
        productId: product._id,
      })
        .sort({ createdAt: -1 })
        .limit(15)
        .populate('warehouseId', 'name code')
        .populate('batchId', 'batchNumber')
        .lean(),
    ]);

    return sendSuccess(res, { data: { product, inventory, batches, recentMovements } });
  })
);

router.get(
  '/:id/qr',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    }).lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const token = signQrToken('PRODUCT', product._id.toString(), req.organizationId.toString());
    const qrUrl = `/products/${product._id}?qr=${encodeURIComponent(token)}`;
    const qrDataUrl = await generateQrDataUrl(qrUrl);

    return sendSuccess(res, { data: { qrDataUrl, qrUrl, sku: product.sku } });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_WRITE),
  validate(productSchema.partial()),
  asyncHandler(async (req, res) => {
    const update = { ...req.body };
    if (!['OWNER', 'ADMIN', 'SUPER_ADMIN'].includes(req.user.role)) {
      delete update.isPublished;
    }
    if (update.sku) update.sku = update.sku.toUpperCase();
    if (update.barcode === '') update.barcode = undefined;

    if (update.categoryId) {
      if (!mongoose.Types.ObjectId.isValid(update.categoryId)) {
        throw new AppError('Invalid categoryId', 400, 'INVALID_CATEGORY');
      }
      const cat = await Category.findOne({
        _id: update.categoryId,
        organizationId: req.organizationId,
      }).lean();
      if (!cat) {
        throw new AppError('Category not found in organization', 404, 'CATEGORY_NOT_FOUND');
      }
      update.category = cat.name;
    }

    if (update.reorderLevel !== undefined && update.minStockLevel === undefined) {
      update.minStockLevel = update.reorderLevel;
    }
    if (update.status === 'ARCHIVED') {
      update.isArchived = true;
    } else if (update.status === 'ACTIVE') {
      update.isArchived = false;
    }

    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: update },
      { returnDocument: 'after', runValidators: true }
    ).lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'PRODUCT_UPDATED',
      entityType: 'Product',
      entityId: product._id,
      metadata: { updatedFields: Object.keys(update) },
    });

    return sendSuccess(res, { message: 'Product updated', data: product });
  })
);

router.patch(
  '/:id/publish',
  requireRole(ROLES.OWNER, ROLES.ADMIN, ROLES.SUPER_ADMIN),
  validate(z.object({ isPublished: z.boolean() })),
  asyncHandler(async (req, res) => {
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: { isPublished: req.body.isPublished } },
      { returnDocument: 'after' }
    ).lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: req.body.isPublished ? 'PRODUCT_PUBLISHED' : 'PRODUCT_UNPUBLISHED',
      entityType: 'Product',
      entityId: product._id,
      metadata: { sku: product.sku, isPublished: product.isPublished },
    });

    return sendSuccess(res, {
      message: product.isPublished ? 'Product published to storefront' : 'Product unpublished',
      data: product,
    });
  })
);

router.delete(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_WRITE),
  asyncHandler(async (req, res) => {
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: { isArchived: true, status: 'ARCHIVED' } },
      { returnDocument: 'after' }
    ).lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'PRODUCT_ARCHIVED',
      entityType: 'Product',
      entityId: product._id,
      metadata: { sku: product.sku },
    });

    return sendSuccess(res, { message: 'Product archived', data: product });
  })
);

export default router;
