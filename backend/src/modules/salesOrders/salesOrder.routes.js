import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { PERMISSIONS } from '../../utils/permissions.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import { getPaginationParams, buildPaginationMeta } from '../../utils/pagination.js';
import { getNextOrderNumber } from '../../utils/sequence.js';
import { SalesOrder } from './salesOrder.model.js';
import { Customer } from '../customers/customer.model.js';
import { Warehouse } from '../warehouses/warehouse.model.js';
import { Product } from '../products/product.model.js';
import { reserveStock, releaseReservation, dispatchStock } from '../inventory/inventory.service.js';
import { createNotification } from '../notifications/notification.service.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const router = Router();
router.use(authenticate);

const soItemSchema = z.object({
  productId: z.string(),
  quantity: z.number().positive(),
  unitPrice: z.number().min(0),
  tax: z.number().min(0).optional(),
  discount: z.number().min(0).optional(),
});

const createSoSchema = z.object({
  customerId: z.string(),
  warehouseId: z.string(),
  allocationStrategy: z.enum(['FEFO', 'FIFO']).optional(),
  tax: z.number().min(0).optional(),
  discount: z.number().min(0).optional(),
  deliveryAddress: z
    .object({
      line1: z.string().optional(),
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      postalCode: z.string().optional(),
    })
    .optional(),
  notes: z.string().optional(),
  items: z.array(soItemSchema).min(1),
});

const fulfillSoSchema = z.object({
  idempotencyKey: z.string().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().optional(),
        quantity: z.number().positive().optional(),
      })
    )
    .optional(),
});

const computeTotals = (items, orderTax = 0, orderDiscount = 0) => {
  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const totalAmount = Math.max(0, subtotal + orderTax - orderDiscount);
  return { subtotal, totalAmount };
};

router.get(
  '/',
  requirePermission(PERMISSIONS.SO_READ),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, sort } = getPaginationParams(req.query);
    const filter = { organizationId: req.organizationId };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) filter.orderNumber = { $regex: req.query.search, $options: 'i' };

    const [items, total] = await Promise.all([
      SalesOrder.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('customerId', 'name company email')
        .populate('warehouseId', 'name code')
        .populate('items.productId', 'name sku')
        .lean(),
      SalesOrder.countDocuments(filter),
    ]);
    return sendSuccess(res, { data: items, meta: buildPaginationMeta({ page, limit, total }) });
  })
);

router.post(
  '/',
  requirePermission(PERMISSIONS.SO_WRITE),
  validate(createSoSchema),
  asyncHandler(async (req, res) => {
    const [customer, warehouse] = await Promise.all([
      Customer.findOne({ _id: req.body.customerId, organizationId: req.organizationId }).lean(),
      Warehouse.findOne({ _id: req.body.warehouseId, organizationId: req.organizationId }).lean(),
    ]);
    if (!customer) throw new AppError('Customer not found in organization', 404, 'CUSTOMER_NOT_FOUND');
    if (!warehouse) throw new AppError('Warehouse not found in organization', 404, 'WAREHOUSE_NOT_FOUND');

    const productIds = req.body.items.map((i) => i.productId);
    const validProducts = await Product.countDocuments({
      _id: { $in: productIds },
      organizationId: req.organizationId,
    });
    if (validProducts !== new Set(productIds).size) {
      throw new AppError('One or more products not found in organization', 404, 'PRODUCT_NOT_FOUND');
    }

    const { subtotal, totalAmount } = computeTotals(
      req.body.items,
      req.body.tax || 0,
      req.body.discount || 0
    );
    const orderNumber = await getNextOrderNumber(req.organizationId, 'SO');

    const so = await SalesOrder.create({
      ...req.body,
      orderNumber,
      subtotal,
      totalAmount,
      status: 'DRAFT',
      organizationId: req.organizationId,
      createdBy: req.user._id,
    });

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'SO_CREATED',
      entityType: 'SalesOrder',
      entityId: so._id,
      metadata: { orderNumber, totalAmount },
    });

    return sendSuccess(res, { statusCode: 201, message: 'Sales order created', data: so });
  })
);

