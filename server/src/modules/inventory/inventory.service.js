import { Inventory } from './inventory.model.js';
import { Batch } from '../batches/batch.model.js';
import { Product } from '../products/product.model.js';
import { Warehouse } from '../warehouses/warehouse.model.js';
import { StockMovement } from '../stockMovements/stockMovement.model.js';
import { AppError } from '../../utils/AppError.js';
import { runWithTransaction } from '../../utils/transaction.js';
import { createNotification } from '../notifications/notification.service.js';
import { recordAudit } from '../auditLogs/auditLog.service.js';

const withSession = (query, session) => (session ? query.session(session) : query);

const ensureProductAndWarehouse = async (organizationId, productId, warehouseId, session) => {
  const [product, warehouse] = await Promise.all([
    withSession(Product.findOne({ _id: productId, organizationId }), session),
    withSession(Warehouse.findOne({ _id: warehouseId, organizationId }), session),
  ]);
  if (!product) throw new AppError('Product not found in organization', 404, 'PRODUCT_NOT_FOUND');
  if (!warehouse) throw new AppError('Warehouse not found in organization', 404, 'WAREHOUSE_NOT_FOUND');
  return { product, warehouse };
};

export const receiveStock = async ({
  organizationId,
  productId,
  warehouseId,
  locationId = null,
  supplierId = null,
  purchaseOrderId = null,
  batchNumber,
  manufacturingDate = null,
  expiryDate = null,
  quantity,
  unitCost = 0,
  referenceType = 'MANUAL',
  referenceId = null,
  referenceNumber = null,
  idempotencyKey = null,
  reason = 'Stock received',
  performedBy = null,
}) => {
  if (quantity <= 0) {
    throw new AppError('Quantity must be greater than zero', 400, 'INVALID_QUANTITY');
  }

  return runWithTransaction(async (session) => {
    if (idempotencyKey) {
      const existing = await withSession(
        StockMovement.findOne({ organizationId, idempotencyKey }),
        session
      );
      if (existing) {
        return { duplicate: true, movement: existing };
      }
    }

    const { product } = await ensureProductAndWarehouse(organizationId, productId, warehouseId, session);

    const normalizedBatchNum = (
      batchNumber || `BCH-${Date.now().toString(36).toUpperCase()}`
    ).toUpperCase();

    let batch = await withSession(
      Batch.findOne({ organizationId, batchNumber: normalizedBatchNum, warehouseId }),
      session
    );

    if (batch) {
      if (batch.productId.toString() !== productId.toString()) {
        throw new AppError('Batch number already assigned to a different product', 409, 'BATCH_CONFLICT');
      }
      batch.initialQuantity += quantity;
      batch.availableQuantity += quantity;
      if (expiryDate) batch.expiryDate = expiryDate;
      if (supplierId) batch.supplierId = supplierId;
      await batch.save(session ? { session } : undefined);
    } else {
      const created = await Batch.create(
        [
          {
            organizationId,
            batchNumber: normalizedBatchNum,
            productId,
            supplierId: supplierId || undefined,
            warehouseId,
            locationId: locationId || undefined,
            purchaseOrderId: purchaseOrderId || undefined,
            manufacturingDate: manufacturingDate || undefined,
            expiryDate: expiryDate || undefined,
            initialQuantity: quantity,
            availableQuantity: quantity,
            reservedQuantity: 0,
            unitCost: unitCost || product.unitCost || 0,
            status: 'ACTIVE',
          },
        ],
        session ? { session } : undefined
      );
      batch = created[0];
    }

    const inv = await Inventory.findOneAndUpdate(
      { organizationId, productId, warehouseId },
      {
        $inc: { onHandQty: quantity, availableQty: quantity },
        $set: { lastMovementAt: new Date() },
      },
      { upsert: true, new: true, ...(session ? { session } : {}) }
    );

    const movementArr = await StockMovement.create(
      [
        {
          organizationId,
          productId,
          warehouseId,
          batchId: batch._id,
          type: 'RECEIVE',
          quantity,
          balanceAfter: inv.onHandQty,
          referenceType,
          referenceId,
          referenceNumber,
          idempotencyKey: idempotencyKey || undefined,
          reason,
          performedBy,
        },
      ],
      session ? { session } : undefined
    );

    return { duplicate: false, batch, inventory: inv, movement: movementArr[0] };
  });
};

