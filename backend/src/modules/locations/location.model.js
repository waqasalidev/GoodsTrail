import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    warehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
      index: true,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    zone: {
      type: String,
      trim: true,
      default: 'A',
    },
    aisle: String,
    rack: String,
    bin: String,
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

locationSchema.index({ organizationId: 1, warehouseId: 1, code: 1 }, { unique: true });

export const Location = mongoose.model('Location', locationSchema);
