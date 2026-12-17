const express = require("express");
const router = express.Router();

const {
  getDoctors,
  getDoctorById,
  getMyDoctorProfile,
} = require("../controllers/doctorController.js");

const authMiddleware = require("../middleware/authMiddleware.js");

// Bác sĩ đang đăng nhập xem hồ sơ của chính mình
// Phải đặt trước /:doctorId để Express không hiểu "me" là doctorId
router.get("/me", authMiddleware, getMyDoctorProfile);

// Lấy danh sách bác sĩ
router.get("/", getDoctors);

// Xem chi tiết một bác sĩ
router.get("/:doctorId", getDoctorById);

module.exports = router;
