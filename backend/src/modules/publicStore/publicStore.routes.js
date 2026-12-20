import { Router } from 'express';
import mongoose from 'mongoose';
import { Organization } from '../organizations/organization.model.js';
import { Product } from '../products/product.model.js';
import { Inventory } from '../inventory/inventory.model.js';
import { FileRecord } from '../files/file.model.js';
import { readStoredFileBuffer } from '../files/storage.service.js';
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

const PUBLIC_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);

router.get(
  '/images/:fileId',
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.fileId)) {
      throw new AppError('Invalid image ID', 400, 'INVALID_ID');
    }
    const record = await FileRecord.findOne({
      _id: req.params.fileId,
      entityType: 'product',
      isPrivate: false,
    }).lean();

    if (!record || !PUBLIC_IMAGE_MIMES.has(record.mimeType)) {
      throw new AppError('Product image not found', 404, 'IMAGE_NOT_FOUND');
    }

    if (record.provider === 'cloudinary' && record.publicUrl?.startsWith('https://')) {
      return res.redirect(302, record.publicUrl);
    }

    const buffer = await readStoredFileBuffer({
      provider: record.provider,
      storageKey: record.storageKey,
    });
    res.setHeader('Content-Type', record.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(buffer);
  })
);

const ALLOWED_PUBLIC_SORT = new Set(['name', 'sellingPrice', 'createdAt']);
const ALLOWED_PUBLIC_STOCK = new Set(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']);

router.get(
  '/:organizationSlug',
  asyncHandler(async (req, res) => {
    const org = await resolveEnabledStore(req.params.organizationSlug);
    const { page, limit, skip } = getPaginationParams(req.query);
    const safeLimit = Math.min(limit, 50);
    const sortBy = ALLOWED_PUBLIC_SORT.has(req.query.sortBy) ? req.query.sortBy : 'name';
    const sortOrder = req.query.sortOrder === 'desc' ? -1 : 1;
    const stockFilter = ALLOWED_PUBLIC_STOCK.has(req.query.stockStatus) ? req.query.stockStatus : '';

    const filter = {
      organizationId: org._id,
      isPublished: true,
      status: 'ACTIVE',
      isArchived: false,
    };

    if (req.query.category) {
      filter.category = String(req.query.category).trim();
    }
    if (req.query.brand) {
      filter.brand = { $regex: escapeRegex(req.query.brand), $options: 'i' };
    }
    if (req.query.minPrice !== undefined && req.query.minPrice !== '') {
      const minP = Number(req.query.minPrice);
      if (Number.isFinite(minP) && minP >= 0) {
        filter.sellingPrice = { ...(filter.sellingPrice || {}), $gte: minP };
      }
    }
    if (req.query.maxPrice !== undefined && req.query.maxPrice !== '') {
      const maxP = Number(req.query.maxPrice);
      if (Number.isFinite(maxP) && maxP >= 0) {
        filter.sellingPrice = { ...(filter.sellingPrice || {}), $lte: maxP };
      }
    }
    if (req.query.search) {
      const safeSearch = escapeRegex(req.query.search);
      filter.$or = [
        { name: { $regex: safeSearch, $options: 'i' } },
        { sku: { $regex: safeSearch, $options: 'i' } },
        { barcode: { $regex: safeSearch, $options: 'i' } },
        { brand: { $regex: safeSearch, $options: 'i' } },
        { category: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const basePublishedFilter = {
      organizationId: org._id,
      isPublished: true,
      status: 'ACTIVE',
      isArchived: false,
    };

    const [categories, brands] = await Promise.all([
      Product.distinct('category', basePublishedFilter),
      Product.distinct('brand', basePublishedFilter),
    ]);

    const showExact = Boolean(org.storefront?.showExactQuantity);
    let serializedProducts = [];
    let total = 0;

    if (stockFilter) {
      const allMatching = await Product.find(filter)
        .select('name sku brand category description unitOfMeasure sellingPrice imageUrl reorderLevel minStockLevel createdAt')
        .sort({ [sortBy]: sortOrder })
        .lean();

      const prodIds = allMatching.map((p) => p._id);
      const stockAgg = prodIds.length
        ? await Inventory.aggregate([
            { $match: { organizationId: org._id, productId: { $in: prodIds } } },
            { $group: { _id: '$productId', availableQty: { $sum: '$availableQty' } } },
          ])
        : [];
      const stockMap = new Map(stockAgg.map((s) => [s._id.toString(), s.availableQty]));

      const filtered = allMatching
        .map((p) => serializePublicProduct(p, stockMap.get(p._id.toString()) || 0, showExact))
        .filter((p) => p.availabilityStatus === stockFilter);

      total = filtered.length;
      serializedProducts = filtered.slice(skip, skip + safeLimit);
    } else {
      const [products, count] = await Promise.all([
        Product.find(filter)
          .select('name sku brand category description unitOfMeasure sellingPrice imageUrl reorderLevel minStockLevel createdAt')
          .sort({ [sortBy]: sortOrder })
          .skip(skip)
          .limit(safeLimit)
          .lean(),
        Product.countDocuments(filter),
      ]);
      total = count;

      const prodIds = products.map((p) => p._id);
      const stockAgg = prodIds.length
        ? await Inventory.aggregate([
            { $match: { organizationId: org._id, productId: { $in: prodIds } } },
            { $group: { _id: '$productId', availableQty: { $sum: '$availableQty' } } },
          ])
        : [];
      const stockMap = new Map(stockAgg.map((s) => [s._id.toString(), s.availableQty]));

      serializedProducts = products.map((p) =>
        serializePublicProduct(p, stockMap.get(p._id.toString()) || 0, showExact)
      );
    }

    res.setHeader('Cache-Control', 'public, max-age=30');
    return sendSuccess(res, {
      data: {
        store: serializeStore(org),
        categories: categories.filter(Boolean).sort(),
        brands: brands.filter(Boolean).sort(),
        products: serializedProducts,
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

    const [stockAgg, relatedRaw] = await Promise.all([
      Inventory.aggregate([
        { $match: { organizationId: org._id, productId: product._id } },
        { $group: { _id: '$productId', availableQty: { $sum: '$availableQty' } } },
      ]),
      Product.find({
        organizationId: org._id,
        _id: { $ne: product._id },
        isPublished: true,
        status: 'ACTIVE',
        isArchived: false,
        ...(product.category ? { category: product.category } : {}),
      })
        .select('name sku brand category description unitOfMeasure sellingPrice imageUrl reorderLevel minStockLevel')
        .limit(4)
        .lean(),
    ]);
    const availableQty = stockAgg[0]?.availableQty || 0;
    const relatedIds = relatedRaw.map((r) => r._id);
    const relatedStockAgg = relatedIds.length
      ? await Inventory.aggregate([
          { $match: { organizationId: org._id, productId: { $in: relatedIds } } },
          { $group: { _id: '$productId', availableQty: { $sum: '$availableQty' } } },
        ])
      : [];
    const relatedStockMap = new Map(relatedStockAgg.map((s) => [s._id.toString(), s.availableQty]));
    const showExact = Boolean(org.storefront?.showExactQuantity);

    res.setHeader('Cache-Control', 'public, max-age=30');
    return sendSuccess(res, {
      data: {
        store: serializeStore(org),
        product: serializePublicProduct(product, availableQty, showExact),
        relatedProducts: relatedRaw.map((r) =>
          serializePublicProduct(r, relatedStockMap.get(r._id.toString()) || 0, showExact)
        ),
      },
    });
  })
);

export default router;
