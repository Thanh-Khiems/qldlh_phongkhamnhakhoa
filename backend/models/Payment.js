const mongoose = require("mongoose");

// Khai báo cấu trúc dữ liệu thanh toán
const paymentSchema = new mongoose.Schema(
  {
    // Mã lịch hẹn cần thanh toán
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
    },

    // Số tiền thanh toán
    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      validate: {
        validator: function (value) {
          if (value == null) return true;

          const amount = Number(value.toString());
          return Number.isFinite(amount) && amount >= 0;
        },
        message: "Số tiền thanh toán phải hợp lệ và không được âm",
      },
    },

    // Phương thức thanh toán
    paymentMethod: {
      type: String,
      required: true,
      default: "SIMULATED",
    },

    // Trạng thái giao dịch
    status: {
      type: String,
      enum: ["PENDING", "SUCCESS", "FAILED", "CANCELLED", "EXPIRED"],
      default: "PENDING",
    },

    // Mã giao dịch
    transactionCode: {
      type: String,
      default: "",
    },

    // Thời điểm thanh toán thành công
    paidAt: {
      type: Date,
      default: null,
    },

    // Thời điểm tạo giao dịch
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "payments" },
);

// Tạo Model Payment
module.exports = mongoose.model("Payment", paymentSchema);
