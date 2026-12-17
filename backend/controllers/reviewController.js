const mongoose = require("mongoose");

const Patient = require("../models/Patient.js");
const Appointment = require("../models/Appointment.js");
const Review = require("../models/Review.js");

// Hàm bệnh nhân gửi đánh giá dịch vụ
const createReview = async (req, res) => {
  try {
    // 1. Lấy mã lịch hẹn từ URL
    const { appointmentId } = req.params;

    // Lấy số sao và nội dung nhận xét
    const { rating, comment } = req.body || {};

    // 2. Kiểm tra mã lịch hẹn
    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Mã lịch hẹn không hợp lệ",
      });
    }

    // 3. Kiểm tra số sao đánh giá
    const ratingValue = Number(rating);

    if (!Number.isInteger(ratingValue) || ratingValue < 1 || ratingValue > 5) {
      return res.status(400).json({
        success: false,
        message: "Số sao đánh giá phải là số nguyên từ 1 đến 5",
      });
    }

    // 4. Kiểm tra nội dung nhận xét
    if (comment !== undefined && typeof comment !== "string") {
      return res.status(400).json({
        success: false,
        message: "Nội dung nhận xét không hợp lệ",
      });
    }

    // 5. Tìm hồ sơ bệnh nhân đang đăng nhập
    const patient = await Patient.findOne({
      userId: req.userId,
    });

    if (!patient) {
      return res.status(403).json({
        success: false,
        message: "Chỉ bệnh nhân mới được đánh giá dịch vụ",
      });
    }

    // 6. Tìm lịch hẹn thuộc bệnh nhân này
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      patientId: patient._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy lịch hẹn của bạn",
      });
    }

    // 7. Chỉ cho phép đánh giá lịch đã hoàn thành
    if (appointment.status !== "COMPLETED") {
      return res.status(409).json({
        success: false,
        message: "Chỉ được đánh giá lịch hẹn đã hoàn thành",
      });
    }

    // 8. Kiểm tra lịch hẹn đã được đánh giá chưa
    const existingReview = await Review.findOne({
      appointmentId: appointment._id,
    });

    if (existingReview) {
      return res.status(409).json({
        success: false,
        message: "Lịch hẹn đã được đánh giá trước đó",
      });
    }

    // 9. Tạo đánh giá mới
    const review = await Review.create({
      appointmentId: appointment._id,
      rating: ratingValue,
      comment: comment ? comment.trim() : "",
    });

    // 10. Cập nhật trạng thái lịch hẹn thành đã đánh giá
    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        _id: appointment._id,
        patientId: patient._id,
        status: "COMPLETED",
      },
      {
        $set: {
          status: "REVIEWED",
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    // Nếu cập nhật lịch hẹn thất bại thì xóa đánh giá vừa tạo
    if (!updatedAppointment) {
      await Review.deleteOne({
        _id: review._id,
      });

      return res.status(409).json({
        success: false,
        message: "Lịch hẹn đã được xử lý trước đó",
      });
    }

    // 11. Trả kết quả
    return res.status(201).json({
      success: true,
      message: "Đánh giá dịch vụ thành công",
      review: {
        reviewId: review._id,
        appointmentId: review.appointmentId,
        rating: review.rating,
        comment: review.comment,
        createdAt: review.createdAt,
      },
      appointmentStatus: updatedAppointment.status,
    });
  } catch (error) {
    // Xử lý trường hợp lịch hẹn đã được đánh giá trước đó
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Lịch hẹn đã được đánh giá trước đó",
      });
    }

    console.log("Create review error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm lấy danh sách đánh giá của bệnh nhân
const getMyReviews = async (req, res) => {
  try {
    // 1. Tìm hồ sơ bệnh nhân đang đăng nhập
    const patient = await Patient.findOne({
      userId: req.userId,
    });

    if (!patient) {
      return res.status(403).json({
        success: false,
        message: "Không tìm thấy hồ sơ bệnh nhân",
      });
    }

    // 2. Lấy các lịch hẹn đã được đánh giá
    const appointments = await Appointment.find({
      patientId: patient._id,
      status: "REVIEWED",
    }).populate("serviceId", "serviceName");

    // 3. Lấy mã các lịch hẹn
    const appointmentIds = appointments.map((item) => item._id);

    // 4. Tìm các đánh giá tương ứng
    const reviews = await Review.find({
      appointmentId: {
        $in: appointmentIds,
      },
    }).sort({
      createdAt: -1,
    });

    // 5. Tạo bảng liên kết lịch hẹn
    const appointmentMap = new Map(
      appointments.map((item) => [item._id.toString(), item]),
    );

    // 6. Trả danh sách đánh giá
    return res.status(200).json({
      success: true,
      total: reviews.length,

      reviews: reviews.map((item) => {
        const appointment = appointmentMap.get(item.appointmentId.toString());

        return {
          reviewId: item._id,
          appointmentId: item.appointmentId,
          serviceName: appointment?.serviceId?.serviceName,
          rating: item.rating,
          comment: item.comment,
          createdAt: item.createdAt,
        };
      }),
    });
  } catch (error) {
    console.log("Get reviews error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất các hàm để Routes sử dụng
module.exports = {
  createReview,
  getMyReviews,
};
