import mongoose from 'mongoose';

const soItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    reservedQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    shippedQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    unitPrice: {
      type: Number,
      required: true,
      min: 0,
    },
    tax: {
      type: Number,
      default: 0,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: false }
);

const salesOrderSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    warehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
      index: true,
    },
    items: {
      type: [soItemSchema],
      validate: [(v) => v.length > 0, 'Sales order must have at least one item'],
    },
    dispatchedBatches: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
        batchId: { type: mongoose.Schema.Types.ObjectId, ref: 'Batch' },
        batchNumber: String,
        quantity: Number,
      },
    ],
    subtotal: {
      type: Number,
      default: 0,
    },
    tax: {
      type: Number,
      default: 0,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      default: 0,
    },
    deliveryAddress: {
      line1: String,
      city: String,
      state: String,
      country: String,
      postalCode: String,
    },
    status: {
      type: String,
      enum: [
        'DRAFT',
        'CONFIRMED',
        'RESERVED',
        'PARTIALLY_FULFILLED',
        'FULFILLED',
        'DISPATCHED',
        'DELIVERED',
        'CANCELLED',
      ],
      default: 'DRAFT',
      index: true,
    },
    allocationStrategy: {
      type: String,
      enum: ['FEFO', 'FIFO'],
      default: 'FIFO',
    },
    dispatchedAt: Date,
    deliveredAt: Date,
    cancelledAt: Date,
    notes: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

salesOrderSchema.index({ organizationId: 1, orderNumber: 1 }, { unique: true });

export const SalesOrder = mongoose.model('SalesOrder', salesOrderSchema);
