import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { Product } from '../products/product.model.js';
import { Warehouse } from '../warehouses/warehouse.model.js';
import { Inventory } from '../inventory/inventory.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { Batch } from '../batches/batch.model.js';
import { computeStockStatus } from '../inventory/inventory.service.js';

const router = Router();
router.use(authenticate);

const getWarehouseScope = (user, organizationId) => {
  const filter = { organizationId, isArchived: false };
  if (user.assignedWarehouses && user.assignedWarehouses.length > 0) {
    filter._id = { $in: user.assignedWarehouses };
  }
  return filter;
};

router.get(
  '/dashboard',
  requirePermission(PERMISSIONS.INVENTORY_READ),
  asyncHandler(async (req, res) => {
    const whFilter = getWarehouseScope(req.user, req.organizationId);
    const warehouses = await Warehouse.find(whFilter).select('name code city status').lean();
    const allowedWhIds = warehouses.map((w) => w._id);

    const invFilter = {
      organizationId: req.organizationId,
      ...(allowedWhIds.length ? { warehouseId: { $in: allowedWhIds } } : {}),
    };

    const [totalProducts, inventories, recentMovements] = await Promise.all([
      Product.countDocuments({ organizationId: req.organizationId, isArchived: false, status: 'ACTIVE' }),
      Inventory.find(invFilter)
        .populate('productId', 'name sku unitOfMeasure minStockLevel reorderLevel maxStockLevel')
        .populate('warehouseId', 'name code')
        .lean(),
      StockMovement.find(invFilter)
        .sort({ createdAt: -1 })
        .limit(10)
        .populate('productId', 'name sku')
        .populate('warehouseId', 'name code')
        .populate('performedBy', 'name')
        .lean(),
    ]);

    let totalAvailableUnits = 0;
    const lowStockItems = [];
    const whSummaryMap = new Map(
      warehouses.map((w) => [
        w._id.toString(),
        { _id: w._id, name: w.name, code: w.code, availableUnits: 0, distinctProducts: 0 },
      ])
    );

    for (const inv of inventories) {
      totalAvailableUnits += inv.availableQty || 0;
      const status = computeStockStatus(inv, inv.productId);
      if (status === 'LOW_STOCK' || status === 'OUT_OF_STOCK') {
        lowStockItems.push({
          _id: inv._id,
          productName: inv.productId?.name,
          sku: inv.productId?.sku,
          warehouseName: inv.warehouseId?.name,
          warehouseCode: inv.warehouseId?.code,
          availableQty: inv.availableQty,
          reorderLevel: inv.productId?.reorderLevel ?? inv.productId?.minStockLevel ?? 0,
          stockStatus: status,
        });
      }
      const whEntry = inv.warehouseId?._id && whSummaryMap.get(inv.warehouseId._id.toString());
      if (whEntry) {
        whEntry.availableUnits += inv.availableQty || 0;
        whEntry.distinctProducts += 1;
      }
    }

    return sendSuccess(res, {
      data: {
        kpis: {
          totalProducts,
          totalWarehouses: warehouses.length,
          totalAvailableUnits,
          lowStockCount: lowStockItems.length,
        },
        lowStockItems: lowStockItems.slice(0, 10),
        warehouseOverview: Array.from(whSummaryMap.values()),
        recentMovements,
      },
    });
  })
);

const ALLOWED_EMP_SORT = new Set(['name', 'sellingPrice', 'createdAt']);
const ALLOWED_EMP_STOCK = new Set(['IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']);
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const deriveStockStatus = (availableQty, product) => {
  const minLevel = product?.reorderLevel ?? product?.minStockLevel ?? 0;
  if (availableQty <= 0) return 'OUT_OF_STOCK';
  if (availableQty <= minLevel) return 'LOW_STOCK';
  return 'IN_STOCK';
};

