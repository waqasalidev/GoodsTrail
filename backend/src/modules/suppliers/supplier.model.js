import mongoose from 'mongoose';

const supplierSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      uppercase: true,
      trim: true,
    },
    contactName: String,
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    phone: String,
    address: {
      line1: String,
      city: String,
      state: String,
      country: String,
      postalCode: String,
    },
    leadTimeDays: {
      type: Number,
      default: 7,
      min: 0,
    },
    rating: {
      type: Number,
      default: 5,
      min: 1,
      max: 5,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'BLOCKED'],
      default: 'ACTIVE',
    },
    notes: String,
  },
  { timestamps: true }
);

supplierSchema.index({ organizationId: 1, name: 1 });

export const Supplier = mongoose.model('Supplier', supplierSchema);
