import mongoose from 'mongoose';
import { Product } from '../products/product.model.js';
import { Warehouse } from '../warehouses/warehouse.model.js';
import { Supplier } from '../suppliers/supplier.model.js';
import { Inventory } from '../inventory/inventory.model.js';
import { Batch } from '../batches/batch.model.js';
import { PurchaseOrder } from '../purchaseOrders/purchaseOrder.model.js';
import { SalesOrder } from '../salesOrders/salesOrder.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { AuditLog } from '../auditLogs/auditLog.model.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

const parseFilters = (query = {}) => {
  const filters = {};
  if (query.warehouseId) {
    if (!mongoose.Types.ObjectId.isValid(query.warehouseId)) {
      throw new AppError('Invalid warehouseId filter', 400, 'INVALID_FILTER');
    }
    filters.warehouseId = new mongoose.Types.ObjectId(query.warehouseId);
  }
  if (query.category && typeof query.category === 'string') {
    filters.category = query.category.trim();
  }
  if (query.startDate || query.endDate) {
    filters.dateRange = {};
    if (query.startDate) {
      const d = new Date(query.startDate);
      if (Number.isNaN(d.getTime())) throw new AppError('Invalid startDate', 400, 'INVALID_FILTER');
      filters.dateRange.$gte = d;
    }
    if (query.endDate) {
      const d = new Date(query.endDate);
      if (Number.isNaN(d.getTime())) throw new AppError('Invalid endDate', 400, 'INVALID_FILTER');
      d.setHours(23, 59, 59, 999);
      filters.dateRange.$lte = d;
    }
  }
  return filters;
};

