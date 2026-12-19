import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  organizationId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Organization',
    required: true,
  },
  key: {
    type: String,
    required: true,
  },
  seq: {
    type: Number,
    default: 0,
  },
});

counterSchema.index({ organizationId: 1, key: 1 }, { unique: true });

export const Counter = mongoose.model('Counter', counterSchema);

export const getNextOrderNumber = async (organizationId, prefix) => {
  const doc = await Counter.findOneAndUpdate(
    { organizationId, key: prefix },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  );
  return `${prefix}-${String(doc.seq).padStart(5, '0')}`;
};
