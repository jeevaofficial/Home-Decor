const Product = require("../models/Product");
const Order = require("../models/Order");
const User = require("../models/User");
const Category = require("../models/Category");

const getDashboardStats = async (req, res) => {
  try {
    // 1. Core Summary Stats
    const totalProducts = await Product.countDocuments();
    const totalOrders = await Order.countDocuments();
    const totalCustomers = await User.countDocuments({ role: "user" });

    const revenueSum = await Order.aggregate([
      { $match: { status: { $in: ["Confirmed", "Packed", "Shipped", "Delivered"] } } },
      {
        $group: {
          _id: null,
          total: { $sum: "$totalAmount" },
        },
      },
    ]);
    const totalRevenue = revenueSum[0] ? revenueSum[0].total : 0;

    // 2. Latest Orders (last 5)
    const recentOrders = await Order.find()
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .limit(5);

    // 3. Best Selling Products (Aggregation)
    const bestSellingProducts = await Order.aggregate([
      { $match: { status: { $in: ["Confirmed", "Packed", "Shipped", "Delivered"] } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.product",
          name: { $first: "$items.name" },
          totalQty: { $sum: "$items.quantity" },
          totalSales: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
        },
      },
      { $sort: { totalQty: -1 } },
      { $limit: 5 },
    ]);

    // 4. Low Stock warning list (stock <= 5)
    const lowStockProducts = await Product.find(
      { stock: { $lte: 5 } },
      "name sku stock image price"
    ).limit(5);

    // 5. Daily Revenue Chart Data (last 7 days)
    const revenueChartData = await Order.aggregate([
      { $match: { status: { $in: ["Confirmed", "Packed", "Shipped", "Delivered"] } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          revenue: { $sum: "$totalAmount" },
          ordersCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 7 },
    ]);

    res.json({
      totalProducts,
      totalOrders,
      totalCustomers,
      totalRevenue,
      recentOrders,
      bestSellingProducts,
      lowStockProducts,
      revenueChartData,
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

module.exports = {
  getDashboardStats,
};