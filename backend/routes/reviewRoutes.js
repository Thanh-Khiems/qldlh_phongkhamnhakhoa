const express = require("express");
const router = express.Router();

// Import các hàm xử lý đánh giá
const {
  createReview,
  getMyReviews,
} = require("../controllers/reviewController.js");

// Import Middleware kiểm tra đăng nhập
const authMiddleware = require("../middleware/authMiddleware.js");

// API bệnh nhân xem danh sách đánh giá
router.get("/my-reviews", authMiddleware, getMyReviews);

// API bệnh nhân gửi đánh giá
router.post("/:appointmentId", authMiddleware, createReview);

module.exports = router;
