import { Router } from 'express';
import { sendError } from '../utils/apiResponse.js';

export const createNotImplementedRouter = (moduleName) => {
  const router = Router();
  router.all('*', (req, res) =>
    sendError(res, {
      statusCode: 501,
      message: `${moduleName} endpoint (${req.method} ${req.originalUrl}) is not implemented yet`,
      code: 'NOT_IMPLEMENTED',
      errors: [],
    })
  );
  return router;
};
