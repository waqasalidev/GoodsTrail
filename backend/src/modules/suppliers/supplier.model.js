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
      maxlength: 140,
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
    website: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      line1: String,
      city: String,
      state: String,
      country: String,
      postalCode: String,
    },
    taxId: {
      type: String,
      trim: true,
      default: '',
    },
    paymentTerms: {
      type: String,
      trim: true,
      default: 'Net 30',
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
      enum: ['ACTIVE', 'INACTIVE', 'BLOCKED', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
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

supplierSchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const Supplier = mongoose.model('Supplier', supplierSchema);
