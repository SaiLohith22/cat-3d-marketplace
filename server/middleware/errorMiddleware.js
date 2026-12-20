const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

const errorHandler = (err, req, res, next) => {
  // A response already under way (e.g. a download that failed mid-stream)
  // can't be replaced; let Express close the connection.
  if (res.headersSent) return next(err);
  // Errors from Express itself (e.g. a missing static file) carry their own status
  const own = err.status || err.statusCode;
  const statusCode = res.statusCode !== 200 ? res.statusCode : own >= 400 && own < 600 ? own : 500;
  res.status(statusCode);
  res.json({
    message: err.message,
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
};

module.exports = { notFound, errorHandler };