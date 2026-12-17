import mongoose from 'mongoose';

const batchSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    batchNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },
    supplierId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      index: true,
    },
    warehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
      index: true,
    },
    locationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
    },
    purchaseOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
    },
    manufacturingDate: {
      type: Date,
    },
    expiryDate: {
      type: Date,
      index: true,
    },
    receivedDate: {
      type: Date,
      default: Date.now,
    },
    initialQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    availableQuantity: {
      type: Number,
      required: true,
      min: 0,
    },
    reservedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    unitCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRING_SOON', 'EXPIRED', 'QUARANTINED', 'RECALLED', 'DEPLETED'],
      default: 'ACTIVE',
      index: true,
    },
    notes: String,
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

batchSchema.index({ organizationId: 1, batchNumber: 1, warehouseId: 1 }, { unique: true });
batchSchema.index({ organizationId: 1, productId: 1, warehouseId: 1, status: 1, expiryDate: 1 });

export const Batch = mongoose.model('Batch', batchSchema);
