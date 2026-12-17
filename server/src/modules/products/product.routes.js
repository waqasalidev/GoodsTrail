import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { generateQrDataUrl, signQrToken } from '../../utils/qr.js';
import { Product } from './product.model.js';
import { Inventory } from '../inventory/inventory.model.js';

const router = Router();
router.use(authenticate);

const productSchema = z.object({
  name: z.string().min(2).max(160),
  sku: z.string().min(2).max(40).optional(),
  category: z.string().max(80).optional(),
  description: z.string().max(1000).optional(),
  unitOfMeasure: z.string().max(24).optional(),
  minStockLevel: z.number().min(0).optional(),
  unitCost: z.number().min(0).optional(),
  sellingPrice: z.number().min(0).optional(),
  imageUrl: z.string().url().optional().or(z.literal('')),
  trackBatches: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

router.get(
  '/',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.includeArchived !== 'true') filter.isArchived = false;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.search) {
      filter.$or = [
        { name: { $regex: req.query.search, $options: 'i' } },
        { sku: { $regex: req.query.search, $options: 'i' } },
        { category: { $regex: req.query.search, $options: 'i' } },
      ];
    }

    const [items, total] = await Promise.all([
      Product.find(filter).sort(sort).skip(skip).limit(limit).lean(),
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
    const sku =
      req.body.sku?.toUpperCase() ||
      `SKU-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;

    const product = await Product.create({
      ...req.body,
      sku,
      organizationId: req.organizationId,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Product created', data: product });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    }).lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const inventory = await Inventory.find({
      organizationId: req.organizationId,
      productId: product._id,
    })
      .populate('warehouseId', 'name code')
      .lean();

    return sendSuccess(res, { data: { product, inventory } });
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
    if (update.sku) update.sku = update.sku.toUpperCase();
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: update },
      { new: true, runValidators: true }
    ).lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    return sendSuccess(res, { message: 'Product updated', data: product });
  })
);

router.delete(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_WRITE),
  asyncHandler(async (req, res) => {
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, organizationId: req.organizationId },
      { $set: { isArchived: true } },
      { new: true }
    ).lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    return sendSuccess(res, { message: 'Product archived', data: product });
  })
);

export default router;
