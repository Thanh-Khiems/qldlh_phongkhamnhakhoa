require("dotenv").config();

const mongoose = require("mongoose");
const Role = require("../models/Role");

// Hàm tạo dữ liệu vai trò ban đầu
const seedRoles = async () => {
  try {
    // Kết nối MongoDB
    await mongoose.connect(process.env.MONGO_URI);

    console.log("Đã kết nối MongoDB");

    // Kiểm tra Collection roles đã có dữ liệu chưa
    const count = await Role.countDocuments();

    // Chỉ thêm dữ liệu khi Collection đang trống
    if (count === 0) {
      await Role.insertMany([
        {
          roleName: "patient",
          description: "Bệnh nhân",
        },
        {
          roleName: "doctor",
          description: "Bác sĩ",
        },
        {
          roleName: "admin",
          description: "Quản trị viên",
        },
      ]);

      console.log("Đã tạo 3 vai trò thành công");
    } else {
      console.log("Dữ liệu vai trò đã tồn tại");
    }

    // Ngắt kết nối sau khi hoàn thành
    await mongoose.disconnect();
  } catch (error) {
    console.log("Lỗi:", error.message);
    await mongoose.disconnect();
    process.exit(1);
  }
};

// Gọi hàm thực hiện
seedRoles();
