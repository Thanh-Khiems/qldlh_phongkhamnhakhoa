// Import các Model cần sử dụng
const mongoose = require("mongoose");

const Patient = require("../models/Patient.js");
const Appointment = require("../models/Appointment.js");
const TimeSlot = require("../models/TimeSlot.js");
const Payment = require("../models/Payment.js");

// Hàm tạo giao dịch thanh toán
const createPayment = async (req, res) => {
  try {
    // 1. Lấy mã lịch hẹn từ URL
    const { appointmentId } = req.params;

    // 2. Kiểm tra mã lịch hẹn
    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Mã lịch hẹn không hợp lệ",
      });
    }

    // 3. Tìm hồ sơ bệnh nhân đang đăng nhập
    const patient = await Patient.findOne({
      userId: req.userId,
    });

    if (!patient) {
      return res.status(403).json({
        success: false,
        message: "Không tìm thấy hồ sơ bệnh nhân",
      });
    }

    // 4. Tìm lịch hẹn của chính bệnh nhân đó
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      patientId: patient._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy lịch hẹn",
      });
    }

    // 5. Chỉ cho phép thanh toán lịch đang chờ thanh toán
    if (appointment.status !== "PENDING_PAYMENT") {
      return res.status(400).json({
        success: false,
        message: "Lịch hẹn không ở trạng thái chờ thanh toán",
      });
    }

    // 6. Kiểm tra khung giờ còn được giữ không
    const slot = await TimeSlot.findById(appointment.timeSlotId);

    const now = new Date();

    const isStillHeld =
      slot &&
      slot.status === "LOCKED" &&
      slot.lockedByPatientId &&
      slot.lockedByPatientId.equals(patient._id) &&
      slot.lockedUntil &&
      slot.lockedUntil > now;

    // Nếu đã hết thời gian giữ chỗ
    if (!isStillHeld) {
      // Cập nhật khung giờ về AVAILABLE
      // nếu nó vẫn đang thuộc lượt giữ chỗ của bệnh nhân này
      if (
        slot &&
        slot.status === "LOCKED" &&
        slot.lockedByPatientId &&
        slot.lockedByPatientId.equals(patient._id)
      ) {
        slot.status = "AVAILABLE";
        slot.lockedUntil = null;
        slot.lockedByPatientId = null;

        await slot.save();
      }

      // Cập nhật lịch hẹn hết hạn
      appointment.status = "EXPIRED";
      await appointment.save();

      return res.status(400).json({
        success: false,
        message: "Đã hết thời gian giữ chỗ 5 phút",
      });
    }

    // 7. Kiểm tra giao dịch đang chờ có tồn tại không
    const existingPayment = await Payment.findOne({
      appointmentId: appointment._id,
      status: "PENDING",
    });

    if (existingPayment) {
      return res.status(200).json({
        success: true,
        message: "Giao dịch thanh toán đang chờ xử lý",
        paymentId: existingPayment._id,
        amount: Number(existingPayment.amount.toString()),
        status: existingPayment.status,
      });
    }

    // 8. Tạo giao dịch mới
    const payment = await Payment.create({
      appointmentId: appointment._id,
      amount: appointment.depositAmount,
      paymentMethod: "SIMULATED",
      status: "PENDING",
    });

    // 9. Trả kết quả về Frontend
    return res.status(201).json({
      success: true,
      message: "Tạo giao dịch thanh toán thành công",
      payment: {
        paymentId: payment._id,
        appointmentId: payment.appointmentId,
        amount: Number(payment.amount.toString()),
        paymentMethod: payment.paymentMethod,
        status: payment.status,
      },
    });
  } catch (error) {
    console.log("Create payment error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm tiếp nhận kết quả thanh toán
const receivePaymentResult = async (req, res) => {
  try {
    // 1. Lấy mã giao dịch và kết quả thanh toán
    const { paymentId } = req.params;
    // Lấy dữ liệu từ request body
    const { status, transactionCode } = req.body || {};

    // Kiểm tra nếu không nhận được status
    if (!status) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng gửi trạng thái thanh toán.",
      });
    }

    // 2. Kiểm tra mã giao dịch
    if (!mongoose.Types.ObjectId.isValid(paymentId)) {
      return res.status(400).json({
        success: false,
        message: "Mã thanh toán không hợp lệ",
      });
    }

    // Chỉ chấp nhận SUCCESS hoặc FAILED
    if (!["SUCCESS", "FAILED"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Trạng thái thanh toán không hợp lệ",
      });
    }

    // 3. Tìm bệnh nhân đang đăng nhập
    const patient = await Patient.findOne({
      userId: req.userId,
    });

    if (!patient) {
      return res.status(403).json({
        success: false,
        message: "Không tìm thấy hồ sơ bệnh nhân",
      });
    }

    // 4. Tìm giao dịch thanh toán
    const payment = await Payment.findById(paymentId);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy giao dịch",
      });
    }

    // 5. Tìm lịch hẹn thuộc giao dịch của bệnh nhân
    const appointment = await Appointment.findOne({
      _id: payment.appointmentId,
      patientId: patient._id,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy lịch hẹn",
      });
    }

    // Chỉ xử lý giao dịch đang chờ thanh toán
    if (
      payment.status !== "PENDING" ||
      appointment.status !== "PENDING_PAYMENT"
    ) {
      return res.status(409).json({
        success: false,
        message: "Giao dịch không còn ở trạng thái chờ thanh toán",
      });
    }

    // 6. Kiểm tra khung giờ đang được giữ
    const slot = await TimeSlot.findById(appointment.timeSlotId);

    const now = new Date();

    const isStillHeld =
      slot &&
      slot.status === "LOCKED" &&
      slot.lockedByPatientId &&
      slot.lockedByPatientId.equals(patient._id) &&
      slot.lockedUntil &&
      slot.lockedUntil > now;

    // 7. Nếu đã hết thời gian giữ chỗ
    if (!isStillHeld) {
      // Cập nhật giao dịch hết hạn
      payment.status = "EXPIRED";
      payment.transactionCode = transactionCode || "";
      await payment.save();

      // Cập nhật lịch hẹn hết hạn
      appointment.status = "EXPIRED";
      await appointment.save();

      // Chỉ giải phóng nếu khung giờ vẫn thuộc lượt giữ của bệnh nhân này
      if (
        slot &&
        slot.status === "LOCKED" &&
        slot.lockedByPatientId &&
        slot.lockedByPatientId.equals(patient._id)
      ) {
        slot.status = "AVAILABLE";
        slot.lockedUntil = null;
        slot.lockedByPatientId = null;

        await slot.save();
      }

      return res.status(400).json({
        success: false,
        message: "Đã hết thời gian giữ chỗ 5 phút",
      });
    }

    // Tạo mã giao dịch nếu chưa được cung cấp
    payment.transactionCode = transactionCode || `MOCK-${Date.now()}`;

    // 8. Xử lý trường hợp thanh toán thất bại
    if (status === "FAILED") {
      payment.status = "FAILED";
      await payment.save();

      // Lịch hẹn vẫn chờ thanh toán,
      // khung giờ vẫn được giữ nếu còn thời gian
      return res.status(200).json({
        success: true,
        message: "Thanh toán thất bại, bạn có thể thử lại",
        paymentStatus: "FAILED",
        appointmentStatus: "PENDING_PAYMENT",
        canRetry: true,
      });
    }

    // 9. Xử lý trường hợp thanh toán thành công
    // Cập nhật khung giờ nếu vẫn thuộc lượt giữ hợp lệ
    const bookedSlot = await TimeSlot.findOneAndUpdate(
      {
        _id: slot._id,
        status: "LOCKED",
        lockedByPatientId: patient._id,
        lockedUntil: { $gt: now },
      },
      {
        $set: {
          status: "BOOKED",
          lockedUntil: null,
          lockedByPatientId: null,
        },
      },
      { new: true },
    );

    // Nếu không thể xác nhận khung giờ
    if (!bookedSlot) {
      payment.status = "EXPIRED";
      await payment.save();

      appointment.status = "EXPIRED";
      await appointment.save();

      return res.status(409).json({
        success: false,
        message: "Khung giờ không còn khả dụng",
      });
    }

    // Cập nhật giao dịch thành công
    payment.status = "SUCCESS";
    payment.paidAt = now;
    await payment.save();

    // Xác nhận lịch hẹn
    appointment.status = "CONFIRMED";
    await appointment.save();

    // 10. Trả kết quả về Frontend
    return res.status(200).json({
      success: true,
      message: "Thanh toán thành công, lịch hẹn đã được xác nhận",
      paymentStatus: payment.status,
      appointmentStatus: appointment.status,
      slotStatus: bookedSlot.status,
    });
  } catch (error) {
    console.log("Payment result error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất các hàm để Route sử dụng
module.exports = {
  createPayment,
  receivePaymentResult,
};