router.get(
  '/:id',
  requirePermission(PERMISSIONS.SO_READ),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({
      _id: req.params.id,
      organizationId: req.organizationId,
    })
      .populate('customerId', 'name company email phone')
      .populate('warehouseId', 'name code')
      .populate('items.productId', 'name sku unitOfMeasure')
      .populate('createdBy', 'name email')
      .lean();
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');
    return sendSuccess(res, { data: so });
  })
);

router.patch(
  '/:id',
  requirePermission(PERMISSIONS.SO_WRITE),
  validate(createSoSchema.partial()),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');
    if (so.status !== 'DRAFT') {
      throw new AppError('Only DRAFT sales orders can be edited', 409, 'SO_INVALID_STATUS');
    }

    if (req.body.customerId) so.customerId = req.body.customerId;
    if (req.body.warehouseId) so.warehouseId = req.body.warehouseId;
    if (req.body.deliveryAddress !== undefined) so.deliveryAddress = req.body.deliveryAddress;
    if (req.body.notes !== undefined) so.notes = req.body.notes;
    if (req.body.tax !== undefined) so.tax = req.body.tax;
    if (req.body.discount !== undefined) so.discount = req.body.discount;
    if (req.body.items) so.items = req.body.items;

    const { subtotal, totalAmount } = computeTotals(so.items, so.tax, so.discount);
    so.subtotal = subtotal;
    so.totalAmount = totalAmount;
    await so.save();

    return sendSuccess(res, { message: 'Sales order updated', data: so });
  })
);

/**
 * Confirm sales order and atomically reserve stock across all line items.
 */
router.post(
  '/:id/confirm',
  requirePermission(PERMISSIONS.SO_WRITE),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');
    if (so.status !== 'DRAFT') {
      throw new AppError('Only DRAFT sales orders can be confirmed', 409, 'SO_INVALID_STATUS');
    }

    for (const item of so.items) {
      await reserveStock({
        organizationId: req.organizationId,
        productId: item.productId,
        warehouseId: so.warehouseId,
        quantity: item.quantity,
        strategy: so.allocationStrategy || 'FIFO',
        referenceType: 'SALES_ORDER',
        referenceId: so._id,
        referenceNumber: so.orderNumber,
        idempotencyKey: `so-confirm-res:${so._id}:${item.productId}`,
        performedBy: req.user._id,
      });
      item.reservedQty = item.quantity;
    }

    so.status = 'CONFIRMED';
    await so.save();

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'SO_CONFIRMED',
      entityType: 'SalesOrder',
      entityId: so._id,
      metadata: { orderNumber: so.orderNumber },
    });

    return sendSuccess(res, { message: 'Sales order confirmed and stock reserved', data: so });
  })
);

router.post(
  '/:id/reserve',
  requirePermission(PERMISSIONS.SO_WRITE),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');
    if (so.status === 'RESERVED') {
      return sendSuccess(res, { message: 'Sales order already reserved', data: so });
    }
    if (!['DRAFT', 'CONFIRMED'].includes(so.status)) {
      throw new AppError('Sales order cannot be reserved in current status', 409, 'SO_INVALID_STATUS');
    }

    for (const item of so.items) {
      const toReserve = item.quantity - (item.reservedQty || 0);
      if (toReserve > 0) {
        await reserveStock({
          organizationId: req.organizationId,
          productId: item.productId,
          warehouseId: so.warehouseId,
          quantity: toReserve,
          strategy: so.allocationStrategy || 'FEFO',
          referenceType: 'SALES_ORDER',
          referenceId: so._id,
          referenceNumber: so.orderNumber,
          idempotencyKey: `so-res:${so._id}:${item.productId}`,
          performedBy: req.user._id,
        });
        item.reservedQty = (item.reservedQty || 0) + toReserve;
      }
    }

    so.status = 'RESERVED';
    await so.save();
    return sendSuccess(res, { message: 'Inventory reserved for sales order', data: so });
  })
);

