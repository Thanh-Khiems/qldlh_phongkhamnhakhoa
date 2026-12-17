const mongoose = require("mongoose");

// Schema mô tả cấu trúc dữ liệu vai trò
const roleSchema = new mongoose.Schema(
  {
    // Tên vai trò: patient, doctor hoặc admin
    roleName: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // Mô tả vai trò
    description: {
      type: String,
      default: "",
    },
  },
  { collection: "roles" },
);

// Tạo Model Role để thao tác với Collection roles
module.exports = mongoose.model("Role", roleSchema);
