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

export const computeStockStatus = (inv, product) => {
  const avail = inv?.availableQty ?? 0;
  const onHand = inv?.onHandQty ?? 0;
  const minLevel = product?.reorderLevel ?? product?.minStockLevel ?? 0;
  const maxLevel = product?.maxStockLevel ?? null;

  if (avail <= 0) return 'OUT_OF_STOCK';
  if (avail <= minLevel) return 'LOW_STOCK';
  if (maxLevel && maxLevel > 0 && onHand > maxLevel) return 'OVERSTOCKED';
  return 'HEALTHY';
};

const ensureProductAndWarehouse = async (organizationId, productId, warehouseId, session) => {
  // Run sequentially: MongoDB forbids concurrent Promise.all operations on the same ClientSession in non-sharded transactions
  const product = await withSession(Product.findOne({ _id: productId, organizationId }), session);
  const warehouse = await withSession(Warehouse.findOne({ _id: warehouseId, organizationId }), session);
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
  notes = '',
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

    const prevInv = await withSession(
      Inventory.findOne({ organizationId, productId, warehouseId }).lean(),
      session
    );
    const qtyBefore = prevInv?.onHandQty || 0;

    const inv = await Inventory.findOneAndUpdate(
      { organizationId, productId, warehouseId },
      {
        $inc: { onHandQty: quantity, availableQty: quantity },
        $set: {
          lastMovementAt: new Date(),
          unit: product.unitOfMeasure || 'UNIT',
        },
      },
      { upsert: true, returnDocument: 'after', ...(session ? { session } : {}) }
    );

    const movementArr = await StockMovement.create(
      [
        {
          organizationId,
          productId,
          warehouseId,
          batchId: batch._id,
          type: 'RECEIVE',
          direction: 'IN',
          quantity,
          quantityBefore: qtyBefore,
          quantityAfter: inv.onHandQty,
          balanceAfter: inv.onHandQty,
          referenceType,
          referenceId,
          referenceNumber,
          idempotencyKey: idempotencyKey || undefined,
          reason,
          notes,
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
  idempotencyKey = null,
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
      if (existing) return { duplicate: true, movement: existing };
    }

    await ensureProductAndWarehouse(organizationId, productId, warehouseId, session);

    const now = new Date();
    const batchFilter = {
      organizationId,
      productId,
      warehouseId,
      status: { $in: ['ACTIVE', 'EXPIRING_SOON'] },
      availableQuantity: { $gt: 0 },
      $or: [{ expiryDate: { $exists: false } }, { expiryDate: null }, { expiryDate: { $gt: now } }],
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
          status: { $in: ['ACTIVE', 'EXPIRING_SOON'] },
          availableQuantity: { $gte: take },
        },
        { $inc: { availableQuantity: -take, reservedQuantity: take } },
        { returnDocument: 'after', ...(session ? { session } : {}) }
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
      { returnDocument: 'after', ...(session ? { session } : {}) }
    );

    if (!inv) {
      throw new AppError('Insufficient warehouse inventory to reserve', 409, 'INSUFFICIENT_STOCK');
    }

    for (let i = 0; i < allocations.length; i++) {
      const alloc = allocations[i];
      await StockMovement.create(
        [
          {
            organizationId,
            productId,
            warehouseId,
            batchId: alloc.batchId,
            type: 'RESERVE',
            direction: 'NEUTRAL',
            quantity: alloc.quantity,
            quantityBefore: inv.onHandQty,
            quantityAfter: inv.onHandQty,
            balanceAfter: inv.onHandQty,
            referenceType,
            referenceId,
            referenceNumber,
            idempotencyKey: idempotencyKey && i === 0 ? idempotencyKey : undefined,
            reason: 'Stock reserved for order',
            performedBy,
          },
        ],
        session ? { session } : undefined
      );
    }

    return { duplicate: false, inventory: inv, allocations };
  });
};

