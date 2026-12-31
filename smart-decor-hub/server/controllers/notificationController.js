const { prisma } = require("../config/prisma");
const { isValidUuid, serializeNotification } = require("../utils/serializers");

// @desc    Get recent admin notifications & unread count
// @route   GET /api/notifications
// @access  Private/Admin
const getNotifications = async (req, res, next) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        orderBy: { createdAt: "desc" },
        take: limit,
        include: {
          order: {
            select: {
              id: true,
              status: true,
              totalAmount: true,
              payment: {
                select: { status: true },
              },
            },
          },
          quote: {
            select: {
              id: true,
              status: true,
              amount: true,
            },
          },
        },
      }),
      prisma.notification.count({ where: { isRead: false } }),
    ]);

    return res.json({
      notifications: notifications.map(serializeNotification),
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a single notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private/Admin
const markNotificationRead = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidUuid(id)) {
      return res.status(400).json({ message: "Invalid notification ID" });
    }

    const existing = await prisma.notification.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existing) {
      return res.status(404).json({ message: "Notification not found" });
    }

    const updated = await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });

    const unreadCount = await prisma.notification.count({
      where: { isRead: false },
    });

    return res.json({
      notification: serializeNotification(updated),
      unreadCount,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private/Admin
const markAllNotificationsRead = async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { isRead: false },
      data: { isRead: true },
    });

    return res.json({
      message: "All notifications marked as read",
      unreadCount: 0,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  markNotificationRead,
  markAllNotificationsRead,
};
