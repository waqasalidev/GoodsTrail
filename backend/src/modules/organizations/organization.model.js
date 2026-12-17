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
    industry: {
      type: String,
      trim: true,
      default: 'Supply Chain & Logistics',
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
    settings: {
      allowNegativeStock: { type: Boolean, default: false },
      defaultAllocationStrategy: {
        type: String,
        enum: ['FEFO', 'FIFO'],
        default: 'FEFO',
      },
      currency: { type: String, default: 'USD' },
      lowStockAlertEnabled: { type: Boolean, default: true },
      expiryAlertDays: { type: Number, default: 30 },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Organization = mongoose.model('Organization', organizationSchema);
