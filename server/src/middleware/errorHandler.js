function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message || 'Internal server error';

  if (err.name === 'MulterError') {
    status = 413;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'File is too large'
        : `Upload failed: ${err.message}`;
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    status = 400;
    message = 'Invalid JSON body';
  }
  if (status >= 500) console.error('[error]', err);

  res.status(status).json({ error: message });
}

function notFoundApi(req, res) {
  res.status(404).json({ error: 'Not found' });
}

module.exports = { errorHandler, notFoundApi };
