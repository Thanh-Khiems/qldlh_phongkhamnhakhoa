const mongoose = require("mongoose");

// Định dạng giờ 24 tiếng: HH:mm
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Khai báo cấu trúc dữ liệu lịch làm việc
const doctorScheduleSchema = new mongoose.Schema(
  {
    // Mã bác sĩ sở hữu lịch làm việc
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },

    // Ngày làm việc
    workDate: {
      type: Date,
      required: true,
    },

    // Ca làm việc
    shift: {
      type: String,
      required: true,
      trim: true,
    },

    // Giờ bắt đầu
    startTime: {
      type: String,
      required: true,
      trim: true,
      match: [timeRegex, "Giờ bắt đầu không đúng định dạng HH:mm"],
    },

    // Giờ kết thúc
    endTime: {
      type: String,
      required: true,
      trim: true,
      match: [timeRegex, "Giờ kết thúc không đúng định dạng HH:mm"],
      validate: {
        validator: function (value) {
          // Chỉ so sánh khi cả hai giờ đều đúng định dạng
          if (!timeRegex.test(value) || !timeRegex.test(this.startTime)) {
            return true;
          }

          return value > this.startTime;
        },
        message: "Giờ kết thúc phải lớn hơn giờ bắt đầu",
      },
    },

    // Trạng thái lịch làm việc
    status: {
      type: Boolean,
      default: true,
    },

    // Thời điểm tạo lịch
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { collection: "doctorSchedules" },
);

// Tạo Model DoctorSchedule
module.exports = mongoose.model("DoctorSchedule", doctorScheduleSchema);
