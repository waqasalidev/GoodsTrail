import mongoose from 'mongoose';
import PDFDocument from 'pdfkit';
import { Inventory } from '../inventory/inventory.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { SalesOrder } from '../salesOrders/salesOrder.model.js';
import { PurchaseOrder } from '../purchaseOrders/purchaseOrder.model.js';
import { Batch } from '../batches/batch.model.js';
import { Recall } from '../recalls/recall.model.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';

export const VALID_REPORT_TYPES = [
  'inventory',
  'stock-movements',
  'sales',
  'purchases',
  'warehouse',
  'low-stock',
  'expiry',
  'recalls',
  'valuation',
];

const MAX_EXPORT_ROWS = 5000;
const toObjectId = (id) => (id instanceof mongoose.Types.ObjectId ? id : new mongoose.Types.ObjectId(id));

export const parseReportFilters = (query = {}) => {
  const filters = {};
  if (query.warehouseId) {
    if (!mongoose.Types.ObjectId.isValid(query.warehouseId)) {
      throw new AppError('Invalid warehouseId', 400, 'INVALID_FILTER');
    }
    filters.warehouseId = new mongoose.Types.ObjectId(query.warehouseId);
  }
  if (query.productId) {
    if (!mongoose.Types.ObjectId.isValid(query.productId)) {
      throw new AppError('Invalid productId', 400, 'INVALID_FILTER');
    }
    filters.productId = new mongoose.Types.ObjectId(query.productId);
  }
  if (query.supplierId) {
    if (!mongoose.Types.ObjectId.isValid(query.supplierId)) {
      throw new AppError('Invalid supplierId', 400, 'INVALID_FILTER');
    }
    filters.supplierId = new mongoose.Types.ObjectId(query.supplierId);
  }
  if (query.customerId) {
    if (!mongoose.Types.ObjectId.isValid(query.customerId)) {
      throw new AppError('Invalid customerId', 400, 'INVALID_FILTER');
    }
    filters.customerId = new mongoose.Types.ObjectId(query.customerId);
  }
  if (query.category) filters.category = String(query.category).trim();
  if (query.status) filters.status = String(query.status).trim().toUpperCase();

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
      d.setUTCHours(23, 59, 59, 999);
      filters.dateRange.$lte = d;
    }
  }
  return filters;
};

export const getInventoryReport = async (organizationId, query = {}, exportMode = false) => {
  const orgId = toObjectId(organizationId);
  const { warehouseId, productId, category } = parseReportFilters(query);
  const { page, limit, skip } = getPaginationParams(query);
  const effectiveLimit = exportMode ? MAX_EXPORT_ROWS : limit;
  const effectiveSkip = exportMode ? 0 : skip;

  const match = { organizationId: orgId };
  if (warehouseId) match.warehouseId = warehouseId;
  if (productId) match.productId = productId;

  const pipeline = [
    { $match: match },
    { $lookup: { from: 'products', localField: 'productId', foreignField: '_id', as: 'product' } },
    { $unwind: '$product' },
    { $match: { 'product.isArchived': false, ...(category ? { 'product.category': category } : {}) } },
    { $lookup: { from: 'warehouses', localField: 'warehouseId', foreignField: '_id', as: 'warehouse' } },
    { $unwind: '$warehouse' },
    {
      $project: {
        productName: '$product.name',
        sku: '$product.sku',
        category: '$product.category',
        warehouseCode: '$warehouse.code',
        warehouseName: '$warehouse.name',
        onHandQty: 1,
        reservedQty: 1,
        availableQty: 1,
        quarantinedQty: 1,
        unitCost: { $ifNull: ['$product.unitCost', 0] },
        valuation: { $multiply: ['$onHandQty', { $ifNull: ['$product.unitCost', 0] }] },
        reorderLevel: { $ifNull: ['$product.reorderLevel', '$product.minStockLevel'] },
      },
    },
    { $sort: { productName: 1 } },
  ];

  const [rows, summaryArr] = await Promise.all([
    Inventory.aggregate([...pipeline, { $skip: effectiveSkip }, { $limit: effectiveLimit }]),
    Inventory.aggregate([
      ...pipeline,
      {
        $group: {
          _id: null,
          totalRecords: { $sum: 1 },
          totalOnHand: { $sum: '$onHandQty' },
          totalReserved: { $sum: '$reservedQty' },
          totalAvailable: { $sum: '$availableQty' },
          totalValuation: { $sum: '$valuation' },
        },
      },
    ]),
  ]);

  const s = summaryArr[0] || {
    totalRecords: 0,
    totalOnHand: 0,
    totalReserved: 0,
    totalAvailable: 0,
    totalValuation: 0,
  };

  return {
    summary: {
      totalOnHand: s.totalOnHand,
      totalReserved: s.totalReserved,
      totalAvailable: s.totalAvailable,
      totalValuation: Math.round(s.totalValuation * 100) / 100,
    },
    items: rows,
    meta: buildPaginationMeta({ page, limit: effectiveLimit, total: s.totalRecords }),
  };
};

