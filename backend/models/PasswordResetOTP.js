
const mongoose = require("mongoose");

// Schema lưu mã OTP khôi phục mật khẩu
const passwordResetOTPSchema = new mongoose.Schema(
  {
    // Email của tài khoản cần khôi phục
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },

    // OTP đã được băm, không lưu mã OTP gốc
    otpHash: {
      type: String,
      default: null,
    },

    // Thời điểm OTP hết hạn
    expiresAt: {
      type: Date,
      required: true,
      expires: 0, // MongoDB tự xóa bản ghi khi hết hạn
    },

    // Số lần nhập OTP sai
    attempts: {
      type: Number,
      default: 0,
    },

    // Thời điểm gửi OTP gần nhất
    lastSentAt: {
      type: Date,
      default: Date.now,
    },

    // Hash của token được cấp sau khi xác minh OTP
    resetTokenHash: {
      type: String,
      default: null,
    },

    // Thời điểm token đặt lại mật khẩu hết hạn
    resetTokenExpiresAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: "password_reset_otps",
    timestamps: true,
  },
);

// Tạo Model PasswordResetOTP
module.exports = mongoose.model(
  "PasswordResetOTP",
  passwordResetOTPSchema,
);