export const reserveStock = async ({
  organizationId,
  productId,
  warehouseId,
  batchId = null,
  quantity,
  strategy = 'FEFO',
  referenceType = 'SALES_ORDER',
  referenceId = null,
  referenceNumber = null,
  performedBy = null,
}) => {
  if (quantity <= 0) {
    throw new AppError('Quantity must be greater than zero', 400, 'INVALID_QUANTITY');
  }

  return runWithTransaction(async (session) => {
    await ensureProductAndWarehouse(organizationId, productId, warehouseId, session);

    const batchFilter = {
      organizationId,
      productId,
      warehouseId,
      status: 'ACTIVE',
      availableQuantity: { $gt: 0 },
    };
    if (batchId) batchFilter._id = batchId;

    const sortOrder = strategy === 'FEFO' ? { expiryDate: 1, createdAt: 1 } : { createdAt: 1 };
    const candidateBatches = await withSession(Batch.find(batchFilter).sort(sortOrder), session);

    const totalAvailable = candidateBatches.reduce((sum, b) => sum + b.availableQuantity, 0);
    if (totalAvailable < quantity) {
      throw new AppError(
        `Insufficient available stock in active batches. Requested: ${quantity}, Available: ${totalAvailable}`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }

    let remaining = quantity;
    const allocations = [];

    for (const b of candidateBatches) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, b.availableQuantity);

      const updatedBatch = await Batch.findOneAndUpdate(
        {
          _id: b._id,
          organizationId,
          status: 'ACTIVE',
          availableQuantity: { $gte: take },
        },
        { $inc: { availableQuantity: -take, reservedQuantity: take } },
        { new: true, ...(session ? { session } : {}) }
      );

      if (!updatedBatch) {
        throw new AppError('Concurrent stock modification detected, please retry', 409, 'CONCURRENT_MODIFICATION');
      }

      allocations.push({ batchId: b._id, batchNumber: b.batchNumber, quantity: take });
      remaining -= take;
    }

    const inv = await Inventory.findOneAndUpdate(
      { organizationId, productId, warehouseId, availableQty: { $gte: quantity } },
      {
        $inc: { reservedQty: quantity, availableQty: -quantity },
        $set: { lastMovementAt: new Date() },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!inv) {
      throw new AppError('Insufficient warehouse inventory to reserve', 409, 'INSUFFICIENT_STOCK');
    }

    for (const alloc of allocations) {
      await StockMovement.create(
        [
          {
            organizationId,
            productId,
            warehouseId,
            batchId: alloc.batchId,
            type: 'RESERVE',
            quantity: alloc.quantity,
            balanceAfter: inv.onHandQty,
            referenceType,
            referenceId,
            referenceNumber,
            reason: 'Stock reserved for order',
            performedBy,
          },
        ],
        session ? { session } : undefined
      );
    }

    return { inventory: inv, allocations };
  });
};

export const dispatchStock = async ({
  organizationId,
  productId,
  warehouseId,
  batchId = null,
  quantity,
  fromReserved = false,
  strategy = 'FEFO',
  referenceType = 'MANUAL',
  referenceId = null,
  referenceNumber = null,
  idempotencyKey = null,
  reason = 'Stock dispatched',
  performedBy = null,
}) => {
  if (quantity <= 0) {
    throw new AppError('Quantity must be greater than zero', 400, 'INVALID_QUANTITY');
  }

  const result = await runWithTransaction(async (session) => {
    if (idempotencyKey) {
      const existing = await withSession(
        StockMovement.findOne({ organizationId, idempotencyKey }),
        session
      );
      if (existing) {
        return { duplicate: true, movement: existing };
      }
    }

    const { product } = await ensureProductAndWarehouse(organizationId, productId, warehouseId, session);

    if (batchId) {
      const targetBatch = await withSession(
        Batch.findOne({ _id: batchId, organizationId }),
        session
      );
      if (!targetBatch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');
      if (targetBatch.status !== 'ACTIVE') {
        throw new AppError(
          `Cannot dispatch from batch ${targetBatch.batchNumber} with status ${targetBatch.status}`,
          409,
          'BATCH_NOT_ACTIVE'
        );
      }
    }

    const qtyField = fromReserved ? 'reservedQuantity' : 'availableQuantity';
    const invQtyField = fromReserved ? 'reservedQty' : 'availableQty';

    const batchFilter = {
      organizationId,
      productId,
      warehouseId,
      status: 'ACTIVE',
      [qtyField]: { $gt: 0 },
    };
    if (batchId) batchFilter._id = batchId;

    const sortOrder = strategy === 'FEFO' ? { expiryDate: 1, createdAt: 1 } : { createdAt: 1 };
    const candidateBatches = await withSession(Batch.find(batchFilter).sort(sortOrder), session);

    const totalEligible = candidateBatches.reduce((sum, b) => sum + b[qtyField], 0);
    if (totalEligible < quantity) {
      throw new AppError(
        `Insufficient ${fromReserved ? 'reserved' : 'available'} stock in active batches. Requested: ${quantity}, Eligible: ${totalEligible}`,
        409,
        'INSUFFICIENT_STOCK'
      );
    }

    let remaining = quantity;
    const dispatchedBatches = [];

    for (const b of candidateBatches) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, b[qtyField]);

      const updatedBatch = await Batch.findOneAndUpdate(
        {
          _id: b._id,
          organizationId,
          status: 'ACTIVE',
          [qtyField]: { $gte: take },
        },
        { $inc: { [qtyField]: -take } },
        { new: true, ...(session ? { session } : {}) }
      );

      if (!updatedBatch) {
        throw new AppError('Concurrent stock dispatch conflict, please retry', 409, 'CONCURRENT_MODIFICATION');
      }

      dispatchedBatches.push({ batchId: b._id, batchNumber: b.batchNumber, quantity: take });
      remaining -= take;
    }

    const inv = await Inventory.findOneAndUpdate(
      {
        organizationId,
        productId,
        warehouseId,
        onHandQty: { $gte: quantity },
        [invQtyField]: { $gte: quantity },
      },
      {
        $inc: { onHandQty: -quantity, [invQtyField]: -quantity },
        $set: { lastMovementAt: new Date() },
      },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!inv) {
      throw new AppError('Insufficient warehouse inventory balance', 409, 'INSUFFICIENT_STOCK');
    }

    const movements = [];
    for (let i = 0; i < dispatchedBatches.length; i++) {
      const db = dispatchedBatches[i];
      const mArr = await StockMovement.create(
        [
          {
            organizationId,
            productId,
            warehouseId,
            batchId: db.batchId,
            type: 'DISPATCH',
            quantity: -db.quantity,
            balanceAfter: inv.onHandQty,
            referenceType,
            referenceId,
            referenceNumber,
            idempotencyKey: idempotencyKey && i === 0 ? idempotencyKey : undefined,
            reason,
            performedBy,
          },
        ],
        session ? { session } : undefined
      );
      movements.push(mArr[0]);
    }

    return { duplicate: false, inventory: inv, dispatchedBatches, movements, product };
  });

  if (!result.duplicate && result.product && result.inventory.availableQty <= result.product.minStockLevel) {
    await createNotification({
      organizationId,
      type: 'LOW_STOCK',
      severity: 'WARNING',
      title: `Low Stock Alert: ${result.product.name}`,
      message: `${result.product.name} (${result.product.sku}) has ${result.inventory.availableQty} units available (min: ${result.product.minStockLevel}).`,
      entityType: 'Product',
      entityId: result.product._id,
    });
  }

  return result;
};

