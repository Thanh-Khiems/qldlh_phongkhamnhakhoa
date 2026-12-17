const mongoose = require("mongoose");
const Notification = require("../models/Notification.js");

// Hàm lấy danh sách thông báo của người dùng đang đăng nhập
const getMyNotifications = async (req, res) => {
  try {
    // 1. Lấy thông báo thuộc tài khoản hiện tại
    const notifications = await Notification.find({
      userId: req.userId,
    }).sort({ createdAt: -1 });

    // 2. Đếm số thông báo chưa đọc
    const unreadCount = notifications.filter(
      (item) => item.isRead === false,
    ).length;

    // 3. Trả danh sách thông báo
    return res.status(200).json({
      success: true,
      total: notifications.length,
      unreadCount: unreadCount,
      notifications: notifications,
    });
  } catch (error) {
    console.log("Get notifications error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm đánh dấu thông báo đã đọc
const markNotificationAsRead = async (req, res) => {
  try {
    // 1. Lấy mã thông báo từ URL
    const { notificationId } = req.params;

    // 2. Kiểm tra mã thông báo hợp lệ
    if (!mongoose.Types.ObjectId.isValid(notificationId)) {
      return res.status(400).json({
        success: false,
        message: "Mã thông báo không hợp lệ",
      });
    }

    // 3. Tìm và cập nhật thông báo thuộc tài khoản đang đăng nhập
    const notification = await Notification.findOneAndUpdate(
      {
        _id: notificationId,
        userId: req.userId,
      },
      {
        $set: {
          isRead: true,
        },
      },
      {
        new: true,
      },
    );

    // 4. Kiểm tra thông báo có tồn tại không
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thông báo",
      });
    }

    // 5. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Đã đánh dấu thông báo là đã đọc",
      notification: notification,
    });
  } catch (error) {
    console.log("Mark notification as read error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất hai hàm để notificationRoutes.js sử dụng
module.exports = {
  getMyNotifications,
  markNotificationAsRead,
};
