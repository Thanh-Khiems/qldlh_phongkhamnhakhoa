const mongoose = require("mongoose");

// Khai báo cấu trúc dữ liệu hồ sơ bệnh án
const medicalRecordSchema = new mongoose.Schema(
  {
    // Mã lịch hẹn liên quan đến hồ sơ bệnh án
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      unique: true,
    },

    // Chẩn đoán của bác sĩ
    diagnosis: {
      type: String,
      required: true,
      trim: true,
    },

    // Phương pháp điều trị
    treatment: {
      type: String,
      required: true,
      trim: true,
    },

    // Thời điểm tạo hồ sơ
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: "medicalRecords",
  },
);

// Tạo Model MedicalRecord
module.exports = mongoose.model("MedicalRecord", medicalRecordSchema);
