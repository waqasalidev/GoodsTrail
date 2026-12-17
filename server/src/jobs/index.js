import { Batch } from '../modules/batches/batch.model.js';
import { createNotification } from '../modules/notifications/notification.service.js';

export const runExpiryCheckJob = async () => {
  const now = new Date();
  const expiredBatches = await Batch.find({
    status: 'ACTIVE',
    expiryDate: { $lt: now },
    availableQuantity: { $gt: 0 },
  }).populate('productId', 'name sku');

  for (const batch of expiredBatches) {
    batch.status = 'EXPIRED';
    await batch.save();

    await createNotification({
      organizationId: batch.organizationId,
      type: 'EXPIRY_ALERT',
      severity: 'CRITICAL',
      title: `Batch Expired: ${batch.batchNumber}`,
      message: `Batch ${batch.batchNumber} (${batch.productId?.name || 'Product'}) has expired and been marked EXPIRED.`,
      entityType: 'Batch',
      entityId: batch._id,
    });
  }
};

export const startScheduledJobs = () => {
  // Run every 30 minutes
  const interval = setInterval(() => {
    runExpiryCheckJob().catch((err) => console.error('[Expiry Job Error]', err));
  }, 30 * 60 * 1000);
  interval.unref();
  return interval;
};
