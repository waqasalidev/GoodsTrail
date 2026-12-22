import mongoose from 'mongoose';

const isTransactionFallbackError = (err) => {
  if (!err) return false;
  if ([20, 112, 251, 263, 303].includes(err.code)) return true;
  const codeName = String(err.codeName || '');
  if (
    [
      'IllegalOperation',
      'OperationNotSupportedInTransaction',
      'NoSuchTransaction',
      'WriteConflict',
    ].includes(codeName)
  ) {
    return true;
  }
  if (
    err.errorLabels?.includes('TransientTransactionError') ||
    err.errorLabels?.includes('UnknownTransactionCommitResult')
  ) {
    return true;
  }
  const msg = String(err.message || '');
  return (
    msg.includes('Transaction numbers are only allowed on a replica set member') ||
    msg.includes('in multi-document transaction') ||
    msg.includes('Given transaction number')
  );
};

/**
 * Executes fn(session) inside a MongoDB transaction when replica sets are supported.
 * Falls back to running fn(null) when connected to a standalone or restricted mongod instance.
 */
export const runWithTransaction = async (fn) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } catch (err) {
    if (isTransactionFallbackError(err)) {
      return await fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};