export const getStockMovementsReport = async (organizationId, query = {}, exportMode = false) => {
  const orgId = toObjectId(organizationId);
  const { warehouseId, productId, dateRange } = parseReportFilters(query);
  const { page, limit, skip } = getPaginationParams(query);
  const effectiveLimit = exportMode ? MAX_EXPORT_ROWS : limit;
  const effectiveSkip = exportMode ? 0 : skip;

  const filter = {
    organizationId: orgId,
    ...(warehouseId ? { warehouseId } : {}),
    ...(productId ? { productId } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };
  if (query.type) filter.type = query.type;

  const [rows, total, typeAgg] = await Promise.all([
    StockMovement.find(filter)
      .sort({ createdAt: -1 })
      .skip(effectiveSkip)
      .limit(effectiveLimit)
      .populate('productId', 'name sku')
      .populate('warehouseId', 'name code')
      .populate('performedBy', 'name')
      .lean(),
    StockMovement.countDocuments(filter),
    StockMovement.aggregate([
      { $match: filter },
      { $group: { _id: '$type', totalQty: { $sum: { $abs: '$quantity' } }, count: { $sum: 1 } } },
    ]),
  ]);

  const items = rows.map((r) => ({
    timestamp: r.createdAt,
    type: r.type,
    productName: r.productId?.name || '',
    sku: r.productId?.sku || '',
    warehouseCode: r.warehouseId?.code || '',
    quantity: r.quantity,
    reference: r.referenceNumber || r.referenceType,
    performedBy: r.performedBy?.name || 'System',
  }));

  return {
    summary: { byType: typeAgg.map((t) => ({ type: t._id, totalQty: t.totalQty, count: t.count })) },
    items,
    meta: buildPaginationMeta({ page, limit: effectiveLimit, total }),
  };
};

export const getSalesReport = async (organizationId, query = {}, exportMode = false) => {
  const orgId = toObjectId(organizationId);
  const { warehouseId, customerId, status, dateRange } = parseReportFilters(query);
  const { page, limit, skip } = getPaginationParams(query);
  const effectiveLimit = exportMode ? MAX_EXPORT_ROWS : limit;
  const effectiveSkip = exportMode ? 0 : skip;

  const match = {
    organizationId: orgId,
    ...(warehouseId ? { warehouseId } : {}),
    ...(customerId ? { customerId } : {}),
    ...(status ? { status } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const [orders, total, agg, topProducts] = await Promise.all([
    SalesOrder.find(match)
      .sort({ createdAt: -1 })
      .skip(effectiveSkip)
      .limit(effectiveLimit)
      .populate('customerId', 'name')
      .populate('warehouseId', 'code')
      .lean(),
    SalesOrder.countDocuments(match),
    SalesOrder.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          orderValue: { $sum: '$totalAmount' },
        },
      },
    ]),
    SalesOrder.aggregate([
      { $match: { ...match, status: { $ne: 'CANCELLED' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.productId',
          orderedQty: { $sum: '$items.quantity' },
          shippedQty: { $sum: { $ifNull: ['$items.shippedQty', 0] } },
          shippedValue: {
            $sum: { $multiply: [{ $ifNull: ['$items.shippedQty', 0] }, '$items.unitPrice'] },
          },
        },
      },
      { $sort: { shippedValue: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'products', localField: '_id', foreignField: '_id', as: 'product' } },
      { $unwind: '$product' },
      { $project: { name: '$product.name', sku: '$product.sku', orderedQty: 1, shippedQty: 1, shippedValue: 1 } },
    ]),
  ]);

  let totalSalesValue = 0;
  let fulfilledCount = 0;
  let pendingCount = 0;
  let cancelledCount = 0;
  for (const s of agg) {
    if (s._id !== 'CANCELLED') totalSalesValue += s.orderValue;
    if (['FULFILLED', 'DISPATCHED', 'DELIVERED'].includes(s._id)) fulfilledCount += s.count;
    else if (s._id === 'CANCELLED') cancelledCount += s.count;
    else pendingCount += s.count;
  }

  return {
    summary: {
      totalOrders: total,
      totalSalesValue: Math.round(totalSalesValue * 100) / 100,
      fulfilledCount,
      pendingCount,
      cancelledCount,
      topProducts,
    },
    items: orders.map((o) => ({
      orderNumber: o.orderNumber,
      customer: o.customerId?.name || '',
      warehouseCode: o.warehouseId?.code || '',
      status: o.status,
      totalAmount: o.totalAmount,
      createdAt: o.createdAt,
    })),
    meta: buildPaginationMeta({ page, limit: effectiveLimit, total }),
  };
};

