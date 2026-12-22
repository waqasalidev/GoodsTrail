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
    barcode: {
      type: String,
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
      default: '',
      index: true,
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
    reorderLevel: {
      type: Number,
      default: 10,
      min: 0,
    },
    minStockLevel: {
      type: Number,
      default: 10,
      min: 0,
    },
    maxStockLevel: {
      type: Number,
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
    imageFileId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FileRecord',
      default: null,
    },
    model3dUrl: {
      type: String,
      trim: true,
      default: '',
    },
    model3dProvider: {
      type: String,
      trim: true,
      default: '',
    },
    model3dStatus: {
      type: String,
      enum: ['NONE', 'PROCESSING', 'READY', 'FAILED'],
      default: 'NONE',
    },
    trackBatches: {
      type: Boolean,
      default: true,
    },
    isPublished: {
      type: Boolean,
      default: false,
      index: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
      index: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

productSchema.index({ organizationId: 1, sku: 1 }, { unique: true });
productSchema.index(
  { organizationId: 1, barcode: 1 },
  {
    unique: true,
    partialFilterExpression: { barcode: { $type: 'string', $gt: '' } },
  }
);
productSchema.index({ organizationId: 1, isArchived: 1, createdAt: -1 });
productSchema.index({ organizationId: 1, isPublished: 1, status: 1, isArchived: 1 });
productSchema.index({ organizationId: 1, name: 'text', sku: 'text', category: 'text', brand: 'text' });

export const Product = mongoose.model('Product', productSchema);
