import { Router } from 'express';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { Product } from '../products/product.model.js';
import { Warehouse } from '../warehouses/warehouse.model.js';
import { Inventory } from '../inventory/inventory.model.js';
import { Batch } from '../batches/batch.model.js';
import { PurchaseOrder } from '../purchaseOrders/purchaseOrder.model.js';
import { SalesOrder } from '../salesOrders/salesOrder.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';

const router = Router();
router.use(authenticate);

router.get(
  '/dashboard',
  requirePermission(PERMISSIONS.ANALYTICS_READ),
  asyncHandler(async (req, res) => {
    const orgId = req.organizationId;
    const now = new Date();
    const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const last14Days = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

    const [
      totalProducts,
      totalWarehouses,
      inventoryDocs,
      pendingPOs,
      pendingSOs,
      recentMovements,
      expiringBatches,
      movementTrends,
    ] = await Promise.all([
      Product.countDocuments({ organizationId: orgId, isArchived: false }),
      Warehouse.countDocuments({ organizationId: orgId, isActive: true }),
      Inventory.find({ organizationId: orgId })
        .populate('productId', 'name sku unitCost minStockLevel')
        .populate('warehouseId', 'name code')
        .lean(),
      PurchaseOrder.countDocuments({
        organizationId: orgId,
        status: { $in: ['DRAFT', 'SUBMITTED', 'APPROVED'] },
      }),
      SalesOrder.countDocuments({
        organizationId: orgId,
        status: { $in: ['DRAFT', 'CONFIRMED', 'RESERVED'] },
      }),
      StockMovement.find({ organizationId: orgId })
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('productId', 'name sku')
        .populate('warehouseId', 'name code')
        .populate('batchId', 'batchNumber')
        .lean(),
      Batch.find({
        organizationId: orgId,
        status: 'ACTIVE',
        availableQuantity: { $gt: 0 },
        expiryDate: { $gte: now, $lte: in30Days },
      })
        .sort({ expiryDate: 1 })
        .limit(10)
        .populate('productId', 'name sku')
        .populate('warehouseId', 'name code')
        .lean(),
      StockMovement.aggregate([
        { $match: { organizationId: orgId, createdAt: { $gte: last14Days } } },
        {
          $group: {
            _id: {
              day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              type: '$type',
            },
            totalQty: { $sum: { $abs: '$quantity' } },
          },
        },
        { $sort: { '_id.day': 1 } },
      ]),
    ]);

    let totalInventoryValue = 0;
    const lowStockItems = [];
    const warehouseMap = new Map();

    for (const inv of inventoryDocs) {
      const cost = inv.productId?.unitCost || 0;
      const val = inv.onHandQty * cost;
      totalInventoryValue += val;

      if (inv.productId && inv.availableQty <= inv.productId.minStockLevel) {
        lowStockItems.push({
          productId: inv.productId._id,
          name: inv.productId.name,
          sku: inv.productId.sku,
          warehouse: inv.warehouseId?.name,
          availableQty: inv.availableQty,
          minStockLevel: inv.productId.minStockLevel,
        });
      }

      if (inv.warehouseId) {
        const key = inv.warehouseId._id.toString();
        const curr = warehouseMap.get(key) || {
          warehouseId: key,
          name: inv.warehouseId.name,
          code: inv.warehouseId.code,
          onHandQty: 0,
          reservedQty: 0,
          value: 0,
        };
        curr.onHandQty += inv.onHandQty;
        curr.reservedQty += inv.reservedQty;
        curr.value += val;
        warehouseMap.set(key, curr);
      }
    }

    // Group movement trends by day
    const trendMap = new Map();
    for (const row of movementTrends) {
      const day = row._id.day;
      const entry = trendMap.get(day) || { date: day, inbound: 0, outbound: 0 };
      if (['RECEIVE', 'TRANSFER_IN', 'ADJUST_IN'].includes(row._id.type)) {
        entry.inbound += row.totalQty;
      } else if (['DISPATCH', 'TRANSFER_OUT', 'ADJUST_OUT'].includes(row._id.type)) {
        entry.outbound += row.totalQty;
      }
      trendMap.set(day, entry);
    }

    return sendSuccess(res, {
      data: {
        kpis: {
          totalProducts,
          totalWarehouses,
          totalInventoryValue: Math.round(totalInventoryValue * 100) / 100,
          lowStockCount: lowStockItems.length,
          pendingPurchaseOrders: pendingPOs,
          pendingSalesOrders: pendingSOs,
          expiringBatchesCount: expiringBatches.length,
        },
        lowStockItems: lowStockItems.slice(0, 10),
        expiringBatches,
        recentMovements,
        warehousePerformance: Array.from(warehouseMap.values()),
        inventoryTrends: Array.from(trendMap.values()),
      },
    });
  })
);

export default router;