export const releaseReservation = async ({
  organizationId,
  productId,
  warehouseId,
  batchId = null,
  quantity,
  referenceType = 'SALES_ORDER',
  referenceId = null,
  referenceNumber = null,
  idempotencyKey = null,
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
      if (existing) return { duplicate: true, movement: existing };
    }

    await ensureProductAndWarehouse(organizationId, productId, warehouseId, session);

    const batchFilter = {
      organizationId,
      productId,
      warehouseId,
      reservedQuantity: { $gt: 0 },
    };
    if (batchId) batchFilter._id = batchId;

    const reservedBatches = await withSession(Batch.find(batchFilter).sort({ createdAt: 1 }), session);
    const totalReserved = reservedBatches.reduce((sum, b) => sum + b.reservedQuantity, 0);
    if (totalReserved < quantity) {
      throw new AppError(
        `Insufficient reserved stock to release. Requested: ${quantity}, Reserved: ${totalReserved}`,
        409,
        'INSUFFICIENT_RESERVED'
      );
    }

    let remaining = quantity;
    const released = [];
    for (const b of reservedBatches) {
      if (remaining <= 0) break;
      const take = Math.min(remaining, b.reservedQuantity);
      const updated = await Batch.findOneAndUpdate(
        { _id: b._id, organizationId, reservedQuantity: { $gte: take } },
        { $inc: { reservedQuantity: -take, availableQuantity: take } },
        { returnDocument: 'after', ...(session ? { session } : {}) }
      );
      if (!updated) {
        throw new AppError('Concurrent reservation release conflict', 409, 'CONCURRENT_MODIFICATION');
      }
      released.push({ batchId: b._id, quantity: take });
      remaining -= take;
    }

    const inv = await Inventory.findOneAndUpdate(
      { organizationId, productId, warehouseId, reservedQty: { $gte: quantity } },
      {
        $inc: { reservedQty: -quantity, availableQty: quantity },
        $set: { lastMovementAt: new Date() },
      },
      { returnDocument: 'after', ...(session ? { session } : {}) }
    );

    if (!inv) {
      throw new AppError('Insufficient reserved warehouse inventory', 409, 'INSUFFICIENT_RESERVED');
    }

    for (let i = 0; i < released.length; i++) {
      await StockMovement.create(
        [
          {
            organizationId,
            productId,
            warehouseId,
            batchId: released[i].batchId,
            type: 'RELEASE',
            direction: 'NEUTRAL',
            quantity: released[i].quantity,
            quantityBefore: inv.onHandQty,
            quantityAfter: inv.onHandQty,
            balanceAfter: inv.onHandQty,
            referenceType,
            referenceId,
            referenceNumber,
            idempotencyKey: idempotencyKey && i === 0 ? idempotencyKey : undefined,
            reason: 'Reservation released',
            performedBy,
          },
        ],
        session ? { session } : undefined
      );
    }

    return { duplicate: false, inventory: inv, released };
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
      if (!['ACTIVE', 'EXPIRING_SOON'].includes(targetBatch.status)) {
        throw new AppError(
          `Cannot dispatch from batch ${targetBatch.batchNumber} with status ${targetBatch.status}`,
          409,
          'BATCH_NOT_ACTIVE'
        );
      }
      if (targetBatch.expiryDate && targetBatch.expiryDate <= new Date()) {
        throw new AppError(
          `Cannot dispatch from expired batch ${targetBatch.batchNumber}`,
          409,
          'BATCH_EXPIRED'
        );
      }
    }

    const qtyField = fromReserved ? 'reservedQuantity' : 'availableQuantity';
    const invQtyField = fromReserved ? 'reservedQty' : 'availableQty';
    const now = new Date();

    const batchFilter = {
      organizationId,
      productId,
      warehouseId,
      status: { $in: ['ACTIVE', 'EXPIRING_SOON'] },
      [qtyField]: { $gt: 0 },
      $or: [{ expiryDate: { $exists: false } }, { expiryDate: null }, { expiryDate: { $gt: now } }],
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
          status: { $in: ['ACTIVE', 'EXPIRING_SOON'] },
          [qtyField]: { $gte: take },
        },
        { $inc: { [qtyField]: -take } },
        { returnDocument: 'after', ...(session ? { session } : {}) }
      );

      if (!updatedBatch) {
        throw new AppError('Concurrent stock dispatch conflict, please retry', 409, 'CONCURRENT_MODIFICATION');
      }

      if (updatedBatch.availableQuantity === 0 && updatedBatch.reservedQuantity === 0) {
        await Batch.updateOne(
          { _id: updatedBatch._id },
          { $set: { status: 'DEPLETED' } },
          session ? { session } : undefined
        );
      }

      dispatchedBatches.push({ batchId: b._id, batchNumber: b.batchNumber, quantity: take });
      remaining -= take;
    }

    const prevInv = await withSession(
      Inventory.findOne({ organizationId, productId, warehouseId }).lean(),
      session
    );
    const qtyBefore = prevInv?.onHandQty || 0;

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
      { returnDocument: 'after', ...(session ? { session } : {}) }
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
            direction: 'OUT',
            quantity: -db.quantity,
            quantityBefore: qtyBefore,
            quantityAfter: inv.onHandQty,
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
  batchId = null,
  direction = null,
  quantity = null,
  quantityDelta = null,
  reason = 'MANUAL_ADJUSTMENT',
  notes = '',
  idempotencyKey = null,
  performedBy = null,
}) => {
  const delta =
    quantityDelta !== null
      ? quantityDelta
      : direction === 'DECREASE'
      ? -Math.abs(quantity)
      : Math.abs(quantity);

  if (!delta || delta === 0) {
    throw new AppError('Adjustment quantity cannot be zero', 400, 'INVALID_QUANTITY');
  }

  const res = await runWithTransaction(async (session) => {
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

    let targetBatchId = batchId;
    if (delta > 0) {
      if (targetBatchId) {
        const updatedBatch = await Batch.findOneAndUpdate(
          { _id: targetBatchId, organizationId, productId, warehouseId },
          { $inc: { availableQuantity: delta, initialQuantity: delta } },
          { returnDocument: 'after', ...(session ? { session } : {}) }
        );
        if (!updatedBatch) throw new AppError('Batch not found for product and warehouse', 404, 'BATCH_NOT_FOUND');
      } else {
        const adjBatchNum = `ADJ-${Date.now().toString(36).toUpperCase()}-${Math.random()
          .toString(36)
          .substring(2, 5)
          .toUpperCase()}`;
        const created = await Batch.create(
          [
            {
              organizationId,
              batchNumber: adjBatchNum,
              productId,
              warehouseId,
              initialQuantity: delta,
              availableQuantity: delta,
              reservedQuantity: 0,
              unitCost: product.unitCost || 0,
              status: 'ACTIVE',
            },
          ],
          session ? { session } : undefined
        );
        targetBatchId = created[0]._id;
      }
    } else {
      const absDelta = Math.abs(delta);
      if (targetBatchId) {
        const updatedBatch = await Batch.findOneAndUpdate(
          {
            _id: targetBatchId,
            organizationId,
            productId,
            warehouseId,
            availableQuantity: { $gte: absDelta },
          },
          { $inc: { availableQuantity: -absDelta } },
          { returnDocument: 'after', ...(session ? { session } : {}) }
        );
        if (!updatedBatch) {
          throw new AppError(
            'Insufficient available batch quantity for negative adjustment',
            409,
            'INSUFFICIENT_STOCK'
          );
        }
      } else {
        const batches = await withSession(
          Batch.find({
            organizationId,
            productId,
            warehouseId,
            status: 'ACTIVE',
            availableQuantity: { $gt: 0 },
          }).sort({ expiryDate: 1, createdAt: 1 }),
          session
        );
        const totalAvail = batches.reduce((s, b) => s + b.availableQuantity, 0);
        if (totalAvail < absDelta) {
          throw new AppError(
            `Insufficient available stock for decrease. Requested: ${absDelta}, Available: ${totalAvail}`,
            409,
            'INSUFFICIENT_STOCK'
          );
        }
        let rem = absDelta;
        for (const b of batches) {
          if (rem <= 0) break;
          const take = Math.min(rem, b.availableQuantity);
          const upd = await Batch.findOneAndUpdate(
            { _id: b._id, organizationId, availableQuantity: { $gte: take } },
            { $inc: { availableQuantity: -take } },
            { returnDocument: 'after', ...(session ? { session } : {}) }
          );
          if (!upd) throw new AppError('Concurrent adjustment conflict', 409, 'CONCURRENT_MODIFICATION');
          targetBatchId = targetBatchId || b._id;
          rem -= take;
        }
      }
    }

    const prevInv = await withSession(
      Inventory.findOne({ organizationId, productId, warehouseId }).lean(),
      session
    );
    const qtyBefore = prevInv?.onHandQty || 0;

    const inv = await Inventory.findOneAndUpdate(
      {
        organizationId,
        productId,
        warehouseId,
        ...(delta < 0
          ? { onHandQty: { $gte: Math.abs(delta) }, availableQty: { $gte: Math.abs(delta) } }
          : {}),
      },
      {
        $inc: { onHandQty: delta, availableQty: delta },
        $set: { lastMovementAt: new Date(), unit: product.unitOfMeasure || 'UNIT' },
      },
      { upsert: delta > 0, returnDocument: 'after', ...(session ? { session } : {}) }
    );

    if (!inv) {
      throw new AppError('Insufficient warehouse inventory for adjustment', 409, 'INSUFFICIENT_STOCK');
    }

    let movementType = delta > 0 ? 'ADJUST_IN' : 'ADJUST_OUT';
    if (reason === 'INITIAL_STOCK' && delta > 0) movementType = 'INITIAL_STOCK';
    else if (reason === 'DAMAGED_STOCK' && delta < 0) movementType = 'DAMAGED';
    else if (reason === 'EXPIRED_STOCK' && delta < 0) movementType = 'EXPIRED';

    const movementArr = await StockMovement.create(
      [
        {
          organizationId,
          productId,
          warehouseId,
          batchId: targetBatchId || undefined,
          type: movementType,
          direction: delta > 0 ? 'IN' : 'OUT',
          quantity: delta,
          quantityBefore: qtyBefore,
          quantityAfter: inv.onHandQty,
          balanceAfter: inv.onHandQty,
          referenceType: 'MANUAL',
          idempotencyKey: idempotencyKey || undefined,
          reason,
          notes,
          performedBy,
        },
      ],
      session ? { session } : undefined
    );

    return { duplicate: false, inventory: inv, movement: movementArr[0] };
  });

  if (!res.duplicate) {
    await recordAudit({
      organizationId,
      userId: performedBy,
      action: 'STOCK_ADJUSTED',
      entityType: 'Inventory',
      entityId: res.inventory._id,
      metadata: { productId, warehouseId, delta, reason },
    });
  }

  return res;
};

