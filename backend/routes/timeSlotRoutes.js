const express = require("express");
const router = express.Router();

// Import hàm giữ chỗ
const { holdSlot } = require("../controllers/timeSlotController.js");

// Import Middleware kiểm tra đăng nhập
const authMiddleware = require("../middleware/authMiddleware.js");

// API giữ chỗ khung giờ.
router.post("/:slotId/hold", authMiddleware, holdSlot);
// authMiddleware kiểm tra JWT Token. Nếu hợp lệ, holdSlot thực hiện giữ chỗ
// và ngược lại thì hệ thống từ chối yêu cầu.

module.exports = router;
