const mongoose = require("mongoose");

// Schema mô tả hồ sơ bệnh nhân
const patientSchema = new mongoose.Schema(
  {
    // Liên kết đến tài khoản trong Collection users
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // Họ và tên bệnh nhân
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    // Số điện thoại
    phone: {
      type: String,
      required: true,
    },

    // Ngày sinh
    dateOfBirth: {
      type: Date,
    },

    // Giới tính
    gender: {
      type: String,
    },

    // Địa chỉ
    address: {
      type: String,
    },

    // Ghi chú tiền sử bệnh
    medicalNote: {
      type: String,
      default: "",
    },
  },
  { collection: "patients" },
);

// Tạo Model Patient
module.exports = mongoose.model("Patient", patientSchema);
