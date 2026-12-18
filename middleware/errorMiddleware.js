function notFound(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
}

function errorHandler(error, req, res, next) {
  let statusCode = error.statusCode || 500;
  let message = error.message || 'Internal server error';
  let details;

  if (error.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON request body';
  } else if (error.code === 11000) {
    statusCode = 409;
    const field = Object.keys(error.keyPattern || {})[0] || 'value';
    const labels = {
      roomNumber: 'Room number',
      email: 'Customer email'
    };
    message = `${labels[field] || field} already exists`;
  } else if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(error.errors).map((item) => item.message);
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = error.kind === 'Date'
      ? `Invalid date for ${error.path}`
      : `Invalid value for ${error.path}`;
  } else if (
    error.name === 'MongoServerSelectionError' ||
    error.name === 'MongoNetworkError' ||
    error.name === 'MongoNotConnectedError'
  ) {
    statusCode = 500;
    message = 'Database connection error';
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  const response = { success: false, message };
  if (details) {
    response.details = details;
  }
  res.status(statusCode).json(response);
}

module.exports = { notFound, errorHandler };
