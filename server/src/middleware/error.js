export function errorHandler(error, req, res, next) {
  const status = error.status || 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ error: status === 413 ? 'The file is too large (10 MB maximum).' : status >= 500 ? 'Server error.' : error.message });
}
