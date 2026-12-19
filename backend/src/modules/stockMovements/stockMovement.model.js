import mongoose from 'mongoose';

const stockMovementSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    warehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
      index: true,
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      index: true,
    },
    type: {
      type: String,
      enum: [
        'INITIAL_STOCK',
        'RECEIVE',
        'DISPATCH',
        'RESERVE',
        'RELEASE',
        'ADJUST_IN',
        'ADJUST_OUT',
        'TRANSFER_OUT',
        'TRANSFER_IN',
        'DAMAGED',
        'EXPIRED',
        'RECALL_QUARANTINE',
      ],
      required: true,
      index: true,
    },
    direction: {
      type: String,
      enum: ['IN', 'OUT', 'NEUTRAL'],
      default: 'NEUTRAL',
    },
    quantity: {
      type: Number,
      required: true,
    },
    quantityBefore: {
      type: Number,
      default: 0,
    },
    quantityAfter: {
      type: Number,
      default: 0,
    },
    balanceAfter: {
      type: Number,
      required: true,
    },
    referenceType: {
      type: String,
      enum: ['PURCHASE_ORDER', 'SALES_ORDER', 'TRANSFER', 'RECALL', 'MANUAL', 'SYSTEM'],
      default: 'MANUAL',
    },
    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    referenceNumber: String,
    idempotencyKey: {
      type: String,
    },
    reason: {
      type: String,
      trim: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Enforce append-only immutability on StockMovement ledger (Mongoose 9 async hook)
const preventMutation = async function preventMutation() {
  throw new Error('StockMovement ledger records are immutable and cannot be modified or deleted');
};
stockMovementSchema.pre('updateOne', preventMutation);
stockMovementSchema.pre('updateMany', preventMutation);
stockMovementSchema.pre('findOneAndUpdate', preventMutation);
stockMovementSchema.pre('deleteOne', preventMutation);
stockMovementSchema.pre('deleteMany', preventMutation);
stockMovementSchema.pre('findOneAndDelete', preventMutation);

stockMovementSchema.index({ organizationId: 1, createdAt: -1 });
stockMovementSchema.index({ organizationId: 1, batchId: 1, createdAt: 1 });
stockMovementSchema.index({ organizationId: 1, productId: 1, warehouseId: 1, createdAt: -1 });
stockMovementSchema.index(
  { organizationId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  }
);

export const StockMovement = mongoose.model('StockMovement', stockMovementSchema);
