const mongoose = require("mongoose");

// Khai báo cấu trúc dữ liệu bác sĩ
const doctorSchema = new mongoose.Schema(
  {
    // Liên kết với tài khoản trong Collection users
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // Họ và tên bác sĩ
    fullName: {
      type: String,
      required: true,
    },

    // Số điện thoại
    phone: {
      type: String,
    },

    // Chuyên môn
    specialization: {
      type: String,
    },

    // Bằng cấp
    qualification: {
      type: String,
    },

    // Số năm kinh nghiệm
    experienceYears: {
      type: Number,
      default: 0,
    },
  },
  { collection: "doctors" },
);

// Tạo Model Doctor
module.exports = mongoose.model("Doctor", doctorSchema);
