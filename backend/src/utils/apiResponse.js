export const sendSuccess = (
  res,
  { statusCode = 200, message = 'Request completed successfully', data = null, meta = null } = {}
) => {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
};

export const sendError = (
  res,
  { statusCode = 500, message = 'Something went wrong', code = 'INTERNAL_ERROR', errors = [], details = null } = {}
) => {
  const normalizedErrors =
    Array.isArray(errors) && errors.length > 0
      ? errors
      : details
      ? Array.isArray(details)
        ? details
        : [details]
      : [];

  return res.status(statusCode).json({
    success: false,
    message,
    code,
    errors: normalizedErrors,
  });
};
