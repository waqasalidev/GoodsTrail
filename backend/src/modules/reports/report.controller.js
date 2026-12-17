import { asyncHandler } from '../../utils/asyncHandler.js';
import { sendSuccess } from '../../utils/apiResponse.js';
import { AppError } from '../../utils/AppError.js';
import * as reportService from './report.service.js';

export const getReport = (type) =>
  asyncHandler(async (req, res) => {
    const result = await reportService.runReportByType(type, req.organizationId, req.query, false);
    return sendSuccess(res, { data: result.items, meta: { ...result.meta, summary: result.summary } });
  });

export const exportReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const format = String(req.query.format || 'csv').toLowerCase();

  if (!reportService.VALID_REPORT_TYPES.includes(type)) {
    throw new AppError(`Invalid report type: ${type}`, 400, 'INVALID_REPORT_TYPE');
  }
  if (!['csv', 'pdf'].includes(format)) {
    throw new AppError('Export format must be csv or pdf', 400, 'INVALID_EXPORT_FORMAT');
  }

  const result = await reportService.runReportByType(type, req.organizationId, req.query, true);
  const filename = `traceflow-${type}-report-${new Date().toISOString().slice(0, 10)}.${format}`;

  if (format === 'csv') {
    const buf = reportService.buildCsvBuffer(result.items);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(buf);
  }

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return reportService.streamPdfReport(res, {
    title: type,
    summary: result.summary,
    items: result.items,
  });
});
