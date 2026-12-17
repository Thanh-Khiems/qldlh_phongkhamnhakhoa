const express = require("express");
const router = express.Router();

const {
  getMyDoctorSchedules,
  getMyDoctorScheduleCalendar,
  createWorkScheduleRequest,
} = require("../controllers/doctorScheduleController.js");

const authMiddleware = require("../middleware/authMiddleware.js");

// API lịch làm việc dạng tuần/tháng, kèm khung giờ và lịch hẹn
router.get(
  "/my-schedules/calendar",
  authMiddleware,
  getMyDoctorScheduleCalendar,
);

// API danh sách lịch làm việc cũ, giữ nguyên để tương thích
router.get("/my-schedules", authMiddleware, getMyDoctorSchedules);

// API gửi yêu cầu xin nghỉ hoặc đổi ca
router.post("/requests", authMiddleware, createWorkScheduleRequest);

module.exports = router;
