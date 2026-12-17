import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { Category } from '../../models/Category.js';
import { Product } from '../products/product.model.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const slugify = (text) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const categorySchema = z.object({
  name: z.string().min(2).max(80),
  description: z.string().max(500).optional(),
  parentId: z.string().nullable().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

const ensureNoCircularParent = async (organizationId, categoryId, parentId) => {
  if (!parentId) return;
  if (!mongoose.Types.ObjectId.isValid(parentId)) {
    throw new AppError('Invalid parent category ID', 400, 'INVALID_ID');
  }
  if (categoryId && parentId.toString() === categoryId.toString()) {
    throw new AppError('Category cannot be its own parent', 400, 'CIRCULAR_CATEGORY');
  }

  let currentId = parentId;
  const visited = new Set(categoryId ? [categoryId.toString()] : []);
  while (currentId) {
    if (visited.has(currentId.toString())) {
      throw new AppError('Circular category hierarchy detected', 400, 'CIRCULAR_CATEGORY');
    }
    visited.add(currentId.toString());
    const parent = await Category.findOne({ _id: currentId, organizationId }).lean();
    if (!parent) {
      throw new AppError('Parent category not found in organization', 404, 'CATEGORY_NOT_FOUND');
    }
    currentId = parent.parentId;
  }
};

router.get(
  '/',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) {
      filter.name = { $regex: req.query.search, $options: 'i' };
    }

    const [items, total] = await Promise.all([
      Category.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('parentId', 'name slug')
        .lean(),
      Category.countDocuments(filter),
    ]);

    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.PRODUCTS_WRITE),
  validate(categorySchema),
  asyncHandler(async (req, res) => {
    if (req.body.parentId) {
      await ensureNoCircularParent(req.organizationId, null, req.body.parentId);
    }

    const slug = slugify(req.body.name);
    const status = req.body.status || 'ACTIVE';
    const category = await Category.create({
      organizationId: req.organizationId,
      name: req.body.name.trim(),
      slug,
      description: req.body.description || '',
      parentId: req.body.parentId || null,
      status,
      isActive: status === 'ACTIVE',
      createdBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: category._id,
      metadata: { name: category.name },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Category created', data: category });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const category = await Category.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    })
      .populate('parentId', 'name slug')
      .lean();
    if (!category) throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    return sendSuccess(res, { data: category });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_WRITE),
  validate(categorySchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await Category.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    });
    if (!existing) throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');

    if (req.body.parentId !== undefined) {
      await ensureNoCircularParent(req.organizationId, existing._id, req.body.parentId);
      existing.parentId = req.body.parentId || null;
    }
    if (req.body.name) {
      existing.name = req.body.name.trim();
      existing.slug = slugify(req.body.name);
    }
    if (req.body.description !== undefined) existing.description = req.body.description;
    if (req.body.status) {
      existing.status = req.body.status;
      existing.isActive = req.body.status === 'ACTIVE';
    }

    await existing.save();

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'CATEGORY_UPDATED',
      entityType: 'Category',
      entityId: existing._id,
      metadata: req.body,
    });

    return sendSuccess(res, { message: 'Category updated', data: existing });
  })
);

router.delete(
  '/:id',
  requirePermission(PERMISSIONS.PRODUCTS_WRITE),
  asyncHandler(async (req, res) => {
    const category = await Category.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    });
    if (!category) throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');

    const childCount = await Category.countDocuments({
      organizationId: req.organizationId,
      parentId: category._id,
    });
    if (childCount > 0) {
      throw new AppError(
        'Cannot delete category with child categories',
        409,
        'CATEGORY_HAS_CHILDREN'
      );
    }

    const dependentProducts = await Product.countDocuments({
      organizationId: req.organizationId,
      categoryId: category._id,
      isArchived: false,
    });

    if (dependentProducts > 0) {
      const reassignTo = req.query.reassignTo;
      if (!reassignTo) {
        throw new AppError(
          `Category is used by ${dependentProducts} product(s). Provide reassignTo or reassign products first.`,
          409,
          'CATEGORY_IN_USE'
        );
      }
      const targetCat = await Category.findOne({
        _id: reassignTo,
        organizationId: req.organizationId,
      });
      if (!targetCat) {
        throw new AppError('Reassignment target category not found', 404, 'CATEGORY_NOT_FOUND');
      }
      await Product.updateMany(
        { organizationId: req.organizationId, categoryId: category._id },
        { $set: { categoryId: targetCat._id, category: targetCat.name } }
      );
    }

    await Category.deleteOne({ _id: category._id, organizationId: req.organizationId });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'CATEGORY_ARCHIVED',
      entityType: 'Category',
      entityId: category._id,
      metadata: { name: category.name },
    });

    return sendSuccess(res, { message: 'Category deleted', data: { deleted: true } });
  })
);

export default router;
