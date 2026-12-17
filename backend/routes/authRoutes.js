const express = require("express");
const router = express.Router();

// Import các hàm xử lý Auth
const {
  register,
  login,
  getMe,
  updatePatientProfile,
} = require("../controllers/authController.js");

// Import Middleware kiểm tra Token
const authMiddleware = require("../middleware/authMiddleware.js");

const {
  requestPasswordResetOTP,
  verifyPasswordResetOTP,
  resetPassword,
} = require("../controllers/passwordResetController.js");

const { changePassword } = require("../controllers/passwordController.js");

// API đăng ký
router.post("/register", register);

// API đăng nhập
router.post("/login", login);

// API lấy thông tin tài khoản
// Phải kiểm tra Token trước khi gọi getMe, còn không hợp lệ sẽ trả về lỗi 401
router.get("/me", authMiddleware, getMe);

// API cập nhật thông tin cá nhân bệnh nhân
router.patch("/me", authMiddleware, updatePatientProfile);

// API yêu cầu gửi OTP khôi phục mật khẩu
router.post("/forgot-password/send-otp", requestPasswordResetOTP);

// API xác minh OTP khôi phục mật khẩu
router.post("/forgot-password/verify-otp", verifyPasswordResetOTP);

// API đặt lại mật khẩu mới
router.post("/forgot-password/reset-password", resetPassword);

// API đổi mật khẩu tài khoản đang đăng nhập
router.patch("/change-password", authMiddleware, changePassword);

module.exports = router;
