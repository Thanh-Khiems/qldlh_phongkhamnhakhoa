// Kết nối các thư viện và Model
require("dotenv").config();

const mongoose = require("mongoose");

const Doctor = require("../models/Doctor.js");
const DoctorSchedule = require("../models/DoctorSchedule.js");
const TimeSlot = require("../models/TimeSlot.js");

// Hàm tạo lịch làm việc và khung giờ mẫu
const seedSchedule = async () => {
  try {
    // 1. Kết nối MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Đã kết nối MongoDB");

    // 2. Tìm bác sĩ đã tạo trước đó
    const doctor = await Doctor.findOne({
      fullName: "Nguyen Van B",
    });

    if (!doctor) {
      throw new Error("Không tìm thấy bác sĩ");
    }

    // 3. Xác định ngày làm việc
    const workDate = new Date("2026-12-15T00:00:00.000Z");

    // 4. Kiểm tra lịch làm việc đã tồn tại chưa
    let schedule = await DoctorSchedule.findOne({
      doctorId: doctor._id,
      workDate: workDate,
    });

    // Nếu chưa có thì tạo lịch làm việc mới
    if (!schedule) {
      schedule = await DoctorSchedule.create({
        doctorId: doctor._id,
        workDate: workDate,
        shift: "MORNING",
        startTime: "08:00",
        endTime: "10:00",
        status: true,
      });

      console.log("Đã tạo lịch làm việc");
    } else {
      console.log("Lịch làm việc đã tồn tại");
    }

    // 5. Kiểm tra khung giờ đã tồn tại chưa
    const slotCount = await TimeSlot.countDocuments({
      scheduleId: schedule._id,
    });

    // Nếu chưa có thì tạo 4 khung giờ, mỗi khung 30 phút
    if (slotCount === 0) {
      await TimeSlot.insertMany([
        {
          scheduleId: schedule._id,
          startTime: "08:00",
          endTime: "08:30",
          status: "AVAILABLE",
        },
        {
          scheduleId: schedule._id,
          startTime: "08:30",
          endTime: "09:00",
          status: "AVAILABLE",
        },
        {
          scheduleId: schedule._id,
          startTime: "09:00",
          endTime: "09:30",
          status: "AVAILABLE",
        },
        {
          scheduleId: schedule._id,
          startTime: "09:30",
          endTime: "10:00",
          status: "AVAILABLE",
        },
      ]);

      console.log("Đã tạo 4 khung giờ khám");
    } else {
      console.log("Khung giờ đã tồn tại, không tạo thêm");
    }

    console.log("Hoàn thành tạo dữ liệu lịch làm việc!");
  } catch (error) {
    console.log("Lỗi:", error.message);
    process.exitCode = 1;
  } finally {
    // Ngắt kết nối MongoDB sau khi hoàn thành
    await mongoose.disconnect();
  }
};

// Chạy chương trình
seedSchedule();
