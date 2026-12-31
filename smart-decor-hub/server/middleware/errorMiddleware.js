const errorHandler = (err, req, res, next) => {
  // Razorpay SDK throws plain objects like { statusCode, error: { code, description } } without err.message
  const isRazorpayError =
    Boolean(err?.error?.description) &&
    typeof err.statusCode === "number" &&
    !err.code;

  // Never log raw secrets or authorization headers
  console.error(
    "API Error:",
    err.code || err.name || (isRazorpayError ? "RazorpayAPIError" : "Error"),
    "-",
    err.message || err?.error?.description || "Unknown error"
  );

  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || "Internal Server Error";
  let errors = undefined;

  if (isRazorpayError) {
    // Translate upstream gateway errors to 502 so client auth interceptors don't treat gateway 401 as JWT logout
    statusCode = err.statusCode === 401 ? 502 : err.statusCode >= 500 ? 502 : err.statusCode;
    message =
      err.statusCode === 401
        ? "Razorpay authentication failed. Verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server environment variables."
        : `Payment gateway error: ${err.error.description}`;
  }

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