export const quarantineBatchStock = async ({
  organizationId,
  batchId,
  reason = 'Batch recalled',
  performedBy = null,
}) => {
  return runWithTransaction(async (session) => {
    const batch = await withSession(
      Batch.findOne({ _id: batchId, organizationId }),
      session
    );
    if (!batch) throw new AppError('Batch not found', 404, 'BATCH_NOT_FOUND');

    const qtyToQuarantine = batch.availableQuantity || 0;
    batch.status = 'RECALLED';
    batch.availableQuantity = 0;
    await batch.save(session ? { session } : undefined);

    let inv = null;
    if (qtyToQuarantine > 0) {
      const prevInv = await withSession(
        Inventory.findOne({
          organizationId,
          productId: batch.productId,
          warehouseId: batch.warehouseId,
        }).lean(),
        session
      );
      const qtyBefore = prevInv?.onHandQty || 0;

      inv = await Inventory.findOneAndUpdate(
        {
          organizationId,
          productId: batch.productId,
          warehouseId: batch.warehouseId,
          availableQty: { $gte: qtyToQuarantine },
        },
        {
          $inc: {
            availableQty: -qtyToQuarantine,
            quarantinedQty: qtyToQuarantine,
          },
          $set: { lastMovementAt: new Date() },
        },
        { returnDocument: 'after', ...(session ? { session } : {}) }
      );

      await StockMovement.create(
        [
          {
            organizationId,
            productId: batch.productId,
            warehouseId: batch.warehouseId,
            batchId: batch._id,
            type: 'RECALL_QUARANTINE',
            direction: 'NEUTRAL',
            quantity: -qtyToQuarantine,
            quantityBefore: qtyBefore,
            quantityAfter: inv?.onHandQty || qtyBefore,
            balanceAfter: inv?.onHandQty || qtyBefore,
            referenceType: 'RECALL',
            reason: `Batch recalled: ${reason}`,
            performedBy,
          },
        ],
        session ? { session } : undefined
      );
    }

    return { batch, inventory: inv, quarantinedQty: qtyToQuarantine };
  });
};
