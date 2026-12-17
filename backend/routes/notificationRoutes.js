const express = require("express");
const router = express.Router();

// Import các hàm xử lý thông báo
const {
  getMyNotifications,
  markNotificationAsRead,
} = require("../controllers/notificationController.js");

// Import Middleware kiểm tra đăng nhập
const authMiddleware = require("../middleware/authMiddleware.js");

// API xem danh sách thông báo
router.get("/", authMiddleware, getMyNotifications);

// API đánh dấu thông báo đã đọc
router.patch("/:notificationId/read", authMiddleware, markNotificationAsRead);

module.exports = router;

// Check
// console.log("authMiddleware:", typeof authMiddleware);
// console.log("getMyNotifications:", typeof getMyNotifications);
// console.log("markNotificationAsRead:", typeof markNotificationAsRead);
