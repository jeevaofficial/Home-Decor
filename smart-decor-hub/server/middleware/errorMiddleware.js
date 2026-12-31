const errorHandler = (err, req, res, next) => {
  // Never log raw secrets or authorization headers
  console.error("API Error:", err.code || err.name || "Error", "-", err.message);

  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";
  let errors = undefined;

  // Prisma known request errors
  if (err.code === "P2002") {
    statusCode = 400;
    const target = Array.isArray(err.meta?.target)
      ? err.meta.target.join(", ")
      : err.meta?.target || "field";
    message = `Duplicate value entered for: ${target}. Please use another value.`;
  } else if (err.code === "P2025") {
    statusCode = 404;
    message = "Requested record was not found.";
  } else if (err.code === "P2003") {
    statusCode = 400;
    message = "Referenced record does not exist or is still in use.";
  } else if (err.code === "P2023") {
    statusCode = 400;
    message = "Invalid resource ID format.";
  } else if (err.name === "PrismaClientValidationError") {
    statusCode = 400;
    message = "Invalid request data for database operation.";
  } else if (
    err.name === "PrismaClientInitializationError" ||
    err.code === "P1001" ||
    err.code === "P1002"
  ) {
    statusCode = 503;
    message = "Database service is temporarily unavailable.";
  }

  // Handle JSON Web Token errors
  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token. Please log in again.";
  }

  if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Your login token has expired. Please log in again.";
  }

  // Avoid leaking internal stack traces or database details in production
  if (process.env.NODE_ENV === "production" && statusCode === 500) {
    message = "Internal Server Error";
  }

  res.status(statusCode).json({
    success: false,
    message,
    errors,
    stack: process.env.NODE_ENV === "production" ? null : err.stack,
  });
};

module.exports = { errorHandler };
