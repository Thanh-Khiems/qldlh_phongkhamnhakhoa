const express = require("express");
const router = express.Router();

// Import các hàm xử lý thanh toán
const {
  createPayment,
  receivePaymentResult,
} = require("../controllers/paymentController.js");

// Import Middleware kiểm tra đăng nhập
const authMiddleware = require("../middleware/authMiddleware.js");

// API tạo giao dịch thanh toán
router.post(
  "/appointments/:appointmentId/payments",
  authMiddleware,
  createPayment,
);

// API tiếp nhận kết quả thanh toán mô phỏng
router.post(
  "/payments/:paymentId/result",
  authMiddleware,
  receivePaymentResult,
);

module.exports = router;
