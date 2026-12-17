import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { generateQrDataUrl } from '../../utils/qr.js';
import { Product } from '../products/product.model.js';
import { Batch } from '../batches/batch.model.js';
import { Warehouse } from '../warehouses/warehouse.model.js';
import { Inventory } from '../inventory/inventory.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';

const router = Router();
router.use(authenticate);

router.post(
  '/products/:productId',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const product = await Product.findOne({
      _id: req.params.productId,
      organizationId: req.organizationId,
    }).lean();
    if (!product) throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');

    const payload = `traceflow://PRODUCT/${product._id}`;
    const qrDataUrl = await generateQrDataUrl(payload);

    return sendSuccess(res, {
      data: {
        entityType: 'PRODUCT',
        qrPayload: payload,
        qrDataUrl,
        label: {
          title: product.name,
          subtitle: `SKU: ${product.sku}`,
          barcode: product.barcode || null,
        },
      },
    });
  })
);

router.post(
  '/batches/:batchId',
  requirePermission(PERMISSIONS.BATCHES_READ),
  asyncHandler(async (req, res) => {
    const batch = await Batch.findOne({
      _id: req.params.batchId,
      organizationId: req.organizationId,
    })
      .populate('productId', 'name sku')
      .lean();
    if (!batch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');

    const payload = `traceflow://BATCH/${batch._id}`;
    const qrDataUrl = await generateQrDataUrl(payload);

    return sendSuccess(res, {
      data: {
        entityType: 'BATCH',
        qrPayload: payload,
        qrDataUrl,
        label: {
          title: batch.batchNumber,
          subtitle: batch.productId?.name || 'Batch',
          expiryDate: batch.expiryDate || null,
        },
      },
    });
  })
);

router.post(
  '/warehouses/:warehouseId',
  requirePermission(PERMISSIONS.WAREHOUSES_READ),
  asyncHandler(async (req, res) => {
    const warehouse = await Warehouse.findOne({
      _id: req.params.warehouseId,
      organizationId: req.organizationId,
    }).lean();
    if (!warehouse) throw new AppError('Warehouse not found', 404, 'WAREHOUSE_NOT_FOUND');

    const payload = `traceflow://WAREHOUSE/${warehouse._id}`;
    const qrDataUrl = await generateQrDataUrl(payload);

    return sendSuccess(res, {
      data: {
        entityType: 'WAREHOUSE',
        qrPayload: payload,
        qrDataUrl,
        label: {
          title: warehouse.name,
          subtitle: `Code: ${warehouse.code}`,
          type: warehouse.type,
        },
      },
    });
  })
);

router.get(
  '/lookup/:code',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const raw = decodeURIComponent(req.params.code || '').trim();
    if (!raw) throw new AppError('Code is required', 400, 'INVALID_CODE');

    // Check structured traceflow://TYPE/ID payloads
    const uriMatch = raw.match(/^traceflow:\/\/(PRODUCT|BATCH|WAREHOUSE)\/([a-fA-F0-9]{24})$/);
    if (uriMatch) {
      const [, type, id] = uriMatch;
      if (type === 'PRODUCT') {
        const product = await Product.findOne({ _id: id, organizationId: req.organizationId }).lean();
        if (!product) throw new AppError('Code not found in organization', 404, 'CODE_NOT_FOUND');
        const inventory = await Inventory.find({
          organizationId: req.organizationId,
          productId: product._id,
        })
          .populate('warehouseId', 'name code')
          .lean();
        return sendSuccess(res, { data: { entityType: 'PRODUCT', product, inventory } });
      }
      if (type === 'BATCH') {
        const batch = await Batch.findOne({ _id: id, organizationId: req.organizationId })
          .populate('productId', 'name sku')
          .populate('warehouseId', 'name code')
          .populate('supplierId', 'name')
          .lean();
        if (!batch) throw new AppError('Code not found in organization', 404, 'CODE_NOT_FOUND');
        return sendSuccess(res, { data: { entityType: 'BATCH', batch } });
      }
      if (type === 'WAREHOUSE') {
        const warehouse = await Warehouse.findOne({
          _id: id,
          organizationId: req.organizationId,
        }).lean();
        if (!warehouse) throw new AppError('Code not found in organization', 404, 'CODE_NOT_FOUND');
        const [inventory, recentMovements] = await Promise.all([
          Inventory.find({ organizationId: req.organizationId, warehouseId: warehouse._id })
            .populate('productId', 'name sku')
            .lean(),
          StockMovement.find({ organizationId: req.organizationId, warehouseId: warehouse._id })
            .sort({ createdAt: -1 })
            .limit(10)
            .populate('productId', 'name sku')
            .lean(),
        ]);
        return sendSuccess(res, {
          data: { entityType: 'WAREHOUSE', warehouse, inventory, recentMovements },
        });
      }
    }

    // Lookup by Barcode or SKU
    const product = await Product.findOne({
      organizationId: req.organizationId,
      $or: [{ barcode: raw }, { sku: raw.toUpperCase() }],
    }).lean();
    if (product) {
      const inventory = await Inventory.find({
        organizationId: req.organizationId,
        productId: product._id,
      })
        .populate('warehouseId', 'name code')
        .lean();
      return sendSuccess(res, { data: { entityType: 'PRODUCT', product, inventory } });
    }

    // Lookup by Batch Number
    const batch = await Batch.findOne({
      organizationId: req.organizationId,
      batchNumber: raw.toUpperCase(),
    })
      .populate('productId', 'name sku')
      .populate('warehouseId', 'name code')
      .populate('supplierId', 'name')
      .lean();
    if (batch) {
      return sendSuccess(res, { data: { entityType: 'BATCH', batch } });
    }

    // Lookup by Warehouse Code
    const warehouse = await Warehouse.findOne({
      organizationId: req.organizationId,
      code: raw.toUpperCase(),
    }).lean();
    if (warehouse) {
      const inventory = await Inventory.find({
        organizationId: req.organizationId,
        warehouseId: warehouse._id,
      })
        .populate('productId', 'name sku')
        .lean();
      return sendSuccess(res, { data: { entityType: 'WAREHOUSE', warehouse, inventory } });
    }

    // Fallback ObjectId check
    if (mongoose.Types.ObjectId.isValid(raw)) {
      const prodById = await Product.findOne({ _id: raw, organizationId: req.organizationId }).lean();
      if (prodById) {
        return sendSuccess(res, { data: { entityType: 'PRODUCT', product: prodById, inventory: [] } });
      }
    }

    throw new AppError('No matching product, batch, or warehouse found', 404, 'CODE_NOT_FOUND');
  })
);

export default router;
