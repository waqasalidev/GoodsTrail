import mongoose from 'mongoose';

/**
 * Executes fn(session) inside a MongoDB transaction when replica sets are supported.
 * Falls back to running fn(null) when connected to a standalone mongod instance.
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
    // Standalone MongoDB or restricted cluster tiers throw code 20 / 263 for multi-doc transactions
    if (
      err?.code === 20 ||
      err?.code === 263 ||
      err?.codeName === 'IllegalOperation' ||
      err?.codeName === 'OperationNotSupportedInTransaction' ||
      err?.message?.includes('Transaction numbers are only allowed on a replica set member') ||
      err?.message?.includes('in multi-document transaction')
    ) {
      return await fn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};
