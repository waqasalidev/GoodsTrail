import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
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
    },
    onHandQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    reservedQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    availableQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    quarantinedQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    unit: {
      type: String,
      trim: true,
      default: 'UNIT',
    },
    lastMovementAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

inventorySchema.index({ organizationId: 1, productId: 1, warehouseId: 1 }, { unique: true });
inventorySchema.index({ organizationId: 1, warehouseId: 1, availableQty: 1 });

export const Inventory = mongoose.model('Inventory', inventorySchema);
