const { prisma } = require("../config/prisma");
const {
  serializeInquiry,
  serializeOrder,
  serializeUser,
  toNumber,
} = require("../utils/serializers");

const REVENUE_STATUSES = ["Confirmed", "Packed", "Shipped", "Delivered"];

const getDashboardStats = async (req, res, next) => {
  try {
    const [
      totalProducts,
      totalCategories,
      totalOrders,
      pendingOrders,
      totalCustomers,
      revenueOrders,
      recentOrdersRaw,
      recentInquiriesRaw,
      lowStockRaw,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.category.count(),
      prisma.order.count(),
      prisma.order.count({ where: { status: "Pending" } }),
      prisma.user.count({ where: { role: "user" } }),
      prisma.order.findMany({
        where: { status: { in: REVENUE_STATUSES } },
        select: {
          totalAmount: true,
          createdAt: true,
          items: {
            select: {
              productId: true,
              name: true,
              quantity: true,
              price: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.order.findMany({
        include: {
          user: { select: { id: true, name: true, email: true } },
          items: true,
          payment: {
            select: {
              id: true,
              razorpayOrderId: true,
              razorpayPaymentId: true,
              status: true,
              amount: true,
              currency: true,
              refundId: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.inquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.product.findMany({
        where: { stock: { lte: 5 } },
        select: {
          id: true,
          name: true,
          sku: true,
          stock: true,
          image: true,
          price: true,
        },
        orderBy: { stock: "asc" },
        take: 5,
      }),
    ]);

    let totalRevenue = 0;
    const productSalesMap = new Map();
    const dailyRevenueMap = new Map();

    for (const order of revenueOrders) {
      const amount = toNumber(order.totalAmount);
      totalRevenue += amount;

      const dayKey = new Date(order.createdAt).toISOString().slice(0, 10);
      const dayEntry = dailyRevenueMap.get(dayKey) || {
        _id: dayKey,
        id: dayKey,
        revenue: 0,
        ordersCount: 0,
      };
      dayEntry.revenue += amount;
      dayEntry.ordersCount += 1;
      dailyRevenueMap.set(dayKey, dayEntry);

      for (const item of order.items || []) {
        const key = item.productId || item.name;
        const entry = productSalesMap.get(key) || {
          _id: key,
          id: key,
          name: item.name,
          totalQty: 0,
          totalSales: 0,
        };
        const qty = toNumber(item.quantity);
        const price = toNumber(item.price);
        entry.totalQty += qty;
        entry.totalSales += price * qty;
        productSalesMap.set(key, entry);
      }
    }

    const bestSellingProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.totalQty - a.totalQty)
      .slice(0, 5);

    const revenueChartData = Array.from(dailyRevenueMap.values())
      .sort((a, b) => a._id.localeCompare(b._id))
      .slice(-7);

    const lowStockProducts = lowStockRaw.map((p) => ({
      _id: p.id,
      id: p.id,
      name: p.name,
      sku: p.sku,
      stock: p.stock,
      image: p.image,
      price: toNumber(p.price),
    }));

    return res.json({
      totalProducts,
      totalCategories,
      totalOrders,
      pendingOrders,
      totalCustomers,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      recentOrders: recentOrdersRaw.map(serializeOrder),
      recentInquiries: recentInquiriesRaw.map(serializeInquiry),
      bestSellingProducts,
      lowStockProducts,
      revenueChartData,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get customer accounts and order summaries (Admin only)
// @route   GET /api/dashboard/customers
// @access  Private/Admin
const getCustomers = async (req, res, next) => {
  try {
    const customers = await prisma.user.findMany({
      where: { role: "user" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        updatedAt: true,
        orders: {
          select: {
            id: true,
            totalAmount: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.json(
      customers.map((customer) => {
        const totalSpent = customer.orders
          .filter((o) => REVENUE_STATUSES.includes(o.status))
          .reduce((sum, o) => sum + toNumber(o.totalAmount), 0);

        return {
          ...serializeUser(customer),
          orderCount: customer.orders.length,
          totalSpent: Number(totalSpent.toFixed(2)),
          lastOrderDate: customer.orders[0]?.createdAt || null,
          orders: customer.orders.map((o) => ({
            _id: o.id,
            id: o.id,
            totalAmount: toNumber(o.totalAmount),
            status: o.status,
            createdAt: o.createdAt,
          })),
        };
      })
    );
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDashboardStats,
  getCustomers,
};
