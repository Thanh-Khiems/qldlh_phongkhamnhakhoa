const express = require("express");
const router = express.Router();

const {
  getServices,
  getServiceById,

  getAdminServices,
  createService,
  updateService,
  deleteService,
} = require("../controllers/serviceController.js");

// API lấy danh sách dịch vụ
router.get("/", getServices);

// API xem chi tiết dịch vụ
router.get("/:serviceId", getServiceById);

module.exports = router;