export const getDashboardOverview = async (organizationId, query = {}) => {
  const { warehouseId, category, dateRange } = parseFilters(query);
  const now = new Date();
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const productMatch = { organizationId, isArchived: false };
  if (category) productMatch.category = category;

  const invMatch = { organizationId };
  if (warehouseId) invMatch.warehouseId = warehouseId;

  const poMatch = {
    organizationId,
    status: { $in: ['DRAFT', 'SUBMITTED', 'APPROVED'] },
    ...(warehouseId ? { warehouseId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const soMatch = {
    organizationId,
    status: { $in: ['DRAFT', 'CONFIRMED', 'RESERVED'] },
    ...(warehouseId ? { warehouseId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const [
    totalProducts,
    totalWarehouses,
    totalSuppliers,
    invAgg,
    pendingPurchaseOrders,
    pendingSalesOrders,
    expiringBatchesCount,
    categories,
  ] = await Promise.all([
    Product.countDocuments(productMatch),
    Warehouse.countDocuments({ organizationId, isActive: true, isArchived: { $ne: true } }),
    Supplier.countDocuments({ organizationId, status: 'ACTIVE', isArchived: { $ne: true } }),
    Inventory.aggregate([
      { $match: invMatch },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $match: {
          'product.isArchived': false,
          ...(category ? { 'product.category': category } : {}),
        },
      },
      {
        $group: {
          _id: null,
          totalInventoryUnits: { $sum: '$onHandQty' },
          totalInventoryValue: {
            $sum: { $multiply: ['$onHandQty', { $ifNull: ['$product.unitCost', 0] }] },
          },
          lowStockProducts: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ['$availableQty', 0] },
                    { $lte: ['$availableQty', '$product.minStockLevel'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          outOfStockProducts: {
            $sum: { $cond: [{ $lte: ['$availableQty', 0] }, 1, 0] },
          },
        },
      },
    ]),
    PurchaseOrder.countDocuments(poMatch),
    SalesOrder.countDocuments(soMatch),
    Batch.countDocuments({
      organizationId,
      status: 'ACTIVE',
      availableQuantity: { $gt: 0 },
      expiryDate: { $gte: now, $lte: in30Days },
      ...(warehouseId ? { warehouseId } : {}),
    }),
    Product.distinct('category', { organizationId, isArchived: false }),
  ]);

  const stats = invAgg[0] || {
    totalInventoryUnits: 0,
    totalInventoryValue: 0,
    lowStockProducts: 0,
    outOfStockProducts: 0,
  };

  return {
    kpis: {
      totalProducts,
      totalWarehouses,
      totalSuppliers,
      totalInventoryUnits: stats.totalInventoryUnits,
      totalInventoryValue: Math.round(stats.totalInventoryValue * 100) / 100,
      lowStockProducts: stats.lowStockProducts,
      outOfStockProducts: stats.outOfStockProducts,
      pendingPurchaseOrders,
      pendingSalesOrders,
      expiringBatchesCount,
    },
    availableCategories: categories.filter(Boolean),
  };
};

export const getInventorySummary = async (organizationId, query = {}) => {
  const { warehouseId, category } = parseFilters(query);
  const invMatch = { organizationId };
  if (warehouseId) invMatch.warehouseId = warehouseId;

  const basePipeline = [
    { $match: invMatch },
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $match: {
        'product.isArchived': false,
        ...(category ? { 'product.category': category } : {}),
      },
    },
  ];

  const [byWarehouse, byCategory, healthAgg] = await Promise.all([
    Inventory.aggregate([
      ...basePipeline,
      {
        $lookup: {
          from: 'warehouses',
          localField: 'warehouseId',
          foreignField: '_id',
          as: 'warehouse',
        },
      },
      { $unwind: '$warehouse' },
      {
        $group: {
          _id: '$warehouse._id',
          name: { $first: '$warehouse.name' },
          code: { $first: '$warehouse.code' },
          onHandQty: { $sum: '$onHandQty' },
          reservedQty: { $sum: '$reservedQty' },
          value: {
            $sum: { $multiply: ['$onHandQty', { $ifNull: ['$product.unitCost', 0] }] },
          },
        },
      },
      { $sort: { value: -1 } },
    ]),
    Inventory.aggregate([
      ...basePipeline,
      {
        $group: {
          _id: { $ifNull: ['$product.category', 'Uncategorized'] },
          units: { $sum: '$onHandQty' },
          value: {
            $sum: { $multiply: ['$onHandQty', { $ifNull: ['$product.unitCost', 0] }] },
          },
        },
      },
      { $project: { _id: 0, category: '$_id', units: 1, value: 1 } },
      { $sort: { units: -1 } },
    ]),
    Inventory.aggregate([
      ...basePipeline,
      {
        $group: {
          _id: null,
          healthy: {
            $sum: { $cond: [{ $gt: ['$availableQty', '$product.minStockLevel'] }, 1, 0] },
          },
          lowStock: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ['$availableQty', 0] },
                    { $lte: ['$availableQty', '$product.minStockLevel'] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          outOfStock: {
            $sum: { $cond: [{ $lte: ['$availableQty', 0] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const health = healthAgg[0] || { healthy: 0, lowStock: 0, outOfStock: 0 };
  return {
    valueByWarehouse: byWarehouse.map((w) => ({
      ...w,
      value: Math.round(w.value * 100) / 100,
    })),
    distributionByCategory: byCategory,
    healthBreakdown: [
      { status: 'Healthy', count: health.healthy },
      { status: 'Low Stock', count: health.lowStock },
      { status: 'Out of Stock', count: health.outOfStock },
    ],
  };
};

export const getOrderSummary = async (organizationId, query = {}) => {
  const { warehouseId, dateRange } = parseFilters(query);
  const baseMatch = {
    organizationId,
    ...(warehouseId ? { warehouseId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const [poByStatus, soByStatus, poMonthly, soMonthly, recentPOs, recentSOs] = await Promise.all([
    PurchaseOrder.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } },
    ]),
    SalesOrder.aggregate([
      { $match: baseMatch },
      { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } },
    ]),
    PurchaseOrder.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 },
          amount: { $sum: '$totalAmount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    SalesOrder.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 },
          amount: { $sum: '$totalAmount' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    PurchaseOrder.find(baseMatch)
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('supplierId', 'name')
      .lean(),
    SalesOrder.find(baseMatch)
      .sort({ createdAt: -1 })
      .limit(5)
      .populate('customerId', 'name')
      .lean(),
  ]);

  const monthMap = new Map();
  for (const row of poMonthly) {
    monthMap.set(row._id, { month: row._id, purchaseOrders: row.count, salesOrders: 0 });
  }
  for (const row of soMonthly) {
    const entry = monthMap.get(row._id) || { month: row._id, purchaseOrders: 0, salesOrders: 0 };
    entry.salesOrders = row.count;
    monthMap.set(row._id, entry);
  }

  return {
    purchaseOrdersByStatus: poByStatus.map((s) => ({ status: s._id, count: s.count, amount: s.amount })),
    salesOrdersByStatus: soByStatus.map((s) => ({ status: s._id, count: s.count, amount: s.amount })),
    monthlyOrderTrends: Array.from(monthMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
    recentOrders: [
      ...recentPOs.map((po) => ({
        id: po._id,
        orderNumber: po.orderNumber,
        type: 'PURCHASE_ORDER',
        party: po.supplierId?.name || 'Supplier',
        status: po.status,
        totalAmount: po.totalAmount,
        createdAt: po.createdAt,
      })),
      ...recentSOs.map((so) => ({
        id: so._id,
        orderNumber: so.orderNumber,
        type: 'SALES_ORDER',
        party: so.customerId?.name || 'Customer',
        status: so.status,
        totalAmount: so.totalAmount,
        createdAt: so.createdAt,
      })),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8),
  };
};

export const getStockMovementsSummary = async (organizationId, query = {}) => {
  const { warehouseId, category, dateRange } = parseFilters(query);
  const defaultStart = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const match = {
    organizationId,
    createdAt: dateRange || { $gte: defaultStart },
    ...(warehouseId ? { warehouseId } : {}),
  };

  const pipeline = [{ $match: match }];
  if (category) {
    pipeline.push(
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      { $match: { 'product.category': category } }
    );
  }

  pipeline.push(
    {
      $group: {
        _id: {
          day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          type: '$type',
        },
        totalQty: { $sum: { $abs: '$quantity' } },
      },
    },
    { $sort: { '_id.day': 1 } }
  );

  const rows = await StockMovement.aggregate(pipeline);
  const trendMap = new Map();
  for (const r of rows) {
    const day = r._id.day;
    const entry = trendMap.get(day) || { date: day, inbound: 0, outbound: 0 };
    if (['RECEIVE', 'TRANSFER_IN', 'ADJUST_IN'].includes(r._id.type)) {
      entry.inbound += r.totalQty;
    } else if (['DISPATCH', 'TRANSFER_OUT', 'ADJUST_OUT', 'RECALL_QUARANTINE'].includes(r._id.type)) {
      entry.outbound += r.totalQty;
    }
    trendMap.set(day, entry);
  }

  return { trends: Array.from(trendMap.values()) };
};

export const getLowStockAlerts = async (organizationId, query = {}) => {
  const { warehouseId, category } = parseFilters(query);
  const { page, limit, skip } = getPaginationParams(query);

  const match = { organizationId };
  if (warehouseId) match.warehouseId = warehouseId;

  const pipeline = [
    { $match: match },
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $match: {
        'product.isArchived': false,
        ...(category ? { 'product.category': category } : {}),
        $expr: { $lte: ['$availableQty', '$product.minStockLevel'] },
      },
    },
    {
      $lookup: {
        from: 'warehouses',
        localField: 'warehouseId',
        foreignField: '_id',
        as: 'warehouse',
      },
    },
    { $unwind: '$warehouse' },
    {
      $project: {
        _id: 1,
        productId: '$product._id',
        productName: '$product.name',
        sku: '$product.sku',
        category: '$product.category',
        warehouseId: '$warehouse._id',
        warehouseName: '$warehouse.name',
        warehouseCode: '$warehouse.code',
        availableQty: '$availableQty',
        reorderLevel: '$product.minStockLevel',
        alertStatus: {
          $cond: [{ $lte: ['$availableQty', 0] }, 'OUT_OF_STOCK', 'LOW_STOCK'],
        },
      },
    },
    { $sort: { availableQty: 1 } },
  ];

  const [items, countArr] = await Promise.all([
    Inventory.aggregate([...pipeline, { $skip: skip }, { $limit: limit }]),
    Inventory.aggregate([...pipeline, { $count: 'total' }]),
  ]);

  const total = countArr[0]?.total || 0;
  return { items, meta: buildPaginationMeta({ page, limit, total }) };
};

export const getRecentActivity = async (organizationId, query = {}) => {
  const { dateRange, warehouseId } = parseFilters(query);
  const { page, limit, skip } = getPaginationParams(query);

  const movFilter = {
    organizationId,
    ...(warehouseId ? { warehouseId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const auditFilter = {
    organizationId,
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const [movements, audits, totalMov] = await Promise.all([
    StockMovement.find(movFilter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('productId', 'name sku')
      .populate('warehouseId', 'name code')
      .populate('batchId', 'batchNumber')
      .populate('performedBy', 'name')
      .lean(),
    AuditLog.find(auditFilter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('userId', 'name')
      .lean(),
    StockMovement.countDocuments(movFilter),
  ]);

  const combined = [
    ...movements.map((m) => ({
      id: m._id,
      kind: 'STOCK_MOVEMENT',
      action: m.type,
      title: `${m.type.replace('_', ' ')}: ${m.productId?.name || 'Product'}`,
      subtitle: `${m.warehouseId?.code || ''} · Qty ${m.quantity > 0 ? `+${m.quantity}` : m.quantity}${
        m.batchId?.batchNumber ? ` · ${m.batchId.batchNumber}` : ''
      }`,
      actor: m.performedBy?.name || 'System',
      timestamp: m.createdAt,
    })),
    ...audits.map((a) => ({
      id: a._id,
      kind: 'AUDIT_LOG',
      action: a.action,
      title: a.action.replace(/_/g, ' '),
      subtitle: `${a.entityType}${a.entityId ? ` #${a.entityId.slice(-6)}` : ''}`,
      actor: a.userId?.name || 'System',
      timestamp: a.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, limit);

  return { items: combined, meta: buildPaginationMeta({ page, limit, total: totalMov }) };
};