router.post(
  '/:id/fulfill',
  requirePermission(PERMISSIONS.SO_DISPATCH),
  validate(fulfillSoSchema),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');

    if (['FULFILLED', 'DISPATCHED', 'DELIVERED'].includes(so.status)) {
      return sendSuccess(res, { message: 'Sales order already fulfilled (idempotent)', data: so });
    }
    if (!['CONFIRMED', 'RESERVED', 'PARTIALLY_FULFILLED'].includes(so.status)) {
      throw new AppError('Sales order must be CONFIRMED or RESERVED before fulfillment', 409, 'SO_INVALID_STATUS');
    }

    const reqIdemKey = req.body?.idempotencyKey || req.headers['idempotency-key'];
    const incomingItems = req.body?.items;
    let anyShipped = false;

    for (let idx = 0; idx < so.items.length; idx++) {
      const item = so.items[idx];
      const remaining = item.quantity - (item.shippedQty || 0);
      if (remaining <= 0) continue;

      let qtyToShip = remaining;
      if (Array.isArray(incomingItems) && incomingItems.length > 0) {
        const match =
          incomingItems.find((x) => x.productId && x.productId === item.productId.toString()) ||
          incomingItems[idx];
        if (!match || !match.quantity) continue;
        qtyToShip = match.quantity;
      }

      if (qtyToShip > remaining) {
        throw new AppError(
          `Cannot fulfill ${qtyToShip} units; only ${remaining} remaining`,
          400,
          'OVER_FULFILL'
        );
      }

      const idempotencyKey = reqIdemKey
        ? `${reqIdemKey}:${item.productId}:${idx}`
        : `so-fulfill:${so._id}:${item.productId}:${idx}:s${item.shippedQty || 0}`;

      const resDispatch = await dispatchStock({
        organizationId: req.organizationId,
        productId: item.productId,
        warehouseId: so.warehouseId,
        quantity: qtyToShip,
        fromReserved: (item.reservedQty || 0) >= qtyToShip,
        strategy: so.allocationStrategy || 'FIFO',
        referenceType: 'SALES_ORDER',
        referenceId: so._id,
        referenceNumber: so.orderNumber,
        idempotencyKey,
        reason: `Fulfilled for ${so.orderNumber}`,
        performedBy: req.user._id,
      });

      if (!resDispatch.duplicate) {
        item.shippedQty = (item.shippedQty || 0) + qtyToShip;
        item.reservedQty = Math.max(0, (item.reservedQty || 0) - qtyToShip);
        anyShipped = true;
        if (resDispatch.dispatchedBatches) {
          for (const db of resDispatch.dispatchedBatches) {
            so.dispatchedBatches.push({
              productId: item.productId,
              batchId: db.batchId,
              batchNumber: db.batchNumber,
              quantity: db.quantity,
            });
          }
        }
      }
    }

    const allShipped = so.items.every((i) => (i.shippedQty || 0) >= i.quantity);
    so.status = allShipped ? 'FULFILLED' : anyShipped ? 'PARTIALLY_FULFILLED' : so.status;
    if (allShipped) so.dispatchedAt = new Date();
    await so.save();

    if (anyShipped) {
      await recordAudit({
        organizationId: req.organizationId,
        userId: req.user._id,
        action: 'SO_FULFILLED',
        entityType: 'SalesOrder',
        entityId: so._id,
        metadata: { orderNumber: so.orderNumber, status: so.status },
      });
    }

    return sendSuccess(res, { message: 'Sales order fulfilled', data: so });
  })
);

