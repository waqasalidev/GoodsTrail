import { Router } from 'express';
import mongoose from 'mongoose';
import { Organization } from '../organizations/organization.model.js';
import { Product } from '../products/product.model.js';
import { Inventory } from '../inventory/inventory.model.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

const router = Router();

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const serializeStore = (org) => ({
  name: org.name,
  slug: org.slug,
  logoUrl: org.logoUrl || '',
  industry: org.industry || '',
  currency: org.settings?.currency || 'USD',
  storefront: {
    headline: org.storefront?.headline || org.name,
    description: org.storefront?.description || '',
    showExactQuantity: Boolean(org.storefront?.showExactQuantity),
  },
});

const serializePublicProduct = (product, availableQty, showExactQuantity) => {
  const minLevel = product.reorderLevel ?? product.minStockLevel ?? 0;
  const availabilityStatus =
    availableQty <= 0 ? 'OUT_OF_STOCK' : availableQty <= minLevel ? 'LOW_STOCK' : 'IN_STOCK';

  return {
    id: product._id.toString(),
    name: product.name,
    sku: product.sku,
    brand: product.brand || '',
    category: product.category || 'General',
    description: product.description || '',
    unitOfMeasure: product.unitOfMeasure || 'UNIT',
    sellingPrice: product.sellingPrice ?? 0,
    imageUrl: product.imageUrl || '',
    availabilityStatus,
    ...(showExactQuantity ? { availableQty } : {}),
  };
};

const resolveEnabledStore = async (organizationSlug) => {
  const slug = String(organizationSlug || '').trim().toLowerCase();
  const org = await Organization.findOne({
    slug,
    isActive: true,
    status: 'ACTIVE',
  })
    .select('name slug logoUrl industry settings.currency storefront')
    .lean();

  if (!org) {
    throw new AppError('Storefront not found', 404, 'STORE_NOT_FOUND');
  }
  if (!org.storefront?.enabled) {
    throw new AppError('This storefront is currently unavailable', 403, 'STOREFRONT_DISABLED');
  }
  return org;
};

router.get(
  '/:organizationSlug',
  asyncHandler(async (req, res) => {
    const org = await resolveEnabledStore(req.params.organizationSlug);
    const { page, limit, skip } = getPaginationParams(req.query);
    const safeLimit = Math.min(limit, 50);

    const filter = {
      organizationId: org._id,
      isPublished: true,
      status: 'ACTIVE',
      isArchived: false,
    };

    if (req.query.category) {
      filter.category = String(req.query.category).trim();
    }
    if (req.query.search) {
      const safeSearch = escapeRegex(req.query.search);
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { brand: { $regex: safeSearch, $options: 'i' } },
        { category: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const [products, total, categories] = await Promise.all([
      Product.find(filter)
        .select('name sku brand category description unitOfMeasure sellingPrice imageUrl reorderLevel minStockLevel')
        .sort({ name: 1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
      Product.countDocuments(filter),
      Product.distinct('category', {
        organizationId: org._id,
        isPublished: true,
        status: 'ACTIVE',
        isArchived: false,
      }),
    ]);

    const prodIds = products.map((p) => p._id);
    const stockAgg = prodIds.length
      ? await Inventory.aggregate([
          { $match: { organizationId: org._id, productId: { $in: prodIds } } },
          { $group: { _id: '$productId', availableQty: { $sum: '$availableQty' } } },
        ])
      : [];
    const stockMap = new Map(stockAgg.map((s) => [s._id.toString(), s.availableQty]));
    const showExact = Boolean(org.storefront?.showExactQuantity);

    res.setHeader('Cache-Control', 'public, max-age=30');
    return sendSuccess(res, {
      data: {
        store: serializeStore(org),
        categories: categories.filter(Boolean).sort(),
        products: products.map((p) =>
          serializePublicProduct(p, stockMap.get(p._id.toString()) || 0, showExact)
        ),
      },
      meta: buildPaginationMeta({ page, limit: safeLimit, total }),
    });
  })
);

router.get(
  '/:organizationSlug/products/:productId',
  asyncHandler(async (req, res) => {
    const org = await resolveEnabledStore(req.params.organizationSlug);
    if (!mongoose.Types.ObjectId.isValid(req.params.productId)) {
      throw new AppError('Invalid product ID', 400, 'INVALID_ID');
    }

    const product = await Product.findOne({
      _id: req.params.productId,
      organizationId: org._id,
      isPublished: true,
      status: 'ACTIVE',
      isArchived: false,
    })
      .select('name sku brand category description unitOfMeasure sellingPrice imageUrl reorderLevel minStockLevel')
      .lean();

    if (!product) {
      throw new AppError('Product not found in this storefront', 404, 'PRODUCT_NOT_FOUND');
    }

    const stockAgg = await Inventory.aggregate([
      { $match: { organizationId: org._id, productId: product._id } },
      { $group: { _id: '$productId', availableQty: { $sum: '$availableQty' } } },
    ]);
    const availableQty = stockAgg[0]?.availableQty || 0;

    res.setHeader('Cache-Control', 'public, max-age=30');
    return sendSuccess(res, {
      data: {
        store: serializeStore(org),
        product: serializePublicProduct(product, availableQty, Boolean(org.storefront?.showExactQuantity)),
      },
    });
  })
);

export default router;
