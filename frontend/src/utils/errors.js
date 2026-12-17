export const extractErrorMessage = (err) =>
  err?.response?.data?.message || err?.message || 'An unexpected error occurred';
