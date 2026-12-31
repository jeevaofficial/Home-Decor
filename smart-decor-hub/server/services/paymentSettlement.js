const { prisma } = require("../config/prisma");
const {
  notifyPaymentCaptured,
  notifyPaymentFailed,
} = require("./notificationService");

const paymentError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const settleCapturedPayment = async ({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  userId,
}) => {
  return prisma.$transaction(
    async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { razorpayOrderId },
      });

      if (!payment || (userId && String(payment.userId) !== String(userId))) {
        throw paymentError(404, "Transaction record not found");
      }

      if (payment.status === "Captured") {
        if (payment.razorpayPaymentId !== razorpayPaymentId) {
          throw paymentError(
            409,
            "Payment was already verified with a different payment ID"
          );
        }

        const order = await tx.order.findUnique({
          where: { paymentId: payment.id },
          include: { items: true },
        });
        if (!order) {
          throw paymentError(409, "Order associated with payment was not found");
        }

        return { payment, order, newlyCaptured: false };
      }

      if (payment.status !== "Pending") {
        throw paymentError(409, "Payment is not pending verification");
      }

      const existingOrder = await tx.order.findUnique({
        where: { paymentId: payment.id },
        include: { items: true },
      });

      if (!existingOrder) {
        throw paymentError(409, "Order associated with payment was not found");
      }

      // Atomically decrement stock using conditional UPDATE (stock >= qty)
      // Prevents overselling and negative stock when two customers buy the last item simultaneously
      if (tx.product?.updateMany) {
        for (const item of existingOrder.items || []) {
          if (!item.productId || !item.quantity) continue;
          const updatedStock = await tx.product.updateMany({
            where: {
              id: item.productId,
              stock: { gte: item.quantity },
            },
            data: {
              stock: { decrement: item.quantity },
            },
          });

          if (updatedStock.count !== 1) {
            throw paymentError(
              409,
              `Insufficient stock available for "${item.name}". Please contact support for a refund or alternative.`
            );
          }
        }
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "Captured",
          razorpayPaymentId,
          ...(razorpaySignature ? { razorpaySignature } : {}),
        },
      });

      const order = await tx.order.update({
        where: { id: existingOrder.id },
        data: { status: "Confirmed" },
        include: { items: true },
      });

      const cart = await tx.cart.findUnique({
        where: { userId: payment.userId },
        select: { id: true },
      });

      if (cart) {
        await tx.cartItem.deleteMany({
          where: { cartId: cart.id },
        });
      }

      // Idempotent admin notification (dedupeKey: payment_captured_${payment.id})
      await notifyPaymentCaptured(tx, { order, payment: updatedPayment });

      return { payment: updatedPayment, order, newlyCaptured: true };
    },
    { maxWait: 5000, timeout: 10000 }
  );
};

const markPaymentFailed = async ({ razorpayOrderId, razorpayPaymentId }) => {
  return prisma.$transaction(
    async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { razorpayOrderId },
      });

      if (!payment || payment.status !== "Pending") {
        return;
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: "Failed",
          ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
        },
      });

      const pendingOrder = await tx.order.findFirst({
        where: { paymentId: payment.id, status: "Pending" },
        select: { id: true },
      });

      if (!pendingOrder) {
        throw paymentError(
          409,
          "Pending order associated with payment was not found"
        );
      }

      const order = await tx.order.update({
        where: { id: pendingOrder.id },
        data: { status: "Cancelled" },
      });

      await notifyPaymentFailed(tx, { order, payment: updatedPayment });
    },
    { maxWait: 5000, timeout: 10000 }
  );
};

module.exports = {
  settleCapturedPayment,
  markPaymentFailed,
};