export const getPurchasesReport = async (organizationId, query = {}, exportMode = false) => {
  const orgId = toObjectId(organizationId);
  const { warehouseId, supplierId, status, dateRange } = parseReportFilters(query);
  const { page, limit, skip } = getPaginationParams(query);
  const effectiveLimit = exportMode ? MAX_EXPORT_ROWS : limit;
  const effectiveSkip = exportMode ? 0 : skip;

  const match = {
    organizationId: orgId,
    ...(warehouseId ? { warehouseId } : {}),
    ...(supplierId ? { supplierId } : {}),
    ...(status ? { status } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const [orders, total, receivedAgg] = await Promise.all([
    PurchaseOrder.find(match)
      .sort({ createdAt: -1 })
      .skip(effectiveSkip)
      .limit(effectiveLimit)
      .populate('supplierId', 'name')
      .populate('warehouseId', 'code')
      .lean(),
    PurchaseOrder.countDocuments(match),
    PurchaseOrder.aggregate([
      { $match: { ...match, status: { $ne: 'CANCELLED' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: null,
          totalOrderValue: { $sum: { $multiply: ['$items.quantity', '$items.unitPrice'] } },
          receivedValue: {
            $sum: { $multiply: [{ $ifNull: ['$items.receivedQty', 0] }, '$items.unitPrice'] },
          },
          orderedQty: { $sum: '$items.quantity' },
          receivedQty: { $sum: { $ifNull: ['$items.receivedQty', 0] } },
        },
      },
    ]),
  ]);

  const r = receivedAgg[0] || { totalOrderValue: 0, receivedValue: 0, orderedQty: 0, receivedQty: 0 };

  return {
    summary: {
      totalOrders: total,
      totalPurchaseValue: Math.round(r.totalOrderValue * 100) / 100,
      receivedPurchaseValue: Math.round(r.receivedValue * 100) / 100,
      orderedQty: r.orderedQty,
      receivedQty: r.receivedQty,
    },
    items: orders.map((o) => ({
      orderNumber: o.orderNumber,
      supplier: o.supplierId?.name || '',
      warehouseCode: o.warehouseId?.code || '',
      status: o.status,
      totalAmount: o.totalAmount,
      createdAt: o.createdAt,
    })),
    meta: buildPaginationMeta({ page, limit: effectiveLimit, total }),
  };
};

export const getWarehouseReport = async (organizationId, query = {}) => {
  const orgId = toObjectId(organizationId);
  const { warehouseId } = parseReportFilters(query);
  const match = { organizationId: orgId, ...(warehouseId ? { warehouseId } : {}) };

  const items = await Inventory.aggregate([
    { $match: match },
    { $lookup: { from: 'products', localField: 'productId', foreignField: '_id', as: 'product' } },
    { $unwind: '$product' },
    { $lookup: { from: 'warehouses', localField: 'warehouseId', foreignField: '_id', as: 'warehouse' } },
    { $unwind: '$warehouse' },
    {
      $group: {
        _id: '$warehouse._id',
        warehouseName: { $first: '$warehouse.name' },
        warehouseCode: { $first: '$warehouse.code' },
        distinctProducts: { $sum: 1 },
        onHandQty: { $sum: '$onHandQty' },
        reservedQty: { $sum: '$reservedQty' },
        availableQty: { $sum: '$availableQty' },
        valuation: { $sum: { $multiply: ['$onHandQty', { $ifNull: ['$product.unitCost', 0] }] } },
      },
    },
    { $sort: { valuation: -1 } },
  ]);

  return { summary: { warehouseCount: items.length }, items, meta: { total: items.length, page: 1, limit: 100, totalPages: 1 } };
};

export const getLowStockReport = async (organizationId, query = {}, exportMode = false) => {
  const orgId = toObjectId(organizationId);
  const { warehouseId, category } = parseReportFilters(query);
  const { page, limit, skip } = getPaginationParams(query);
  const effectiveLimit = exportMode ? MAX_EXPORT_ROWS : limit;
  const effectiveSkip = exportMode ? 0 : skip;

  const match = { organizationId: orgId, ...(warehouseId ? { warehouseId } : {}) };
  const pipeline = [
    { $match: match },
    { $lookup: { from: 'products', localField: 'productId', foreignField: '_id', as: 'product' } },
    { $unwind: '$product' },
    {
      $match: {
        'product.isArchived': false,
        ...(category ? { 'product.category': category } : {}),
        $expr: { $lte: ['$availableQty', '$product.minStockLevel'] },
      },
    },
    { $lookup: { from: 'warehouses', localField: 'warehouseId', foreignField: '_id', as: 'warehouse' } },
    { $unwind: '$warehouse' },
    {
      $project: {
        productName: '$product.name',
        sku: '$product.sku',
        warehouseCode: '$warehouse.code',
        availableQty: 1,
        reorderLevel: '$product.minStockLevel',
        alertStatus: { $cond: [{ $lte: ['$availableQty', 0] }, 'OUT_OF_STOCK', 'LOW_STOCK'] },
      },
    },
    { $sort: { availableQty: 1 } },
  ];

  const [items, countArr] = await Promise.all([
    Inventory.aggregate([...pipeline, { $skip: effectiveSkip }, { $limit: effectiveLimit }]),
    Inventory.aggregate([...pipeline, { $count: 'total' }]),
  ]);

  const total = countArr[0]?.total || 0;
  return { summary: { totalLowStock: total }, items, meta: buildPaginationMeta({ page, limit: effectiveLimit, total }) };
};

export const getExpiryReport = async (organizationId, query = {}) => {
  const { warehouseId } = parseReportFilters(query);
  const now = new Date();
  const in30Days = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const filter = {
    organizationId,
    ...(warehouseId ? { warehouseId } : {}),
    $or: [
      { status: { $in: ['EXPIRED', 'QUARANTINED'] } },
      { status: { $in: ['ACTIVE', 'EXPIRING_SOON'] }, expiryDate: { $lte: in30Days } },
    ],
  };

  const batches = await Batch.find(filter)
    .sort({ expiryDate: 1 })
    .limit(500)
    .populate('productId', 'name sku')
    .populate('warehouseId', 'code')
    .lean();

  let expiredQty = 0;
  let expiringSoonQty = 0;
  let quarantinedQty = 0;
  const items = batches.map((b) => {
    const isExp = b.status === 'EXPIRED' || (b.expiryDate && new Date(b.expiryDate) <= now);
    if (b.status === 'QUARANTINED') quarantinedQty += b.availableQuantity;
    else if (isExp) expiredQty += b.availableQuantity;
    else expiringSoonQty += b.availableQuantity;

    return {
      batchNumber: b.batchNumber,
      productName: b.productId?.name || '',
      sku: b.productId?.sku || '',
      warehouseCode: b.warehouseId?.code || '',
      availableQuantity: b.availableQuantity,
      expiryDate: b.expiryDate,
      status: isExp ? 'EXPIRED' : b.status,
    };
  });

  return {
    summary: { totalBatches: items.length, expiredQty, expiringSoonQty, quarantinedQty },
    items,
    meta: { total: items.length, page: 1, limit: 500, totalPages: 1 },
  };
};

export const getRecallsReport = async (organizationId, query = {}) => {
  const { dateRange, status } = parseReportFilters(query);
  const filter = {
    organizationId,
    ...(status ? { status } : {}),
    ...(dateRange ? { createdAt: dateRange } : {}),
  };

  const recalls = await Recall.find(filter)
    .sort({ createdAt: -1 })
    .limit(500)
    .populate('productId', 'name sku')
    .populate('batchId', 'batchNumber')
    .lean();

  const totalQuarantined = recalls.reduce((s, r) => s + (r.quarantinedQty || 0), 0);
  const totalDispatched = recalls.reduce((s, r) => s + (r.dispatchedQty || 0), 0);

  return {
    summary: { totalRecalls: recalls.length, totalQuarantined, totalDispatched },
    items: recalls.map((r) => ({
      recallNumber: r.recallNumber,
      productName: r.productId?.name || '',
      batchNumber: r.batchId?.batchNumber || '',
      severity: r.severity,
      status: r.status,
      quarantinedQty: r.quarantinedQty,
      dispatchedQty: r.dispatchedQty,
      createdAt: r.createdAt,
    })),
    meta: { total: recalls.length, page: 1, limit: 500, totalPages: 1 },
  };
};

export const getValuationReport = async (organizationId, query = {}) => {
  const inv = await getInventoryReport(organizationId, query, true);
  return {
    summary: {
      valuationMethod: 'Weighted Unit Cost (onHandQty * product.unitCost)',
      totalValuation: inv.summary.totalValuation,
      totalOnHand: inv.summary.totalOnHand,
    },
    items: inv.items,
    meta: inv.meta,
  };
};

export const runReportByType = async (type, organizationId, query = {}, exportMode = false) => {
  switch (type) {
    case 'inventory':
      return getInventoryReport(organizationId, query, exportMode);
    case 'stock-movements':
      return getStockMovementsReport(organizationId, query, exportMode);
    case 'sales':
      return getSalesReport(organizationId, query, exportMode);
    case 'purchases':
      return getPurchasesReport(organizationId, query, exportMode);
    case 'warehouse':
      return getWarehouseReport(organizationId, query);
    case 'low-stock':
      return getLowStockReport(organizationId, query, exportMode);
    case 'expiry':
      return getExpiryReport(organizationId, query);
    case 'recalls':
      return getRecallsReport(organizationId, query);
    case 'valuation':
      return getValuationReport(organizationId, query);
    default:
      throw new AppError(`Invalid report type: ${type}`, 400, 'INVALID_REPORT_TYPE');
  }
};

const escapeCsv = (val) => {
  if (val === null || val === undefined) return '';
  const str = val instanceof Date ? val.toISOString() : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const buildCsvBuffer = (items = []) => {
  if (items.length === 0) return Buffer.from('No data\n', 'utf8');
  const keys = Object.keys(items[0]).filter((k) => k !== '_id');
  const header = keys.join(',');
  const rows = items.map((row) => keys.map((k) => escapeCsv(row[k])).join(','));
  return Buffer.from([header, ...rows].join('\n'), 'utf8');
};

export const streamPdfReport = (res, { title, summary, items = [] }) => {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  doc.pipe(res);

  doc.fontSize(18).text(`TraceFlow Report: ${title.toUpperCase()}`, { underline: true });
  doc.fontSize(10).text(`Generated: ${new Date().toISOString()}`).moveDown();

  if (summary && Object.keys(summary).length > 0) {
    doc.fontSize(12).text('Summary:', { bold: true });
    for (const [k, v] of Object.entries(summary)) {
      if (typeof v !== 'object') {
        doc.fontSize(10).text(`• ${k}: ${v}`);
      }
    }
    doc.moveDown();
  }

  doc.fontSize(12).text(`Records (${items.length}):`).moveDown(0.5);
  const limited = items.slice(0, 200);
  if (limited.length === 0) {
    doc.fontSize(10).text('No matching records.');
  } else {
    const keys = Object.keys(limited[0]).filter((k) => k !== '_id').slice(0, 6);
    limited.forEach((row, idx) => {
      const line = keys.map((k) => `${k}: ${row[k] ?? ''}`).join(' | ');
      doc.fontSize(8).text(`${idx + 1}. ${line}`);
    });
  }

  doc.end();
};
