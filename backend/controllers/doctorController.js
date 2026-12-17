const mongoose = require("mongoose");
const Doctor = require("../models/Doctor.js");

// Lấy thông tin hồ sơ của bác sĩ đang đăng nhập
const getMyDoctorProfile = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({
      userId: req.userId,
    }).populate({
      path: "userId",
      select: "email isActive roleId",
      populate: {
        path: "roleId",
        select: "roleName",
      },
    });

    if (!doctor || !doctor.userId) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy hồ sơ bác sĩ",
      });
    }

    if (!doctor.userId.isActive) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản đã bị khóa",
      });
    }

    if (doctor.userId.roleId?.roleName !== "doctor") {
      return res.status(403).json({
        success: false,
        message: "Tài khoản không có quyền truy cập hồ sơ bác sĩ",
      });
    }

    return res.status(200).json({
      success: true,
      doctor: {
        doctorId: doctor._id,
        email: doctor.userId.email,
        fullName: doctor.fullName,
        phone: doctor.phone || "",
        specialization: doctor.specialization || "",
        qualification: doctor.qualification || "",
        experienceYears: doctor.experienceYears ?? 0,
        isActive: doctor.userId.isActive,
      },
    });
  } catch (error) {
    console.log("Get my doctor profile error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể tải thông tin bác sĩ",
    });
  }
};

// Lấy danh sách bác sĩ
const getDoctors = async (req, res) => {
  try {
    const doctors = await Doctor.find().populate("userId", "isActive");

    const doctorList = doctors
      .filter((doctor) => doctor.userId && doctor.userId.isActive)
      .map((doctor) => ({
        id: doctor._id,
        fullName: doctor.fullName,
        phone: doctor.phone,
        specialization: doctor.specialization,
        qualification: doctor.qualification,
        experienceYears: doctor.experienceYears,
      }));

    return res.status(200).json({
      success: true,
      doctors: doctorList,
    });
  } catch (error) {
    console.log("Get doctors error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Lấy thông tin chi tiết một bác sĩ
const getDoctorById = async (req, res) => {
  try {
    const doctorId = req.params.doctorId;

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Mã bác sĩ không hợp lệ",
      });
    }

    const doctor = await Doctor.findById(doctorId).populate(
      "userId",
      "isActive",
    );

    if (!doctor || !doctor.userId || !doctor.userId.isActive) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy bác sĩ",
      });
    }

    return res.status(200).json({
      success: true,
      doctor: {
        id: doctor._id,
        fullName: doctor.fullName,
        phone: doctor.phone,
        specialization: doctor.specialization,
        qualification: doctor.qualification,
        experienceYears: doctor.experienceYears,
      },
    });
  } catch (error) {
    console.log("Get doctor error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

module.exports = {
  getDoctors,
  getDoctorById,
  getMyDoctorProfile,
};
