const mongoose = require("mongoose");

// Import Model Service
const Service = require("../models/Service.js");

// Hàm chuyển dữ liệu dịch vụ sang dạng JSON
const formatService = (service) => ({
  id: service._id,
  serviceName: service.serviceName,
  description: service.description,
  price: Number(service.price.toString()),
  duration: service.duration,
  isActive: service.isActive,
  createdAt: service.createdAt,
});

// ==========================================
// API DÀNH CHO KHÁCH HÀNG VÀ BỆNH NHÂN
// ==========================================

// Hàm lấy danh sách dịch vụ đang hoạt động
const getServices = async (req, res) => {
  try {
    const services = await Service.find({
      isActive: true,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      services: services.map(formatService),
    });
  } catch (error) {
    console.log("Get services error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm lấy thông tin chi tiết dịch vụ
const getServiceById = async (req, res) => {
  try {
    const { serviceId } = req.params;

    // Kiểm tra mã dịch vụ
    if (!mongoose.Types.ObjectId.isValid(serviceId)) {
      return res.status(400).json({
        success: false,
        message: "Mã dịch vụ không hợp lệ",
      });
    }

    // Chỉ tìm dịch vụ đang hoạt động
    const service = await Service.findOne({
      _id: serviceId,
      isActive: true,
    });

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy dịch vụ",
      });
    }

    return res.status(200).json({
      success: true,
      service: formatService(service),
    });
  } catch (error) {
    console.log("Get service error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// ==========================================
// API DÀNH RIÊNG CHO ADMIN
// ==========================================

// Hàm Admin lấy toàn bộ dịch vụ
const getAdminServices = async (req, res) => {
  try {
    // Lấy cả dịch vụ đang hoạt động và ngừng hoạt động
    const services = await Service.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      total: services.length,
      services: services.map(formatService),
    });
  } catch (error) {
    console.log("Get admin services error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm Admin thêm dịch vụ mới
const createService = async (req, res) => {
  try {
    const { serviceName, description, price, duration } = req.body || {};

    // Kiểm tra tên dịch vụ
    if (typeof serviceName !== "string" || !serviceName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập tên dịch vụ",
      });
    }

    // Kiểm tra giá dịch vụ
    if (price === undefined || price === null || price === "") {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập giá dịch vụ",
      });
    }

    const numericPrice = Number(price);

    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "Giá dịch vụ phải là số hợp lệ và không được âm",
      });
    }

    // Kiểm tra thời lượng
    const numericDuration = Number(duration);

    if (
      duration === undefined ||
      duration === null ||
      duration === "" ||
      !Number.isInteger(numericDuration) ||
      numericDuration < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Thời lượng phải là số nguyên lớn hơn 0",
      });
    }

    // Kiểm tra mô tả
    if (description !== undefined && typeof description !== "string") {
      return res.status(400).json({
        success: false,
        message: "Mô tả dịch vụ không hợp lệ",
      });
    }

    // Tạo dịch vụ mới
    const newService = await Service.create({
      serviceName: serviceName.trim(),
      description: description ? description.trim() : "",
      price: mongoose.Types.Decimal128.fromString(String(numericPrice)),
      duration: numericDuration,
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: "Thêm dịch vụ thành công",
      service: formatService(newService),
    });
  } catch (error) {
    console.log("Create service error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm Admin cập nhật thông tin dịch vụ
const updateService = async (req, res) => {
  try {
    const { serviceId } = req.params;
    const body = req.body || {};

    // Kiểm tra mã dịch vụ
    if (!mongoose.Types.ObjectId.isValid(serviceId)) {
      return res.status(400).json({
        success: false,
        message: "Mã dịch vụ không hợp lệ",
      });
    }

    // Tìm dịch vụ
    const service = await Service.findById(serviceId);

    if (!service) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy dịch vụ",
      });
    }

    const updates = {};

    // Kiểm tra tên dịch vụ nếu có cập nhật
    if (body.serviceName !== undefined) {
      if (typeof body.serviceName !== "string" || !body.serviceName.trim()) {
        return res.status(400).json({
          success: false,
          message: "Tên dịch vụ không được để trống",
        });
      }

      updates.serviceName = body.serviceName.trim();
    }

    // Cập nhật mô tả
    if (body.description !== undefined) {
      if (typeof body.description !== "string") {
        return res.status(400).json({
          success: false,
          message: "Mô tả dịch vụ không hợp lệ",
        });
      }

      updates.description = body.description.trim();
    }

    // Kiểm tra giá dịch vụ nếu có cập nhật
    if (body.price !== undefined) {
      if (body.price === null || body.price === "") {
        return res.status(400).json({
          success: false,
          message: "Giá dịch vụ không hợp lệ",
        });
      }

      const numericPrice = Number(body.price);

      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        return res.status(400).json({
          success: false,
          message: "Giá dịch vụ phải là số hợp lệ và không được âm",
        });
      }

      updates.price = mongoose.Types.Decimal128.fromString(
        String(numericPrice),
      );
    }

    // Kiểm tra thời lượng nếu có cập nhật
    if (body.duration !== undefined) {
      const numericDuration = Number(body.duration);

      if (
        body.duration === null ||
        body.duration === "" ||
        !Number.isInteger(numericDuration) ||
        numericDuration < 1
      ) {
        return res.status(400).json({
          success: false,
          message: "Thời lượng phải là số nguyên lớn hơn 0",
        });
      }

      updates.duration = numericDuration;
    }

    // Không cho gửi yêu cầu cập nhật rỗng
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Không có thông tin cần cập nhật",
      });
    }

    // Lưu thông tin mới
    Object.assign(service, updates);
    await service.save();

    return res.status(200).json({
      success: true,
      message: "Cập nhật dịch vụ thành công",
      service: formatService(service),
    });
  } catch (error) {
    console.log("Update service error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm Admin ngừng cung cấp dịch vụ
const deleteService = async (req, res) => {
  try {
    const { serviceId } = req.params;

    // Kiểm tra mã dịch vụ
    if (!mongoose.Types.ObjectId.isValid(serviceId)) {
      return res.status(400).json({
        success: false,
        message: "Mã dịch vụ không hợp lệ",
      });
    }

    // Tìm và chuyển trạng thái dịch vụ
    const service = await Service.findOneAndUpdate(
      {
        _id: serviceId,
        isActive: true,
      },
      {
        $set: {
          isActive: false,
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!service) {
      const existingService = await Service.findById(serviceId);

      if (!existingService) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy dịch vụ",
        });
      }

      return res.status(409).json({
        success: false,
        message: "Dịch vụ đã ngừng hoạt động trước đó",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Đã ngừng cung cấp dịch vụ",
      service: formatService(service),
    });
  } catch (error) {
    console.log("Delete service error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất các hàm để Route sử dụng
module.exports = {
  // API công khai
  getServices,
  getServiceById,

  // API quản trị dịch vụ
  getAdminServices,
  createService,
  updateService,
  deleteService,
};
