const express = require("express");
const router = express.Router();

// Import các hàm tra cứu lịch
const {
  getAvailability,
  getAvailabilityCalendar,
} = require("../controllers/availabilityController.js");

// API lấy lịch theo khoảng ngày (tuần/tháng)
router.get("/calendar", getAvailabilityCalendar);

// API tra cứu lịch theo một ngày (giữ lại API cũ)
router.get("/", getAvailability);

module.exports = router;
