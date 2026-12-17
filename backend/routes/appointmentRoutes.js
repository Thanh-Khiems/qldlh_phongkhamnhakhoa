const express = require("express");
const router = express.Router();

// Import các hàm xử lý lịch hẹn
const {
  createAppointment,
  getMyAppointments,
  getMyDoctorAppointments,
  getAppointmentById,
  cancelAppointmentRequest,
} = require("../controllers/appointmentController.js");

// Import Middleware kiểm tra đăng nhập
const authMiddleware = require("../middleware/authMiddleware.js");

// API xem danh sách lịch hẹn
router.get("/my-appointments", authMiddleware, getMyAppointments);

// API bác sĩ xem danh sách lịch hẹn được phân công
router.get("/doctor/my-appointments", authMiddleware, getMyDoctorAppointments);

// API xem chi tiết một lịch hẹn
router.get("/:appointmentId", authMiddleware, getAppointmentById);

// API tạo lịch hẹn
router.post("/", authMiddleware, createAppointment);

// API hủy lịch hẹn
// router.post("/cancel/:appointmentId", authMiddleware, cancelAppointmentRequest);

// API gửi yêu cầu hủy lịch
router.post(
  "/:appointmentId/cancel-request",
  authMiddleware,
  cancelAppointmentRequest,
);

module.exports = router;
