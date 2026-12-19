import { Router } from 'express';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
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

router.get(
  '/products',
  requirePermission(PERMISSIONS.PRODUCTS_READ),
  asyncHandler(async (req, res) => {
    const whFilter = getWarehouseScope(req.user, req.organizationId);
    const warehouses = await Warehouse.find(whFilter).select('_id name code').lean();
    const allowedWhIds = warehouses.map((w) => w._id);

    const filter = { organizationId: req.organizationId, isArchived: false };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.category) filter.category = req.query.category;
    if (req.query.search) {
      const safe = String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: safe, $options: 'i' } },
        { sku: { $regex: safe, $options: 'i' } },
        { barcode: { $regex: safe, $options: 'i' } },
      ];
    }

    const products = await Product.find(filter)
      .select('name sku barcode brand category description unitOfMeasure imageUrl reorderLevel minStockLevel sellingPrice status')
      .sort({ name: 1 })
      .limit(100)
      .lean();

    const prodIds = products.map((p) => p._id);
    const [inventories, batches] = await Promise.all([
      Inventory.find({
        organizationId: req.organizationId,
        productId: { $in: prodIds },
        ...(allowedWhIds.length ? { warehouseId: { $in: allowedWhIds } } : {}),
      })
        .populate('warehouseId', 'name code')
        .lean(),
      Batch.find({
        organizationId: req.organizationId,
        productId: { $in: prodIds },
        availableQuantity: { $gt: 0 },
      })
        .select('productId batchNumber expiryDate availableQuantity status warehouseId')
        .sort({ expiryDate: 1 })
        .lean(),
    ]);

    const items = products.map((p) => {
      const prodInv = inventories.filter((i) => i.productId.toString() === p._id.toString());
      const availableQty = prodInv.reduce((sum, i) => sum + (i.availableQty || 0), 0);
      const minLevel = p.reorderLevel ?? p.minStockLevel ?? 0;
      const stockStatus = availableQty <= 0 ? 'OUT_OF_STOCK' : availableQty <= minLevel ? 'LOW_STOCK' : 'IN_STOCK';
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
        })),
        batches: batches.filter((b) => b.productId.toString() === p._id.toString()).slice(0, 5),
      };
    });

    return sendSuccess(res, { data: items });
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
