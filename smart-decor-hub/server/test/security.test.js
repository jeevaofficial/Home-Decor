const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const test = require("node:test");
const proxyquire = require("proxyquire").noCallThru();

const response = () => ({
  statusCode: 200,
  body: undefined,
  headers: {},
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
  setHeader(name, value) {
    this.headers[name] = value;
  },
});

const USER_1_ID = "11111111-1111-4111-8111-111111111111";
const USER_2_ID = "22222222-2222-4222-8222-222222222222";
const ADMIN_ID = "33333333-3333-4333-8333-333333333333";
const ORDER_1_ID = "44444444-4444-4444-8444-444444444444";
const PAYMENT_1_ID = "55555555-5555-4555-8555-555555555555";
const CART_1_ID = "66666666-6666-4666-8666-666666666666";

test("admin middleware rejects users without the exact admin role", () => {
  const { admin } = require("../middleware/authMiddleware");

  for (const user of [null, { role: "user" }, { role: "owner" }]) {
    const res = response();
    let nextCalled = false;
    admin({ user }, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
  }
});

test("dashboard routes require both authentication and admin authorization", () => {
  const router = require("../routes/dashboardRoutes");
  const rootRoute = router.stack.find(
    (layer) => layer.route && layer.route.path === "/"
  );
  const customersRoute = router.stack.find(
    (layer) => layer.route && layer.route.path === "/customers"
  );

  assert.deepEqual(
    rootRoute.route.stack.map((layer) => layer.handle.name),
    ["protect", "admin", "getDashboardStats"]
  );
  assert.deepEqual(
    customersRoute.route.stack.map((layer) => layer.handle.name),
    ["protect", "admin", "getCustomers"]
  );
});

test("serializers preserve _id, id, numeric money, and category name string", () => {
  const {
    serializeProduct,
    serializeOrder,
    serializeCart,
    isValidUuid,
  } = require("../utils/serializers");

  assert.equal(isValidUuid(ORDER_1_ID), true);
  assert.equal(isValidUuid("not-a-uuid"), false);

  const product = serializeProduct({
    id: ORDER_1_ID,
    name: "Zebra Blind",
    categoryId: USER_1_ID,
    category: { id: USER_1_ID, name: "Blinds", slug: "blinds" },
    price: { toNumber: () => 1899.5 },
    discount: { toNumber: () => 10 },
    description: "Dual layer blind",
    image: "",
    images: [],
    brand: "BEST HOME DECORS",
    features: [],
    specifications: { Material: "Polyester" },
    sku: "BHD-BLD-1",
    stock: 10,
    isFeatured: true,
    status: "Active",
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  assert.equal(product._id, ORDER_1_ID);
  assert.equal(product.id, ORDER_1_ID);
  assert.equal(product.category, "Blinds");
  assert.equal(product.categoryId, USER_1_ID);
  assert.equal(product.price, 1899.5);
  assert.equal(typeof product.price, "number");
  assert.equal(product.discount, 10);

  const cart = serializeCart({
    id: CART_1_ID,
    userId: USER_1_ID,
    items: [
      { id: PAYMENT_1_ID, product: null, quantity: 1 },
      {
        id: ORDER_1_ID,
        product: {
          id: ORDER_1_ID,
          name: "Curtain",
          categoryId: USER_1_ID,
          category: { name: "Curtains", slug: "curtains" },
          price: "2499.00",
          discount: "0.00",
          description: "Velvet",
          sku: "SKU-1",
          stock: 5,
          status: "Active",
        },
        quantity: 2,
      },
    ],
  });

  assert.equal(cart._id, CART_1_ID);
  assert.equal(cart.items.length, 1);
  assert.equal(cart.items[0].product._id, ORDER_1_ID);
  assert.equal(cart.items[0].product.price, 2499);

  const order = serializeOrder({
    id: ORDER_1_ID,
    userId: USER_1_ID,
    user: { id: USER_1_ID, name: "Customer", email: "c@example.test" },
    paymentId: PAYMENT_1_ID,
    payment: {
      id: PAYMENT_1_ID,
      razorpayOrderId: "order_abc",
      razorpayPaymentId: "pay_xyz",
      status: "Captured",
      amount: "2949.00",
      currency: "INR",
    },
    items: [
      {
        id: PAYMENT_1_ID,
        productId: ORDER_1_ID,
        name: "Curtain",
        quantity: 1,
        price: "2499.00",
      },
    ],
    totalAmount: "2949.00",
    shippingAddress: { name: "Customer" },
    status: "Confirmed",
    carrier: "",
    trackingNumber: "",
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  assert.equal(order._id, ORDER_1_ID);
  assert.equal(order.user._id, USER_1_ID);
  assert.equal(order.payment.razorpayOrderId, "order_abc");
  assert.equal(order.totalAmount, 2949);
  assert.equal(order.items[0].price, 2499);
});

const loadOrderController = (order) => {
  class FakePDFDocument {
    pipe() {
      return this;
    }
    fillColor() {
      return this;
    }
    fontSize() {
      return this;
    }
    text() {
      return this;
    }
    moveTo() {
      return this;
    }
    lineTo() {
      return this;
    }
    stroke() {
      return this;
    }
    end() {
      this.ended = true;
    }
  }

  const prisma = {
    order: {
      findUnique: async () => order,
      update: async ({ data }) => ({ ...order, ...data }),
    },
  };

  return proxyquire("../controllers/orderController", {
    "../config/prisma": { prisma },
    pdfkit: FakePDFDocument,
    "../services/mailService": {
      sendOrderStatusUpdate: async () => {},
    },
  });
};

const makeInvoiceOrder = (ownerId) => ({
  id: ORDER_1_ID,
  userId: ownerId,
  user: { id: ownerId, name: "Customer", email: "customer@example.test" },
  payment: { status: "Captured" },
  items: [
    {
      id: PAYMENT_1_ID,
      productId: ORDER_1_ID,
      name: "Velvet Curtain",
      quantity: 1,
      price: { toNumber: () => 2499 },
    },
  ],
  totalAmount: { toNumber: () => 2948.82 },
  shippingAddress: {
    name: "Customer",
    phone: "7810077097",
    address: "Street",
    city: "Hosur",
    state: "Tamil Nadu",
    pincode: "635109",
  },
  createdAt: new Date("2026-01-01T00:00:00Z"),
  status: "Confirmed",
});

test("customer cannot download another customer's invoice", async () => {
  const controller = loadOrderController(makeInvoiceOrder(USER_2_ID));
  const res = response();
  let nextCalled = false;

  await controller.downloadInvoice(
    { params: { orderId: ORDER_1_ID }, user: { id: USER_1_ID, _id: USER_1_ID, role: "user" } },
    res,
    () => {
      nextCalled = true;
    }
  );

  assert.equal(res.statusCode, 403);
  assert.equal(nextCalled, false);
  assert.equal(res.headers["Content-Type"], undefined);
});

test("customer can download their own invoice with Decimal amounts", async () => {
  const controller = loadOrderController(makeInvoiceOrder(USER_1_ID));
  const res = response();

  await controller.downloadInvoice(
    { params: { orderId: ORDER_1_ID }, user: { id: USER_1_ID, _id: USER_1_ID, role: "user" } },
    res,
    (error) => {
      throw error;
    }
  );

  assert.equal(res.headers["Content-Type"], "application/pdf");
  assert.equal(res.statusCode, 200);
});

test("admin can download another customer's invoice", async () => {
  const controller = loadOrderController(makeInvoiceOrder(USER_2_ID));
  const res = response();

  await controller.downloadInvoice(
    { params: { orderId: ORDER_1_ID }, user: { id: ADMIN_ID, _id: ADMIN_ID, role: "admin" } },
    res,
    (error) => {
      throw error;
    }
  );

  assert.equal(res.headers["Content-Type"], "application/pdf");
});

test("customer cannot view or cancel another customer's order", async () => {
  const controller = loadOrderController(makeInvoiceOrder(USER_2_ID));

  const getRes = response();
  await controller.getOrderById(
    { params: { orderId: ORDER_1_ID }, user: { id: USER_1_ID, role: "user" } },
    getRes,
    (error) => {
      throw error;
    }
  );
  assert.equal(getRes.statusCode, 403);

  const cancelRes = response();
  await controller.cancelOrder(
    { params: { orderId: ORDER_1_ID }, user: { id: USER_1_ID, role: "user" } },
    cancelRes,
    (error) => {
      throw error;
    }
  );
  assert.equal(cancelRes.statusCode, 403);
});

const createSettlementHarness = ({
  status = "Pending",
  paymentId = null,
  owner = USER_1_ID,
} = {}) => {
  const payment = {
    id: PAYMENT_1_ID,
    userId: owner,
    status,
    razorpayOrderId: "rp-order-1",
    razorpayPaymentId: paymentId,
  };
  const order = {
    id: ORDER_1_ID,
    paymentId: PAYMENT_1_ID,
    status: "Pending",
    items: [],
  };
  const calls = { paymentUpdate: 0, orderUpdate: 0, cartDeleteMany: 0, notify: [] };

  const tx = {
    payment: {
      findUnique: async () => payment,
      update: async ({ data }) => {
        calls.paymentUpdate += 1;
        Object.assign(payment, data);
        return payment;
      },
    },
    order: {
      findUnique: async () => order,
      findFirst: async () => (order.status === "Pending" ? order : null),
      update: async ({ data }) => {
        calls.orderUpdate += 1;
        Object.assign(order, data);
        return order;
      },
    },
    cart: {
      findUnique: async () => ({ id: CART_1_ID }),
    },
    cartItem: {
      deleteMany: async () => {
        calls.cartDeleteMany += 1;
        return { count: 2 };
      },
    },
    notification: {
      upsert: async ({ where, create }) => {
        calls.notify.push({ dedupeKey: where.dedupeKey, type: create.type });
        return { id: "notif-1", ...create };
      },
    },
  };

  const prisma = {
    $transaction: async (callback) => callback(tx),
  };

  const notificationService = proxyquire("../services/notificationService", {
    "../config/prisma": { prisma },
  });

  const settlement = proxyquire("../services/paymentSettlement", {
    "../config/prisma": { prisma },
    "./notificationService": notificationService,
  });

  return { settlement, payment, order, calls };
};

test("payment capture checks owner and commits related state once", async () => {
  const harness = createSettlementHarness();
  const result = await harness.settlement.settleCapturedPayment({
    razorpayOrderId: "rp-order-1",
    razorpayPaymentId: "rp-payment-1",
    razorpaySignature: "signature",
    userId: USER_1_ID,
  });

  assert.equal(result.newlyCaptured, true);
  assert.equal(harness.payment.status, "Captured");
  assert.equal(harness.payment.razorpayPaymentId, "rp-payment-1");
  assert.equal(harness.order.status, "Confirmed");
  assert.equal(harness.calls.paymentUpdate, 1);
  assert.equal(harness.calls.orderUpdate, 1);
  assert.equal(harness.calls.cartDeleteMany, 1);
  assert.equal(harness.calls.notify.length, 1);
  assert.equal(harness.calls.notify[0].dedupeKey, `payment_captured_${PAYMENT_1_ID}`);
});

test("payment capture rejects another user's payment without changing it", async () => {
  const harness = createSettlementHarness({ owner: USER_2_ID });

  await assert.rejects(
    harness.settlement.settleCapturedPayment({
      razorpayOrderId: "rp-order-1",
      razorpayPaymentId: "rp-payment-1",
      userId: USER_1_ID,
    }),
    { statusCode: 404 }
  );

  assert.equal(harness.calls.paymentUpdate, 0);
  assert.equal(harness.calls.cartDeleteMany, 0);
});

test("repeated payment capture succeeds idempotently without repeating side effects", async () => {
  const harness = createSettlementHarness({
    status: "Captured",
    paymentId: "rp-payment-1",
  });
  const result = await harness.settlement.settleCapturedPayment({
    razorpayOrderId: "rp-order-1",
    razorpayPaymentId: "rp-payment-1",
    userId: USER_1_ID,
  });

  assert.equal(result.newlyCaptured, false);
  assert.equal(harness.calls.paymentUpdate, 0);
  assert.equal(harness.calls.cartDeleteMany, 0);
  assert.equal(harness.calls.orderUpdate, 0);
  assert.equal(harness.calls.notify.length, 0);
});

test("failure webhook cannot downgrade a captured payment", async () => {
  const harness = createSettlementHarness({
    status: "Captured",
    paymentId: "rp-payment-1",
  });

  await harness.settlement.markPaymentFailed({
    razorpayOrderId: "rp-order-1",
    razorpayPaymentId: "rp-payment-1",
  });

  assert.equal(harness.payment.status, "Captured");
  assert.equal(harness.calls.paymentUpdate, 0);
  assert.equal(harness.calls.orderUpdate, 0);
});

test("failure webhook atomically fails a pending payment and cancels its pending order", async () => {
  const harness = createSettlementHarness();

  await harness.settlement.markPaymentFailed({
    razorpayOrderId: "rp-order-1",
    razorpayPaymentId: "rp-payment-1",
  });

  assert.equal(harness.payment.status, "Failed");
  assert.equal(harness.payment.razorpayPaymentId, "rp-payment-1");
  assert.equal(harness.order.status, "Cancelled");
  assert.equal(harness.calls.orderUpdate, 1);
  assert.equal(harness.calls.notify.length, 1);
  assert.equal(harness.calls.notify[0].dedupeKey, `payment_failed_${PAYMENT_1_ID}`);
});

test("payment verifySignature rejects invalid HMAC signatures", async () => {
  process.env.RAZORPAY_KEY_SECRET = "test_secret_123";
  let settleCalled = false;

  const controller = proxyquire("../controllers/paymentController", {
    "../config/prisma": { prisma: {} },
    "../services/mailService": { sendOrderConfirmation: async () => {} },
    "../services/paymentSettlement": {
      settleCapturedPayment: async () => {
        settleCalled = true;
      },
      markPaymentFailed: async () => {},
    },
  });

  const res = response();
  await controller.verifySignature(
    {
      body: {
        razorpay_order_id: "order_1",
        razorpay_payment_id: "pay_1",
        razorpay_signature: "0".repeat(64),
      },
      user: { id: USER_1_ID, email: "u@example.test" },
    },
    res,
    (error) => {
      throw error;
    }
  );

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.success, false);
  assert.equal(settleCalled, false);
});

test("payment webhook fails closed when signature is missing or invalid", async () => {
  process.env.RAZORPAY_WEBHOOK_SECRET = "webhook_secret_123";
  let lookupCalled = false;

  const controller = proxyquire("../controllers/paymentController", {
    "../config/prisma": {
      prisma: {
        payment: {
          findUnique: async () => {
            lookupCalled = true;
            return null;
          },
        },
      },
    },
    "../services/mailService": { sendOrderConfirmation: async () => {} },
    "../services/paymentSettlement": {
      settleCapturedPayment: async () => {},
      markPaymentFailed: async () => {},
    },
  });

  const missingRes = response();
  await controller.handleWebhook(
    {
      headers: {},
      body: { event: "payment.captured", payload: { payment: { entity: { order_id: "order_1" } } } },
      rawBody: '{"event":"payment.captured"}',
    },
    missingRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(missingRes.statusCode, 400);
  assert.equal(lookupCalled, false);

  const rawBody = JSON.stringify({
    event: "payment.captured",
    payload: { payment: { entity: { order_id: "order_1", id: "pay_1" } } },
  });
  const validSig = crypto
    .createHmac("sha256", "webhook_secret_123")
    .update(rawBody)
    .digest("hex");

  const validRes = response();
  await controller.handleWebhook(
    {
      headers: { "x-razorpay-signature": validSig },
      body: JSON.parse(rawBody),
      rawBody,
    },
    validRes,
    (err) => {
      throw err;
    }
  );
  assert.equal(validRes.statusCode, 200);
  assert.equal(lookupCalled, true);
});

test("notification routes require authentication and exact admin role", () => {
  const router = require("../routes/notificationRoutes");
  const middlewareNames = router.stack
    .filter((layer) => !layer.route)
    .map((layer) => layer.handle.name);
  assert.deepEqual(middlewareNames, ["protect", "admin"]);
});

test("escapeHtml neutralizes XSS payloads in email templates", () => {
  const { escapeHtml } = require("../services/mailService");
  assert.equal(
    escapeHtml(`<script>alert("xss")</script>`),
    "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
  );
});

test("atomic stock decrement prevents overselling last item under concurrency", async () => {
  let stock = 1;
  const tx = {
    payment: {
      findUnique: async () => ({
        id: PAYMENT_1_ID,
        userId: USER_1_ID,
        status: "Pending",
        razorpayOrderId: "rp-last-item",
        razorpayPaymentId: null,
        amount: 1000,
      }),
      update: async ({ data }) => ({ id: PAYMENT_1_ID, ...data, amount: 1000 }),
    },
    order: {
      findUnique: async () => ({
        id: ORDER_1_ID,
        paymentId: PAYMENT_1_ID,
        status: "Pending",
        shippingAddress: { name: "Buyer" },
        items: [{ productId: "prod-last", name: "Last Blind", quantity: 1 }],
      }),
      update: async ({ data }) => ({ id: ORDER_1_ID, ...data, shippingAddress: { name: "Buyer" }, items: [] }),
    },
    product: {
      updateMany: async ({ where, data }) => {
        if (stock >= where.stock.gte) {
          stock -= data.stock.decrement;
          return { count: 1 };
        }
        return { count: 0 };
      },
    },
    cart: { findUnique: async () => null },
    notification: { upsert: async () => ({}) },
  };

  const prisma = { $transaction: async (cb) => cb(tx) };
  const settlement = proxyquire("../services/paymentSettlement", {
    "../config/prisma": { prisma },
    "./notificationService": proxyquire("../services/notificationService", {
      "../config/prisma": { prisma },
    }),
  });

  const [first, second] = await Promise.allSettled([
    settlement.settleCapturedPayment({ razorpayOrderId: "rp-last-item", razorpayPaymentId: "p1", userId: USER_1_ID }),
    settlement.settleCapturedPayment({ razorpayOrderId: "rp-last-item", razorpayPaymentId: "p2", userId: USER_1_ID }),
  ]);

  assert.equal(stock, 0);
  assert.equal(first.status, "fulfilled");
  assert.equal(second.status, "rejected");
  assert.equal(second.reason.statusCode, 409);
});

test("TTL cache returns hits and invalidates by prefix", () => {
  const { TTLCache } = require("../utils/simpleCache");
  const cache = new TTLCache(5000);
  cache.set("categories:all", [{ name: "Blinds" }]);
  assert.deepEqual(cache.get("categories:all"), [{ name: "Blinds" }]);
  cache.clearByPrefix("categories:");
  assert.equal(cache.get("categories:all"), null);
});

test("offer service enforces expiry, eligibility, min order, and max discount cap", () => {
  const {
    computeEffectiveStatus,
    calculateOfferDiscount,
  } = require("../services/offerService");

  const now = new Date("2026-12-31T10:00:00Z");
  const expiredOffer = {
    id: "off-exp",
    status: "Active",
    discountType: "PERCENTAGE",
    discountValue: 20,
    startDate: new Date("2026-12-01T00:00:00Z"),
    endDate: new Date("2026-12-25T00:00:00Z"),
    categories: [],
    products: [],
  };

  assert.equal(computeEffectiveStatus(expiredOffer, now), "Expired");
  const expCheck = calculateOfferDiscount({
    offer: expiredOffer,
    items: [{ productId: "p1", categoryId: "c1", unitPrice: 5000, quantity: 1 }],
    now,
  });
  assert.equal(expCheck.eligible, false);
  assert.equal(expCheck.discount, 0);

  const activeBlindOffer = {
    id: "off-ok",
    status: "Active",
    discountType: "PERCENTAGE",
    discountValue: 20,
    minOrderAmount: 2000,
    maxDiscountAmount: 500,
    startDate: new Date("2026-12-20T00:00:00Z"),
    endDate: new Date("2027-01-15T00:00:00Z"),
    categories: [{ id: "cat-blinds" }],
    products: [],
  };

  // Ineligible category gets 0 discount
  const wrongCat = calculateOfferDiscount({
    offer: activeBlindOffer,
    items: [{ productId: "p2", categoryId: "cat-curtains", unitPrice: 5000, quantity: 1 }],
    now,
  });
  assert.equal(wrongCat.eligible, false);
  assert.equal(wrongCat.discount, 0);

  // Eligible category capped at maxDiscountAmount = 500 (20% of 4000 = 800 -> capped 500)
  const rightCat = calculateOfferDiscount({
    offer: activeBlindOffer,
    items: [{ productId: "p1", categoryId: "cat-blinds", unitPrice: 4000, quantity: 1 }],
    now,
  });
  assert.equal(rightCat.eligible, true);
  assert.equal(rightCat.discount, 500);
});

test("offer admin routes require authentication and exact admin role", () => {
  const router = require("../routes/offerRoutes");
  const protectAdminLayer = router.stack.filter((l) => !l.route);
  assert.deepEqual(
    protectAdminLayer.map((l) => l.handle.name),
    ["protect", "admin"]
  );
});

test("payment config reports unconfigured safely and never leaks secrets", () => {
  const origId = process.env.RAZORPAY_KEY_ID;
  const origSecret = process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;

  try {
    const controller = proxyquire("../controllers/paymentController", {
      "../config/prisma": { prisma: {} },
      "../services/mailService": { sendOrderConfirmation: async () => {} },
      "../services/paymentSettlement": {
        settleCapturedPayment: async () => {},
        markPaymentFailed: async () => {},
      },
      "../services/notificationService": { notifyNewOrder: async () => {} },
      "../services/offerService": { calculateOfferDiscount: () => ({ eligible: false, discount: 0 }) },
    });

    const res = response();
    controller.getPaymentConfig({}, res);
    assert.equal(res.body.configured, false);
    assert.equal(res.body.keyId, null);
    assert.equal("keySecret" in res.body, false);
  } finally {
    if (origId !== undefined) process.env.RAZORPAY_KEY_ID = origId;
    if (origSecret !== undefined) process.env.RAZORPAY_KEY_SECRET = origSecret;
  }
});

test("createOrder fails cleanly with 503 when Razorpay keys are missing", async () => {
  const origId = process.env.RAZORPAY_KEY_ID;
  const origSecret = process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;

  try {
    const controller = proxyquire("../controllers/paymentController", {
      "../config/prisma": {
        prisma: {
          cart: {
            findUnique: async () => ({
              id: CART_1_ID,
              items: [
                {
                  quantity: 1,
                  product: {
                    id: ORDER_1_ID,
                    name: "Curtain",
                    status: "Active",
                    price: 1000,
                    discount: 0,
                    stock: 5,
                    categoryId: USER_1_ID,
                  },
                },
              ],
            }),
          },
        },
      },
      "../services/mailService": { sendOrderConfirmation: async () => {} },
      "../services/paymentSettlement": {
        settleCapturedPayment: async () => {},
        markPaymentFailed: async () => {},
      },
      "../services/notificationService": { notifyNewOrder: async () => {} },
      "../services/offerService": { calculateOfferDiscount: () => ({ eligible: false, discount: 0 }) },
    });

    let caught = null;
    await controller.createOrder(
      {
        user: { id: USER_1_ID, email: "u@example.test" },
        body: {
          shippingAddress: {
            name: "Buyer",
            phone: "9876543210",
            address: "123 St",
            city: "Hosur",
            pincode: "635109",
          },
        },
      },
      response(),
      (err) => {
        caught = err;
      }
    );

    assert.ok(caught);
    assert.equal(caught.statusCode, 503);
    assert.match(caught.message, /RAZORPAY_KEY_ID/);
  } finally {
    if (origId !== undefined) process.env.RAZORPAY_KEY_ID = origId;
    if (origSecret !== undefined) process.env.RAZORPAY_KEY_SECRET = origSecret;
  }
});

test("errorMiddleware maps Razorpay 401 SDK errors to 502 instead of JWT logout 401", () => {
  const { errorHandler } = require("../middleware/errorMiddleware");
  const res = response();
  errorHandler(
    { statusCode: 401, error: { code: "BAD_REQUEST_ERROR", description: "Authentication failed" } },
    {},
    res,
    () => {}
  );
  assert.equal(res.statusCode, 502);
  assert.match(res.body.message, /Razorpay authentication failed/i);
});
