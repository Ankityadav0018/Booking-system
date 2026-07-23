const errorHandler = (err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  console.error('Error:', {
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    path: req.path,
    method: req.method,
  });

  res.status(statusCode).render('error', {
    title: 'Error',
    error: {
      status: statusCode,
      message: process.env.NODE_ENV === 'production' ? 'Something went wrong!' : message,
    },
  });
};

module.exports = errorHandler;

