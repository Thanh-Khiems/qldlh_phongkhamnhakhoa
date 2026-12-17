const mongoose = require("mongoose");

// Schema mô tả cấu trúc tài khoản người dùng
const userSchema = new mongoose.Schema(
  {
    // Email dùng để đăng nhập
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // Mật khẩu đã được mã hóa
    password: {
      type: String,
      required: true,
      minlength: 8,
    },

    // Liên kết đến vai trò trong Collection roles
    roleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Role",
      required: true,
    },

    // Trạng thái hoạt động của tài khoản
    isActive: {
      type: Boolean,
      default: true,
    },

    // Thời điểm tạo tài khoản
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "users" },
);

// Tạo Model User
module.exports = mongoose.model("User", userSchema);
