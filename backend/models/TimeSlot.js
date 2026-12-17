const mongoose = require("mongoose");

// Định dạng giờ 24 tiếng: HH:mm
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Khai báo cấu trúc dữ liệu khung giờ khám
const timeSlotSchema = new mongoose.Schema(
  {
    // Mã lịch làm việc chứa khung giờ này
    scheduleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DoctorSchedule",
      required: true,
    },

    // Giờ bắt đầu khám
    startTime: {
      type: String,
      required: true,
      trim: true,
      match: [timeRegex, "Giờ bắt đầu không đúng định dạng HH:mm"],
    },

    // Giờ kết thúc khám
    endTime: {
      type: String,
      required: true,
      trim: true,
      match: [timeRegex, "Giờ kết thúc không đúng định dạng HH:mm"],
      validate: {
        validator: function (value) {
          if (!timeRegex.test(value) || !timeRegex.test(this.startTime)) {
            return true;
          }

          return value > this.startTime;
        },
        message: "Giờ kết thúc phải lớn hơn giờ bắt đầu",
      },
    },

    // Trạng thái khung giờ
    status: {
      type: String,
      enum: ["AVAILABLE", "LOCKED", "BOOKED", "INACTIVE"],
      default: "AVAILABLE",
    },

    // Thời hạn giữ chỗ
    lockedUntil: {
      type: Date,
      default: null,
    },

    // Bệnh nhân đang giữ khung giờ
    lockedByPatientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      default: null,
    },
  },
  { collection: "timeSlots" },
);

// Tạo Model TimeSlot
module.exports = mongoose.model("TimeSlot", timeSlotSchema);
