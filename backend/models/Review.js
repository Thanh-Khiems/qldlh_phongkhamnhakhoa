const mongoose = require("mongoose");

// Khai báo cấu trúc dữ liệu đánh giá dịch vụ
const reviewSchema = new mongoose.Schema(
  {
    // Mã lịch hẹn được đánh giá
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      unique: true,
    },

    // Số sao đánh giá từ 1 đến 5
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },

    // Nội dung nhận xét
    comment: {
      type: String,
      default: "",
      trim: true,
    },

    // Thời điểm tạo đánh giá
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "reviews",
  },
);

// Tạo Model Review
module.exports = mongoose.model("Review", reviewSchema);
