// Import các thư viện và Model cần thiết
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const Role = require("../models/Role.js");
const User = require("../models/User.js");

// Hàm tạo tài khoản Admin
const seedAdmin = async () => {
  try {
    // 1. Kết nối MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log("Đã kết nối MongoDB");

    // 2. Tìm vai trò Admin
    const adminRole = await Role.findOne({
      roleName: "admin",
    });

    if (!adminRole) {
      throw new Error("Không tìm thấy vai trò Admin");
    }

    // 3. Kiểm tra email đã tồn tại chưa
    const email = "admin@gmail.com";

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      console.log("Tài khoản Admin đã tồn tại");
      return;
    }

    // 4. Mã hóa mật khẩu
    const hashedPassword = await bcrypt.hash("12345678", 10);

    // 5. Tạo tài khoản Admin trong Collection users
    const admin = await User.create({
      email: email,
      password: hashedPassword,
      roleId: adminRole._id,
      isActive: true,
    });

    console.log("Tạo tài khoản Admin thành công!");
    console.log("Email:", admin.email);
    console.log("Admin ID:", admin._id);
  } catch (error) {
    console.log("Lỗi:", error.message);
    process.exitCode = 1;
  } finally {
    // Ngắt kết nối MongoDB
    await mongoose.disconnect();
  }
};

// Chạy hàm tạo Admin
seedAdmin();
