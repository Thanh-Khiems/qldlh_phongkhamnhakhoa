const express = require("express");
const router = express.Router();

// Import các hàm xử lý hồ sơ bệnh án
const {
  updateExamResult,
  getMyMedicalRecords,
  getMedicalRecordById,
} = require("../controllers/medicalRecordController.js");

// Import Middleware kiểm tra đăng nhập
const authMiddleware = require("../middleware/authMiddleware.js");

// API bệnh nhân xem danh sách hồ sơ bệnh án
router.get("/my-records", authMiddleware, getMyMedicalRecords);

// API bệnh nhân xem chi tiết hồ sơ bệnh án
router.get("/my-records/:recordId", authMiddleware, getMedicalRecordById);

// API bác sĩ cập nhật kết quả khám
router.patch(
  "/appointments/:appointmentId/exam-result",
  authMiddleware,
  updateExamResult,
);

module.exports = router;
