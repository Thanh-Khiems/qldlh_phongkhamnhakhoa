const mongoose = require("mongoose");

// Khai báo cấu trúc dữ liệu yêu cầu thay đổi lịch làm việc
const workScheduleRequestSchema = new mongoose.Schema(
  {
    // Mã bác sĩ gửi yêu cầu
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },

    // Loại yêu cầu: xin nghỉ hoặc đổi ca
    requestType: {
      type: String,
      enum: ["LEAVE", "SHIFT_CHANGE"],
      required: true,
    },

    // Ca làm việc liên quan đến yêu cầu
    shift: {
      type: String,
      required: true,
    },

    // Ngày làm việc cần xin nghỉ hoặc đổi ca
    workDate: {
      type: Date,
      required: true,
    },

    // Giờ bắt đầu
    startTime: {
      type: String,
      default: "",
    },

    // Giờ kết thúc
    endTime: {
      type: String,
      default: "",
    },

    // Lý do gửi yêu cầu
    reason: {
      type: String,
      required: true,
    },

    // Trạng thái xử lý yêu cầu
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },

    // Tài khoản Admin xử lý yêu cầu
    processedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Thời điểm Admin xử lý
    reviewedAt: {
      type: Date,
      default: null,
    },

    // Thời điểm bác sĩ tạo yêu cầu
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "workScheduleRequests",
  },
);

// Tạo Model WorkScheduleRequest
module.exports = mongoose.model(
  "WorkScheduleRequest",
  workScheduleRequestSchema,
);
