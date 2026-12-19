import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    logoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    industry: {
      type: String,
      trim: true,
      default: 'Supply Chain & Logistics',
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    address: {
      line1: String,
      city: String,
      state: String,
      country: String,
      postalCode: String,
    },
    subscription: {
      plan: {
        type: String,
        enum: ['FREE', 'STARTER', 'PRO', 'ENTERPRISE'],
        default: 'FREE',
      },
      status: {
        type: String,
        enum: ['ACTIVE', 'TRIALING', 'PAST_DUE', 'CANCELLED'],
        default: 'ACTIVE',
      },
      seatsLimit: { type: Number, default: 10 },
      warehousesLimit: { type: Number, default: 3 },
      currentPeriodEnd: Date,
    },
    settings: {
      allowNegativeStock: { type: Boolean, default: false },
      defaultAllocationStrategy: {
        type: String,
        enum: ['FEFO', 'FIFO'],
        default: 'FEFO',
      },
      currency: { type: String, default: 'USD' },
      timezone: { type: String, default: 'UTC' },
      dateFormat: { type: String, default: 'YYYY-MM-DD' },
      locale: { type: String, default: 'en-US' },
      lowStockAlertEnabled: { type: Boolean, default: true },
      lowStockThresholdDefault: { type: Number, default: 10 },
      expiryAlertDays: { type: Number, default: 30 },
      defaultWarehouseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse' },
      orderPrefixes: {
        purchaseOrder: { type: String, default: 'PO-' },
        salesOrder: { type: String, default: 'SO-' },
        transfer: { type: String, default: 'TR-' },
      },
    },
    onboarding: {
      currentStep: { type: Number, default: 1, min: 1, max: 6 },
      completedSteps: { type: [Number], default: [] },
      skippedSteps: { type: [Number], default: [] },
      isCompleted: { type: Boolean, default: false },
      completedAt: { type: Date },
      updatedAt: { type: Date },
    },
    storefront: {
      enabled: { type: Boolean, default: false },
      headline: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, default: '' },
      showExactQuantity: { type: Boolean, default: false },
      defaultProductVisibility: { type: Boolean, default: false },
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Organization = mongoose.model('Organization', organizationSchema);
