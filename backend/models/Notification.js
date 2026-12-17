const mongoose = require("mongoose");

// Khai báo cấu trúc dữ liệu thông báo
const notificationSchema = new mongoose.Schema(
  {
    // Tài khoản nhận thông báo
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Lịch hẹn liên quan đến thông báo
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },

    // Tiêu đề thông báo
    title: {
      type: String,
      required: true,
    },

    // Nội dung thông báo
    message: {
      type: String,
      required: true,
    },

    // Loại thông báo
    type: {
      type: String,
      required: true,
    },

    // Trạng thái đã đọc hay chưa
    isRead: {
      type: Boolean,
      default: false,
    },

    // Thời điểm tạo thông báo
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "notifications",
  },
);

// Tạo Model Notification
module.exports = mongoose.model("Notification", notificationSchema);
