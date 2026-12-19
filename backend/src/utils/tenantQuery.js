import { AppError } from './AppError.js';

export const findTenantDoc = async (Model, organizationId, idOrFilter, errorCode = 'NOT_FOUND') => {
  if (!organizationId) {
    throw new AppError('Tenant organization context required', 403, 'TENANT_CONTEXT_MISSING');
  }
  const filter =
    typeof idOrFilter === 'object' && idOrFilter !== null && !idOrFilter._bsontype
      ? { ...idOrFilter, organizationId }
      : { _id: idOrFilter, organizationId };

  const doc = await Model.findOne(filter);
  if (!doc) {
    throw new AppError(`${Model.modelName} not found in organization`, 404, errorCode);
  }
  return doc;
};

export const updateTenantDoc = async (
  Model,
  organizationId,
  idOrFilter,
  update,
  errorCode = 'NOT_FOUND'
) => {
  if (!organizationId) {
    throw new AppError('Tenant organization context required', 403, 'TENANT_CONTEXT_MISSING');
  }
  const filter =
    typeof idOrFilter === 'object' && idOrFilter !== null && !idOrFilter._bsontype
      ? { ...idOrFilter, organizationId }
      : { _id: idOrFilter, organizationId };

  const doc = await Model.findOneAndUpdate(filter, update, { returnDocument: 'after', runValidators: true });
  if (!doc) {
    throw new AppError(`${Model.modelName} not found in organization`, 404, errorCode);
  }
  return doc;
};

export const deleteTenantDoc = async (Model, organizationId, idOrFilter, errorCode = 'NOT_FOUND') => {
  if (!organizationId) {
    throw new AppError('Tenant organization context required', 403, 'TENANT_CONTEXT_MISSING');
  }
  const filter =
    typeof idOrFilter === 'object' && idOrFilter !== null && !idOrFilter._bsontype
      ? { ...idOrFilter, organizationId }
      : { _id: idOrFilter, organizationId };

  const doc = await Model.findOneAndDelete(filter);
  if (!doc) {
    throw new AppError(`${Model.modelName} not found in organization`, 404, errorCode);
  }
  return doc;
};
