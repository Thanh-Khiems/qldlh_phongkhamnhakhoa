const express = require("express");
const router = express.Router();

// Import các hàm xử lý của Admin
const {
  getCancellationRequests, // Lấy danh sách yêu cầu hủy lịch
  approveCancellationRequest, // Duyệt yêu cầu hủy lịch
  rejectCancellationRequest, // Từ chối yêu cầu hủy lịch

  getWorkScheduleRequests, // Lấy danh sách yêu cầu lịch làm việc bác sĩ
  approveWorkScheduleRequest, // Duyệt yêu cầu lịch làm việc bác sĩ
  rejectWorkScheduleRequest, // Từ chối yêu cầu lịch làm việc bác sĩ

  // Quản lý tài khoản
  getAccounts,
  createDoctorAccount,
  updateAccount,
  updateAccountStatus,
  deleteAccount,

  // Dashboard thống kê
  getDashboardStats,
} = require("../controllers/adminController.js");

// Import các hàm quản lý dịch vụ
const {
  getAdminServices,
  createService,
  updateService,
  deleteService,
} = require("../controllers/serviceController.js");

// Import Middleware
const authMiddleware = require("../middleware/authMiddleware.js");
const adminMiddleware = require("../middleware/adminMiddleware.js");

// Import Controller quản lý lịch làm việc bác sĩ
const {
  getAdminDoctorSchedules,
  createAdminDoctorSchedule,
  updateAdminDoctorSchedule,
  deleteAdminDoctorSchedule,
} = require("../controllers/adminDoctorScheduleController.js");

// API xem danh sách yêu cầu hủy lịch
router.get(
  "/cancellation-requests",
  authMiddleware,
  adminMiddleware,
  getCancellationRequests,
);

// API duyệt yêu cầu hủy lịch
router.patch(
  "/appointments/:appointmentId/cancellation/approve",
  authMiddleware,
  adminMiddleware,
  approveCancellationRequest,
);

// API từ chối yêu cầu hủy lịch
router.patch(
  "/appointments/:appointmentId/cancellation/reject",
  authMiddleware,
  adminMiddleware,
  rejectCancellationRequest,
);

// API Admin xem danh sách yêu cầu xin nghỉ và đổi ca
router.get(
  "/work-schedule-requests",
  authMiddleware,
  adminMiddleware,
  getWorkScheduleRequests,
);

// API Admin duyệt yêu cầu xin nghỉ hoặc đổi ca
router.patch(
  "/work-schedule-requests/:requestId/approve",
  authMiddleware,
  adminMiddleware,
  approveWorkScheduleRequest,
);

// API Admin từ chối yêu cầu xin nghỉ hoặc đổi ca
router.patch(
  "/work-schedule-requests/:requestId/reject",
  authMiddleware,
  adminMiddleware,
  rejectWorkScheduleRequest,
);

// API Admin lấy danh sách tài khoản
router.get("/accounts", authMiddleware, adminMiddleware, getAccounts);

// API Admin tạo tài khoản bác sĩ
router.post("/doctors", authMiddleware, adminMiddleware, createDoctorAccount);

// API Admin cập nhật tài khoản và hồ sơ
router.patch(
  "/accounts/:userId",
  authMiddleware,
  adminMiddleware,
  updateAccount,
);

// API Admin khóa hoặc mở khóa tài khoản
router.patch(
  "/accounts/:userId/status",
  authMiddleware,
  adminMiddleware,
  updateAccountStatus,
);

// API Admin xóa tài khoản nếu không có dữ liệu lịch sử liên quan
router.delete(
  "/accounts/:userId",
  authMiddleware,
  adminMiddleware,
  deleteAccount,
);

// ==========================================
// QUẢN LÝ DỊCH VỤ
// ==========================================

// API Admin lấy danh sách tất cả dịch vụ
router.get("/services", authMiddleware, adminMiddleware, getAdminServices);

// API Admin thêm dịch vụ mới
router.post("/services", authMiddleware, adminMiddleware, createService);

// API Admin cập nhật thông tin dịch vụ
router.patch(
  "/services/:serviceId",
  authMiddleware,
  adminMiddleware,
  updateService,
);

// API Admin ngừng cung cấp dịch vụ
router.delete(
  "/services/:serviceId",
  authMiddleware,
  adminMiddleware,
  deleteService,
);

// API Admin lấy thống kê tổng quan
router.get(
  "/dashboard-stats",
  authMiddleware,
  adminMiddleware,
  getDashboardStats,
);

// ==========================================
// QUẢN LÝ LỊCH LÀM VIỆC BÁC SĨ
// ==========================================

// Admin xem lịch làm việc theo tháng
router.get(
  "/doctor-schedules",
  authMiddleware,
  adminMiddleware,
  getAdminDoctorSchedules,
);

// Admin thêm lịch làm việc
router.post(
  "/doctor-schedules",
  authMiddleware,
  adminMiddleware,
  createAdminDoctorSchedule,
);

// Admin cập nhật lịch làm việc
router.patch(
  "/doctor-schedules/:scheduleId",
  authMiddleware,
  adminMiddleware,
  updateAdminDoctorSchedule,
);

// Admin xóa lịch làm việc
router.delete(
  "/doctor-schedules/:scheduleId",
  authMiddleware,
  adminMiddleware,
  deleteAdminDoctorSchedule,
);

module.exports = router;
