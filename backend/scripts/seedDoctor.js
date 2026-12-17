// Import các thư viện và Model cần thiết
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const Role = require("../models/Role.js");
const User = require("../models/User.js");
const Doctor = require("../models/Doctor.js");

// Hàm tạo tài khoản và hồ sơ bác sĩ mẫu
const seedDoctor = async () => {
  try {
    // 1. Kết nối MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Đã kết nối MongoDB");

    // 2. Tìm vai trò Doctor
    const doctorRole = await Role.findOne({
      roleName: "doctor",
    });

    if (!doctorRole) {
      throw new Error("Không tìm thấy vai trò Doctor");
    }

    // 3. Kiểm tra email đã tồn tại chưa
    const email = "doctor@gmail.com";

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      console.log("Tài khoản bác sĩ đã tồn tại");
      return;
    }

    // 4. Mã hóa mật khẩu
    const hashedPassword = await bcrypt.hash("12345678", 10);

    // 5. Tạo tài khoản trong Collection users
    const user = await User.create({
      email: email,
      password: hashedPassword,
      roleId: doctorRole._id,
      isActive: true,
    });

    try {
      // 6. Tạo hồ sơ trong Collection doctors
      const doctor = await Doctor.create({
        userId: user._id,
        fullName: "Nguyen Van B",
        phone: "0901234567",
        specialization: "Nha khoa tổng quát",
        qualification: "Bác sĩ Răng Hàm Mặt",
        experienceYears: 5,
      });

      console.log("Tạo bác sĩ thành công!");
      console.log("Email:", user.email);
      console.log("Doctor ID:", doctor._id);
    } catch (error) {
      // Nếu tạo hồ sơ thất bại thì xóa tài khoản vừa tạo
      await User.deleteOne({ _id: user._id });
      throw error;
    }
  } catch (error) {
    console.log("Lỗi:", error.message);
    process.exitCode = 1;
  } finally {
    // Ngắt kết nối MongoDB
    await mongoose.disconnect();
  }
};

// Chạy hàm tạo bác sĩ
seedDoctor();
