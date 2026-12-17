import mongoose from 'mongoose';

const recallSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    recallNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      trim: true,
      default: 'Product Batch Recall',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
      index: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    affectedProducts: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    affectedBatches: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Batch' }],
    affectedWarehouses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse' }],
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
      default: 'HIGH',
    },
    status: {
      type: String,
      enum: ['DRAFT', 'ACTIVE', 'INITIATED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },
    quarantinedQty: {
      type: Number,
      default: 0,
    },
    dispatchedQty: {
      type: Number,
      default: 0,
    },
    affectedCustomers: [
      {
        customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
        salesOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'SalesOrder' },
        orderNumber: String,
        quantity: Number,
      },
    ],
    initiatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    resolvedAt: Date,
    cancelledAt: Date,
    resolutionNotes: String,
  },
  { timestamps: true }
);

recallSchema.index({ organizationId: 1, recallNumber: 1 }, { unique: true });

export const Recall = mongoose.model('Recall', recallSchema);
