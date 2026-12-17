import QRCode from 'qrcode';
import crypto from 'crypto';
import { env } from '../config/env.js';

export const generateQrDataUrl = async (payload) => {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
  return QRCode.toDataURL(text, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 256,
  });
};

export const signQrToken = (entityType, entityId, organizationId) => {
  const data = `${entityType}:${entityId}:${organizationId}`;
  const sig = crypto
    .createHmac('sha256', env.jwtAccessSecret)
    .update(data)
    .digest('hex')
    .slice(0, 16);
  return `${data}:${sig}`;
};
