const mongoose = require("mongoose");

// Khai báo cấu trúc dữ liệu lịch hẹn
const appointmentSchema = new mongoose.Schema(
  {
    // Mã bệnh nhân đặt lịch
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },

    // Mã yêu cầu lịch làm việc (nếu có)
    workScheduleRequestsId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WorkScheduleRequest",
      default: null,
    },

    // Mã dịch vụ được chọn
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Service",
      required: true,
    },

    // Mã khung giờ được chọn
    timeSlotId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "TimeSlot",
      required: true,
    },

    // Ngày khám
    appointmentDate: {
      type: Date,
      required: true,
    },

    // Ghi chú triệu chứng của bệnh nhân
    note: {
      type: String,
      default: "",
    },

    // Trạng thái lịch hẹn
    status: {
      type: String,
      enum: [
        "PENDING_PAYMENT", // Bệnh nhân chưa thanh toán
        "CONFIRMED", // Bệnh nhân đã thanh toán và lịch hẹn được xác nhận
        "EXPIRED", // Bệnh nhân không thanh toán trong thời gian quy định
        "CANCELLED", // Bệnh nhân hủy lịch
        "COMPLETED", // Bệnh nhân đã khám xong
        "NO_SHOW", // Bệnh nhân không đến khám
        "REVIEWED", // Bệnh nhân đã đánh giá dịch vụ
      ],
      default: "PENDING_PAYMENT",
    },

    // Tiền đặt cọc 20%
    depositAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      validate: {
        validator: function (value) {
          if (value == null) return true;

          const amount = Number(value.toString());
          return Number.isFinite(amount) && amount >= 0;
        },
        message: "Tiền đặt cọc phải là số hợp lệ và không được âm",
      },
    },

    // Trạng thái xử lý hoàn tiền
    refundStatus: {
      type: String,
      enum: ["NONE", "PENDING", "APPROVED", "REJECTED"],
      default: "NONE",
    },

    // Lý do hủy lịch
    cancellationReason: {
      type: String,
      default: "",
    },

    // Thời điểm tạo lịch hẹn
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "appointments" },
);

// Tạo Model Appointment
module.exports = mongoose.model("Appointment", appointmentSchema);
