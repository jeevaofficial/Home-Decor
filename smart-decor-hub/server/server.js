const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const path = require("path");

const {
  connectDB,
  checkDatabaseHealth,
  isDatabaseConnected,
  disconnectDB,
} = require("./config/db");
const { errorHandler } = require("./middleware/errorMiddleware");

dotenv.config();

const app = express();
app.disable("x-powered-by");

// Trust first proxy (Render/Vercel) so rate-limit uses accurate client IP
app.set("trust proxy", 1);

// Set hardened security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    hsts: process.env.NODE_ENV === "production",
  })
);

const defaultOrigins = [
  "http://localhost:3000",
  "http://localhost:5173",
  "https://best-home-decors-web-eta.vercel.app",
  "https://home-decor-ksah.onrender.com",
];

const envOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

// Enable restricted CORS
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Body parser (preserves rawBody for Razorpay webhook HMAC verification)
app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      if (req.originalUrl && req.originalUrl.startsWith("/api/payment/webhook")) {
        req.rawBody = buf.toString("utf8");
      }
    },
  })
);

// Structured request-duration logging (never logs bodies, headers, tokens, or secrets)
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - start;
    if (process.env.NODE_ENV !== "test") {
      const log = {
        ts: new Date().toISOString(),
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs,
      };
      if (res.statusCode >= 500 || durationMs >= 2000) {
        console.warn(JSON.stringify(log));
      } else if (process.env.NODE_ENV !== "production") {
        console.log(JSON.stringify(log));
      }
    }
  });
  next();
});

// Serve static uploads safely with nosniff header
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    dotfiles: "deny",
    index: false,
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);

// Health check endpoint (does not expose credentials or internal details)
app.get("/api/health", async (req, res) => {
  const dbOk = await checkDatabaseHealth();
  res.setHeader("Cache-Control", "no-store");
  res.status(dbOk ? 200 : 503).json({
    status: dbOk ? "ok" : "degraded",
    database: dbOk ? "connected" : "disconnected",
    orm: "prisma",
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Global API rate limiter
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: {
    message: "Too many requests from this IP. Please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api", limiter);

// Strict rate limiting for auth (brute-force protection)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: {
    message: "Too many login or registration attempts. Please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/register", authLimiter);

// Rate limiting for checkout / payment creation & retries
const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    message: "Too many payment attempts. Please wait a few minutes and try again.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/payment/order", paymentLimiter);
app.use("/api/payment/retry", paymentLimiter);

// Rate limiting for public inquiry / quote submission forms
const formLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: {
    message: "Too many submissions. Please try again after 15 minutes.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.post("/api/inquiries", formLimiter);
app.post("/api/quotes", formLimiter);

// Rate limiting for file uploads
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: {
    message: "Upload limit reached. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use("/api/upload", uploadLimiter);

// Never cache private/authenticated/payment responses
const noStore = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
};
app.use(
  ["/api/auth", "/api/cart", "/api/orders", "/api/payment", "/api/dashboard", "/api/notifications"],
  noStore
);

// Database availability check middleware
app.use("/api", async (req, res, next) => {
  if (req.path === "/health") return next();
  if (!isDatabaseConnected()) {
    const ok = await checkDatabaseHealth();
    if (!ok) {
      return res.status(503).json({
        message: "Database is temporarily unavailable. Please try again shortly.",
      });
    }
  }
  return next();
});

// Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/products", require("./routes/productRoutes"));
app.use("/api/categories", require("./routes/categoryRoutes"));
app.use("/api/inquiries", require("./routes/inquiryRoutes"));
app.use("/api/quotes", require("./routes/quoteRoutes"));
app.use("/api/dashboard", require("./routes/dashboardRoutes"));
app.use("/api/upload", require("./routes/uploadRoutes"));
app.use("/api/cart", require("./routes/cartRoutes"));
app.use("/api/payment", require("./routes/paymentRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/offers", require("./routes/offerRoutes"));

app.get("/", (req, res) => {
  res.json({
    message: "BEST HOME DECORS API Running",
    database: "PostgreSQL (Prisma)",
  });
});

app.use("/api", (req, res) => {
  res.status(404).json({
    message: `API route not found: ${req.originalUrl}`,
  });
});

// Centralized Error Handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
  } catch (error) {
    console.error(
      "Starting API without initial database connection. /api/health will report degraded status."
    );
  }

  const server = app.listen(PORT, () => {
    console.log(`Server Running on Port ${PORT}`);
  });

  // Sensible request timeouts to avoid hung sockets under load
  server.requestTimeout = 30000;
  server.headersTimeout = 35000;
  server.keepAliveTimeout = 65000;

  const gracefulShutdown = async (signal) => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
};

if (require.main === module) {
  startServer();
}

module.exports = app;
