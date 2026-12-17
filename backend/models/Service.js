const mongoose = require("mongoose");

// Khai báo cấu trúc dữ liệu dịch vụ
const serviceSchema = new mongoose.Schema(
  {
    // Tên dịch vụ
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },

    // Mô tả dịch vụ
    description: {
      type: String,
      default: "",
    },

    // Giá dịch vụ
    price: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
      validate: {
        validator: function (value) {
          if (value == null) return true;

          const price = Number(value.toString());
          return Number.isFinite(price) && price >= 0;
        },
        message: "Giá dịch vụ phải là số hợp lệ và không được âm",
      },
    },

    // Thời lượng dự kiến (phút)
    duration: {
      type: Number,
      required: true,
      min: [1, "Thời lượng dịch vụ phải lớn hơn 0"],
      validate: {
        validator: Number.isInteger,
        message: "Thời lượng dịch vụ phải là số nguyên",
      },
    },

    // Trạng thái kinh doanh
    isActive: {
      type: Boolean,
      default: true,
    },

    // Thời điểm tạo dịch vụ
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "services" },
);

// Tạo Model Service
module.exports = mongoose.model("Service", serviceSchema);
