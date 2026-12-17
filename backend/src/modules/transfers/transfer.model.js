import mongoose from 'mongoose';

const transferSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    transferNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    sourceWarehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
    },
    destinationWarehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    dispatchedBatches: [
      {
        batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch' },
        batchNumber: String,
        expiryDate: Date,
        supplierId: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier' },
        unitCost: Number,
        quantity: Number,
      },
    ],
    status: {
      type: String,
      enum: ['REQUESTED', 'APPROVED', 'IN_TRANSIT', 'RECEIVED', 'CANCELLED'],
      default: 'REQUESTED',
      index: true,
    },
    notes: String,
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    dispatchedAt: Date,
    receivedAt: Date,
  },
  { timestamps: true }
);

transferSchema.index({ organizationId: 1, transferNumber: 1 }, { unique: true });

export const Transfer = mongoose.model('Transfer', transferSchema);
