import mongoose from 'mongoose';

const fileRecordSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    entityType: {
      type: String,
      enum: [
        'product',
        'organization',
        'supplier',
        'purchase_order',
        'sales_order',
        'batch',
        'recall',
        'general',
      ],
      default: 'general',
      index: true,
    },
    entityId: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    originalName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    storedFilename: {
      type: String,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    sizeBytes: {
      type: Number,
      required: true,
    },
    provider: {
      type: String,
      enum: ['local', 'cloudinary'],
      required: true,
    },
    storageKey: {
      type: String,
      required: true,
    },
    isPrivate: {
      type: Boolean,
      default: true,
    },
    publicUrl: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

fileRecordSchema.index({ organizationId: 1, entityType: 1, entityId: 1, createdAt: -1 });

export const FileRecord = mongoose.model('FileRecord', fileRecordSchema);