export const adjustStock = async ({
  organizationId,
  productId,
  warehouseId,
  batchId,
  quantityDelta,
  reason,
  performedBy,
}) => {
  if (quantityDelta === 0) {
    throw new AppError('Adjustment delta cannot be zero', 400, 'INVALID_QUANTITY');
  }

  const res = await runWithTransaction(async (session) => {
    await ensureProductAndWarehouse(organizationId, productId, warehouseId, session);

    const batch = await withSession(
      Batch.findOne({ _id: batchId, organizationId, productId, warehouseId }),
      session
    );
    if (!batch) throw new AppError('Batch not found for product and warehouse', 404, 'BATCH_NOT_FOUND');

    if (quantityDelta < 0 && batch.availableQuantity < Math.abs(quantityDelta)) {
      throw new AppError('Insufficient available batch quantity for negative adjustment', 409, 'INSUFFICIENT_STOCK');
    }

    const updatedBatch = await Batch.findOneAndUpdate(
      {
        _id: batch._id,
        organizationId,
        ...(quantityDelta < 0 ? { availableQuantity: { $gte: Math.abs(quantityDelta) } } : {}),
      },
      { $inc: { availableQuantity: quantityDelta } },
      { new: true, ...(session ? { session } : {}) }
    );

    if (!updatedBatch) {
      throw new AppError('Concurrent adjustment conflict', 409, 'CONCURRENT_MODIFICATION');
    }

    const inv = await Inventory.findOneAndUpdate(
      {
        organizationId,
        productId,
        warehouseId,
        ...(quantityDelta < 0
          ? { onHandQty: { $gte: Math.abs(quantityDelta) }, availableQty: { $gte: Math.abs(quantityDelta) } }
          : {}),
      },
      {
        $inc: { onHandQty: quantityDelta, availableQty: quantityDelta },
        $set: { lastMovementAt: new Date() },
      },
      { upsert: quantityDelta > 0, new: true, ...(session ? { session } : {}) }
    );

    if (!inv) {
      throw new AppError('Insufficient warehouse inventory for adjustment', 409, 'INSUFFICIENT_STOCK');
    }

    const movementArr = await StockMovement.create(
      [
        {
          organizationId,
          productId,
          warehouseId,
          batchId: batch._id,
          type: quantityDelta > 0 ? 'ADJUST_IN' : 'ADJUST_OUT',
          quantity: quantityDelta,
          balanceAfter: inv.onHandQty,
          referenceType: 'MANUAL',
          reason: reason || 'Manual stock adjustment',
          performedBy,
        },
      ],
      session ? { session } : undefined
    );

    return { batch: updatedBatch, inventory: inv, movement: movementArr[0] };
  });

  await recordAudit({
    organizationId,
    userId: performedBy,
    action: 'STOCK_ADJUSTED',
    entityType: 'Inventory',
    entityId: res.inventory._id,
    metadata: { productId, warehouseId, batchId, quantityDelta, reason },
  });

  return res;
};
