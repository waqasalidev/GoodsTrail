import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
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
      maxlength: 160,
    },
    sku: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      index: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    unitOfMeasure: {
      type: String,
      trim: true,
      default: 'UNIT',
    },
    minStockLevel: {
      type: Number,
      default: 10,
      min: 0,
    },
    unitCost: {
      type: Number,
      default: 0,
      min: 0,
    },
    sellingPrice: {
      type: Number,
      default: 0,
      min: 0,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    trackBatches: {
      type: Boolean,
      default: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  { timestamps: true }
);

productSchema.index({ organizationId: 1, sku: 1 }, { unique: true });
productSchema.index({ organizationId: 1, isArchived: 1, createdAt: -1 });
productSchema.index({ organizationId: 1, name: 'text', sku: 'text', category: 'text' });

export const Product = mongoose.model('Product', productSchema);