router.get(
  '/products',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPaginationParams(req.query);
    const sortByStock = req.query.sortBy === 'stock';
    const sortBy = ALLOWED_EMP_SORT.has(req.query.sortBy) ? req.query.sortBy : 'name';
    const sortOrder = req.query.sortOrder === 'desc' ? -1 : 1;
    const stockStatusFilter = ALLOWED_EMP_STOCK.has(req.query.stockStatus) ? req.query.stockStatus : '';

    const whFilter = getWarehouseScope(req.user, req.organizationId);
    const warehouses = await Warehouse.find(whFilter).select('_id name code').lean();
    const allowedWhIds = warehouses.map((w) => w._id);

    const filter = { organizationId: req.organizationId, isArchived: false };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = String(req.query.category).trim();
    if (req.query.brand) filter.brand = { $regex: escapeRegex(req.query.brand), $options: 'i' };
    if (req.query.search) {
      const safe = escapeRegex(req.query.search);
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { sku: { $regex: safe, $options: 'i' } },
        { barcode: { $regex: safe, $options: 'i' } },
      ];
    }

    const [products, categoryList] = await Promise.all([
      Product.find(filter)
        .select('name sku barcode brand category description unitOfMeasure imageUrl reorderLevel minStockLevel sellingPrice status createdAt')
        .sort({ [sortBy]: sortOrder })
        .lean(),
      Product.distinct('category', { organizationId: req.organizationId, isArchived: false }),
    ]);

    const prodIds = products.map((p) => p._id);
    const [inventories, batches] = await Promise.all([
      prodIds.length
        ? Inventory.find({
            organizationId: req.organizationId,
            productId: { $in: prodIds },
            ...(allowedWhIds.length ? { warehouseId: { $in: allowedWhIds } } : {}),
          })
            .populate('warehouseId', 'name code')
            .lean()
        : [],
      prodIds.length
        ? Batch.find({
            organizationId: req.organizationId,
            productId: { $in: prodIds },
            availableQuantity: { $gt: 0 },
            ...(allowedWhIds.length ? { warehouseId: { $in: allowedWhIds } } : {}),
          })
            .select('productId batchNumber expiryDate availableQuantity status warehouseId')
            .sort({ expiryDate: 1 })
            .lean()
        : [],
    ]);

    let items = products.map((p) => {
      const prodInv = inventories.filter((i) => i.productId.toString() === p._id.toString());
      const availableQty = prodInv.reduce((sum, i) => sum + (i.availableQty || 0), 0);
      const stockStatus = deriveStockStatus(availableQty, p);
      return {
        ...p,
        availableQty,
        stockStatus,
        warehouseStock: prodInv.map((i) => ({
          warehouseId: i.warehouseId?._id,
          warehouseName: i.warehouseId?.name,
          warehouseCode: i.warehouseId?.code,
          availableQty: i.availableQty,
          reservedQty: i.reservedQty,
          stockStatus: deriveStockStatus(i.availableQty || 0, p),
        })),
        batches: batches.filter((b) => b.productId.toString() === p._id.toString()).slice(0, 5),
      };
    });

    if (stockStatusFilter) {
      items = items.filter((p) => p.stockStatus === stockStatusFilter);
    }
    if (sortByStock) {
      items.sort((a, b) => (sortOrder === 1 ? a.availableQty - b.availableQty : b.availableQty - a.availableQty));
    }

    const total = items.length;
    const paged = items.slice(skip, skip + limit);
    const meta = buildPaginationMeta({ page, limit, total });
    meta.categories = categoryList.filter(Boolean).sort();

    return sendSuccess(res, { data: paged, meta });
  })
);

router.get(
  '/products/:id',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new AppError('Invalid product ID', 400, 'INVALID_ID');
    }

    const product = await Product.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
      isArchived: false,
    })
      .select('name sku barcode brand category description unitOfMeasure imageUrl reorderLevel minStockLevel sellingPrice status createdAt')
      .lean();

    if (!product) {
      throw new AppError('Product not found', 404, 'PRODUCT_NOT_FOUND');
    }

    const whFilter = getWarehouseScope(req.user, req.organizationId);
    const warehouses = await Warehouse.find(whFilter).select('_id name code').lean();
    const allowedWhIds = warehouses.map((w) => w._id);

    const scopedInvFilter = {
      organizationId: req.organizationId,
      productId: product._id,
      ...(allowedWhIds.length ? { warehouseId: { $in: allowedWhIds } } : {}),
    };

    const [inventories, batches, recentMovements] = await Promise.all([
      Inventory.find(scopedInvFilter).populate('warehouseId', 'name code').lean(),
      Batch.find({ ...scopedInvFilter, availableQuantity: { $gt: 0 } })
        .select('batchNumber expiryDate availableQuantity status warehouseId')
        .populate('warehouseId', 'name code')
        .sort({ expiryDate: 1 })
        .limit(15)
        .lean(),
      StockMovement.find(scopedInvFilter)
        .select('movementType quantity reason referenceType referenceCode warehouseId batchId performedBy createdAt')
        .populate('warehouseId', 'name code')
        .populate('batchId', 'batchNumber')
        .populate('performedBy', 'name')
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);

    const availableQty = inventories.reduce((sum, i) => sum + (i.availableQty || 0), 0);
    const stockStatus = deriveStockStatus(availableQty, product);

    return sendSuccess(res, {
      data: {
        product: {
          ...product,
          availableQty,
          stockStatus,
        },
        warehouseStock: inventories.map((i) => ({
          _id: i._id,
          warehouseId: i.warehouseId?._id,
          warehouseName: i.warehouseId?.name,
          warehouseCode: i.warehouseId?.code,
          availableQty: i.availableQty,
          reservedQty: i.reservedQty,
          stockStatus: deriveStockStatus(i.availableQty || 0, product),
        })),
        batches,
        recentMovements,
      },
    });
  })
);

router.get(
  '/warehouses',
  requirePermission(PERMISSIONS.WAREHOUSES_READ),
  asyncHandler(async (req, res) => {
    const whFilter = getWarehouseScope(req.user, req.organizationId);
    const warehouses = await Warehouse.find(whFilter).sort({ name: 1 }).lean();
    const whIds = warehouses.map((w) => w._id);

    const inventories = await Inventory.find({
      organizationId: req.organizationId,
      warehouseId: { $in: whIds },
    })
      .populate('productId', 'name sku unitOfMeasure minStockLevel')
      .lean();

    const data = warehouses.map((w) => {
      const whInv = inventories.filter((i) => i.warehouseId.toString() === w._id.toString());
      return {
        _id: w._id,
        name: w.name,
        code: w.code,
        type: w.type,
        address: w.address,
        status: w.status,
        totalAvailableUnits: whInv.reduce((s, i) => s + (i.availableQty || 0), 0),
        items: whInv.map((i) => ({
          _id: i._id,
          productId: i.productId?._id,
          productName: i.productId?.name,
          sku: i.productId?.sku,
          availableQty: i.availableQty,
          reservedQty: i.reservedQty,
          stockStatus: computeStockStatus(i, i.productId),
        })),
      };
    });

    return sendSuccess(res, { data });
  })
);

export default router;
