import { AppError } from '../utils/AppError.js';

/**
 * Enforces that tenant context (req.organizationId) was derived server-side
 * by authentication middleware and never trusted from arbitrary client payloads.
 */
export const requireTenantContext = (req, _res, next) => {
  if (!req.organizationId) {
    return next(new AppError('Tenant organization context missing', 403, 'TENANT_CONTEXT_MISSING'));
  }
  return next();
};