router.post(
  '/:id/dispatch',
  requirePermission(PERMISSIONS.SO_DISPATCH),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');

    if (so.status === 'DISPATCHED' || so.status === 'DELIVERED') {
      return sendSuccess(res, { message: 'Sales order already dispatched (idempotent)', data: so });
    }
    if (!['CONFIRMED', 'RESERVED'].includes(so.status)) {
      throw new AppError('Sales order must be CONFIRMED or RESERVED before dispatch', 409, 'SO_INVALID_STATUS');
    }

    const fromReserved = so.status === 'RESERVED' || so.items.every((i) => (i.reservedQty || 0) >= i.quantity);
    const dispatchedBatches = [];

    for (let idx = 0; idx < so.items.length; idx++) {
      const item = so.items[idx];
      const resDispatch = await dispatchStock({
        organizationId: req.organizationId,
        productId: item.productId,
        warehouseId: so.warehouseId,
        quantity: item.quantity,
        fromReserved,
        strategy: so.allocationStrategy || 'FEFO',
        referenceType: 'SALES_ORDER',
        referenceId: so._id,
        referenceNumber: so.orderNumber,
        idempotencyKey: `so-dispatch:${so._id}:${item.productId}:${idx}`,
        reason: `Dispatched for ${so.orderNumber}`,
        performedBy: req.user._id,
      });

      item.shippedQty = item.quantity;
      item.reservedQty = 0;

      if (resDispatch.dispatchedBatches) {
        for (const db of resDispatch.dispatchedBatches) {
          dispatchedBatches.push({
            productId: item.productId,
            batchId: db.batchId,
            batchNumber: db.batchNumber,
            quantity: db.quantity,
          });
        }
      }
    }

    so.status = 'DISPATCHED';
    so.dispatchedAt = new Date();
    so.dispatchedBatches = dispatchedBatches;
    await so.save();

    await createNotification({
      organizationId: req.organizationId,
      type: 'SO_UPDATE',
      severity: 'INFO',
      title: `SO Dispatched: ${so.orderNumber}`,
      message: `Sales Order ${so.orderNumber} has been dispatched.`,
      entityType: 'SalesOrder',
      entityId: so._id,
    });

    return sendSuccess(res, { message: 'Sales order dispatched', data: so });
  })
);

router.post(
  '/:id/cancel',
  requirePermission(PERMISSIONS.SO_WRITE),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOne({ _id: req.params.id, organizationId: req.organizationId });
    if (!so) throw new AppError('Sales order not found', 404, 'SO_NOT_FOUND');

    if (['FULFILLED', 'DISPATCHED', 'DELIVERED', 'CANCELLED'].includes(so.status)) {
      throw new AppError('Sales order cannot be cancelled in current status', 409, 'SO_INVALID_STATUS');
    }

    for (let idx = 0; idx < so.items.length; idx++) {
      const item = so.items[idx];
      if ((item.reservedQty || 0) > 0) {
        await releaseReservation({
          organizationId: req.organizationId,
          productId: item.productId,
          warehouseId: so.warehouseId,
          quantity: item.reservedQty,
          referenceType: 'SALES_ORDER',
          referenceId: so._id,
          referenceNumber: so.orderNumber,
          idempotencyKey: `so-cancel-rel:${so._id}:${item.productId}:${idx}`,
          performedBy: req.user._id,
        });
        item.reservedQty = 0;
      }
    }

    so.status = 'CANCELLED';
    so.cancelledAt = new Date();
    await so.save();

    await recordAudit({
      organizationId: req.organizationId,
      userId: req.user._id,
      action: 'SO_CANCELLED',
      entityType: 'SalesOrder',
      entityId: so._id,
      metadata: { orderNumber: so.orderNumber },
    });

    return sendSuccess(res, { message: 'Sales order cancelled and reservations released', data: so });
  })
);

router.post(
  '/:id/deliver',
  requirePermission(PERMISSIONS.SO_DISPATCH),
  asyncHandler(async (req, res) => {
    const so = await SalesOrder.findOneAndUpdate(
      {
        _id: req.params.id,
        organizationId: req.organizationId,
        status: { $in: ['DISPATCHED', 'FULFILLED'] },
      },
      { $set: { status: 'DELIVERED', deliveredAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!so) throw new AppError('Dispatched sales order not found', 404, 'SO_NOT_FOUND');
    return sendSuccess(res, { message: 'Sales order marked as delivered', data: so });
  })
);

export default router;
