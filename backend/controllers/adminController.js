const mongoose = require("mongoose");

// Lấy ngày hiện tại theo múi giờ Việt Nam (YYYY-MM-DD)
const getVietnamDateKey = (value = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const getPart = (type) => parts.find((item) => item.type === type).value;

  return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
};

const Appointment = require("../models/Appointment.js");
const TimeSlot = require("../models/TimeSlot.js");
const Payment = require("../models/Payment.js");
const Patient = require("../models/Patient.js");
const Doctor = require("../models/Doctor.js");
const Notification = require("../models/Notification.js");
const User = require("../models/User.js");
const Role = require("../models/Role.js");
const Service = require("../models/Service.js");
const bcrypt = require("bcryptjs");

// Model phục vụ quản lý lịch làm việc
const DoctorSchedule = require("../models/DoctorSchedule.js");
const WorkScheduleRequest = require("../models/WorkScheduleRequest.js");

// Hàm tạo thông báo khi Admin xử lý yêu cầu hủy lịch
const createCancellationNotification = async (appointment, decision) => {
  try {
    // 1. Tìm hồ sơ bệnh nhân liên quan đến lịch hẹn
    const patient = await Patient.findById(appointment.patientId).select(
      "userId",
    );

    if (!patient || !patient.userId) {
      throw new Error("Không tìm thấy tài khoản bệnh nhân");
    }

    // 2. Xác định nội dung thông báo
    const isApproved = decision === "APPROVED";

    // 3. Lưu thông báo vào MongoDB
    await Notification.create({
      userId: patient.userId,
      appointmentId: appointment._id,

      title: isApproved
        ? "Yêu cầu hủy lịch đã được chấp thuận"
        : "Yêu cầu hủy lịch bị từ chối",

      message: isApproved
        ? "Admin đã chấp thuận yêu cầu hủy lịch. Khoản tiền cọc được ghi nhận hoàn tiền mô phỏng."
        : "Admin đã từ chối yêu cầu hủy lịch. Lịch hẹn của bạn vẫn được giữ nguyên.",

      type: isApproved ? "CANCELLATION_APPROVED" : "CANCELLATION_REJECTED",

      isRead: false,
    });

    return true;
  } catch (error) {
    console.log("Create notification error:", error.message);
    return false;
  }
};

// Hàm lấy danh sách yêu cầu hủy lịch đang chờ Admin xử lý
const getCancellationRequests = async (req, res) => {
  try {
    // 1. Tìm các lịch hẹn đang chờ Admin xử lý
    const requests = await Appointment.find({
      status: "CONFIRMED",
      refundStatus: "PENDING",
      cancellationReason: {
        $exists: true,
        $ne: "",
      },
    })
      // 2. Lấy thông tin bệnh nhân
      .populate("patientId")

      // Lấy thông tin dịch vụ
      .populate("serviceId", "serviceName price duration")

      // Lấy thông tin khung giờ và bác sĩ
      .populate({
        path: "timeSlotId",
        select: "startTime endTime scheduleId",
        populate: {
          path: "scheduleId",
          select: "workDate doctorId",
          populate: {
            path: "doctorId",
            select: "fullName specialization",
          },
        },
      })
      .sort({ createdAt: 1 });

    // 3. Trả kết quả về Frontend
    return res.status(200).json({
      success: true,
      total: requests.length,

      requests: requests.map((item) => ({
        appointmentId: item._id,

        patient: item.patientId,

        service: item.serviceId
          ? {
              serviceName: item.serviceId.serviceName,
              price: Number(item.serviceId.price.toString()),
              duration: item.serviceId.duration,
            }
          : null,

        doctor: item.timeSlotId?.scheduleId?.doctorId
          ? {
              fullName: item.timeSlotId.scheduleId.doctorId.fullName,
              specialization:
                item.timeSlotId.scheduleId.doctorId.specialization,
            }
          : null,

        appointmentDate: item.appointmentDate,
        startTime: item.timeSlotId?.startTime,
        endTime: item.timeSlotId?.endTime,

        status: item.status,
        depositAmount: Number(item.depositAmount.toString()),
        refundStatus: item.refundStatus,
        cancellationReason: item.cancellationReason,
        createdAt: item.createdAt,
      })),
    });
  } catch (error) {
    console.log("Get cancellation requests error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm duyệt yêu cầu hủy lịch và hoàn tiền mô phỏng
const approveCancellationRequest = async (req, res) => {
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

    // 3. Tìm yêu cầu hủy đang chờ xử lý
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      status: "CONFIRMED",
      refundStatus: "PENDING",
      cancellationReason: {
        $exists: true,
        $ne: "",
      },
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy yêu cầu hủy đang chờ xử lý",
      });
    }

    // 4. Kiểm tra lịch hẹn đã thanh toán thành công chưa
    const payment = await Payment.findOne({
      appointmentId: appointment._id,
      status: "SUCCESS",
    });

    if (!payment) {
      return res.status(409).json({
        success: false,
        message: "Không tìm thấy giao dịch thanh toán thành công",
      });
    }

    // 5. Tìm khung giờ của lịch hẹn
    const slot = await TimeSlot.findById(appointment.timeSlotId);

    if (!slot) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy khung giờ khám",
      });
    }

    // Chỉ giải phóng khung giờ đang được đặt
    if (slot.status !== "BOOKED") {
      return res.status(409).json({
        success: false,
        message: "Khung giờ không ở trạng thái BOOKED",
      });
    }

    // 6. Cập nhật trạng thái lịch hẹn
    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        _id: appointmentId,
        status: "CONFIRMED",
        refundStatus: "PENDING",
      },
      {
        $set: {
          status: "CANCELLED",
          refundStatus: "APPROVED",
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!updatedAppointment) {
      return res.status(409).json({
        success: false,
        message: "Yêu cầu hủy lịch đã được xử lý",
      });
    }

    // 7. Giải phóng khung giờ để bệnh nhân khác có thể đặt
    const updatedSlot = await TimeSlot.findOneAndUpdate(
      {
        _id: slot._id,
        status: "BOOKED",
      },
      {
        $set: {
          status: "AVAILABLE",
          lockedUntil: null,
          lockedByPatientId: null,
        },
      },
      {
        new: true,
      },
    );

    // Nếu không giải phóng được khung giờ thì khôi phục trạng thái lịch hẹn
    if (!updatedSlot) {
      await Appointment.findOneAndUpdate(
        {
          _id: appointmentId,
          status: "CANCELLED",
          refundStatus: "APPROVED",
        },
        {
          $set: {
            status: "CONFIRMED",
            refundStatus: "PENDING",
          },
        },
      );

      return res.status(409).json({
        success: false,
        message: "Không thể giải phóng khung giờ, vui lòng thử lại",
      });
    }

    // Tạo thông báo cho bệnh nhân
    const notificationCreated = await createCancellationNotification(
      updatedAppointment,
      "APPROVED",
    );

    // 8. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Đã duyệt hủy lịch và ghi nhận hoàn tiền mô phỏng",

      // Kiểm tra việc tạo thông báo có thành công không
      notificationCreated: notificationCreated,

      appointment: {
        appointmentId: updatedAppointment._id,
        status: updatedAppointment.status,
        refundStatus: updatedAppointment.refundStatus,
      },
      timeSlot: {
        timeSlotId: updatedSlot._id,
        status: updatedSlot.status,
      },
    });
  } catch (error) {
    console.log("Approve cancellation error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm từ chối yêu cầu hủy lịch
const rejectCancellationRequest = async (req, res) => {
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

    // 3. Tìm và cập nhật yêu cầu hủy đang chờ xử lý
    const appointment = await Appointment.findOneAndUpdate(
      {
        _id: appointmentId,
        status: "CONFIRMED",
        refundStatus: "PENDING",
        cancellationReason: {
          $exists: true,
          $ne: "",
        },
      },
      {
        $set: {
          refundStatus: "REJECTED",
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    // 4. Kiểm tra kết quả
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy yêu cầu hủy đang chờ xử lý",
      });
    }

    // Tạo thông báo cho bệnh nhân
    const notificationCreated = await createCancellationNotification(
      appointment,
      "REJECTED",
    );

    // 5. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Đã từ chối yêu cầu hủy lịch",

      // Kiểm tra việc tạo thông báo có thành công không
      notificationCreated: notificationCreated,

      appointment: {
        appointmentId: appointment._id,
        status: appointment.status,
        refundStatus: appointment.refundStatus,
      },
    });
  } catch (error) {
    console.log("Reject cancellation error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Admin lấy danh sách yêu cầu xin nghỉ và đổi ca
const getWorkScheduleRequests = async (req, res) => {
  try {
    const today = getVietnamDateKey();
    console.log(
      "[ADMIN WORK SCHEDULE REQUESTS]",
      "UTC:",
      new Date().toISOString(),
      "| Ngày Việt Nam:",
      today,
    );

    // Lấy các yêu cầu đang chờ xử lý
    const requests = await WorkScheduleRequest.find({
      status: "PENDING",
    }).populate("doctorId", "fullName specialization");

    // Sắp xếp yêu cầu sắp đến ngày làm việc lên trước
    requests.sort((a, b) => {
      const dateA = new Date(a.workDate).toISOString().slice(0, 10);
      const dateB = new Date(b.workDate).toISOString().slice(0, 10);

      const overdueA = dateA < today;
      const overdueB = dateB < today;

      // Yêu cầu chưa quá hạn được ưu tiên
      if (overdueA !== overdueB) {
        return overdueA ? 1 : -1;
      }

      // Yêu cầu sắp đến ngày làm việc được xếp trước
      if (!overdueA) {
        return dateA.localeCompare(dateB);
      }

      // Yêu cầu quá hạn: ngày quá hạn gần nhất hiển thị trước
      return dateB.localeCompare(dateA);
    });

    return res.status(200).json({
      success: true,
      total: requests.length,

      requests: requests.map((item) => {
        const workDateKey = new Date(item.workDate).toISOString().slice(0, 10);

        const daysUntilWorkDate = Math.round(
          (Date.parse(`${workDateKey}T00:00:00.000Z`) -
            Date.parse(`${today}T00:00:00.000Z`)) /
            86400000,
        );

        return {
          requestId: item._id,

          doctor: item.doctorId
            ? {
                doctorId: item.doctorId._id,
                fullName: item.doctorId.fullName,
                specialization: item.doctorId.specialization,
              }
            : null,

          requestType: item.requestType,
          shift: item.shift,
          workDate: item.workDate,
          startTime: item.startTime,
          endTime: item.endTime,
          reason: item.reason,
          status: item.status,
          createdAt: item.createdAt,

          // Thông tin giúp Admin ưu tiên xử lý
          isOverdue: workDateKey < today,
          daysUntilWorkDate,
        };
      }),
    });
  } catch (error) {
    console.log("Get work schedule requests error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi tải yêu cầu lịch làm việc",
    });
  }
};

// Hàm Admin duyệt yêu cầu xin nghỉ hoặc đổi ca
const approveWorkScheduleRequest = async (req, res) => {
  try {
    // 1. Lấy mã yêu cầu từ URL
    const { requestId } = req.params;

    // 2. Kiểm tra mã yêu cầu
    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Mã yêu cầu không hợp lệ",
      });
    }

    // 3. Tìm yêu cầu đang chờ xử lý
    const request = await WorkScheduleRequest.findOne({
      _id: requestId,
      status: "PENDING",
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy yêu cầu đang chờ xử lý",
      });
    }

    // Không cho phép duyệt hồi tố khi ngày làm việc đã qua
    const requestWorkDate = new Date(request.workDate)
      .toISOString()
      .slice(0, 10);

    const todayVN = getVietnamDateKey();

    if (requestWorkDate < todayVN) {
      return res.status(409).json({
        success: false,
        message:
          "Ngày làm việc đã qua. Không thể duyệt hồi tố yêu cầu này. Admin có thể từ chối để đóng yêu cầu.",
      });
    }

    // 4. Xác định ngày làm việc của yêu cầu
    const startDate = new Date(request.workDate);
    startDate.setUTCHours(0, 0, 0, 0);

    const endDate = new Date(startDate);
    endDate.setUTCDate(endDate.getUTCDate() + 1);

    // 5. Tìm lịch làm việc cần xử lý
    const scheduleFilter = {
      doctorId: request.doctorId,
      workDate: {
        $gte: startDate,
        $lt: endDate,
      },
      status: true,
    };

    let schedule = null;

    if (request.requestType === "LEAVE") {
      // Xin nghỉ: tìm lịch theo bác sĩ, ngày và ca
      // Không giới hạn status vì lịch có thể đã được Admin ngừng trước đó
      const schedules = await DoctorSchedule.find({
        doctorId: request.doctorId,
        workDate: {
          $gte: startDate,
          $lt: endDate,
        },
        shift: request.shift,
      }).limit(2);

      if (schedules.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy lịch làm việc thuộc ca xin nghỉ",
        });
      }

      if (schedules.length > 1) {
        return res.status(409).json({
          success: false,
          message:
            "Có nhiều lịch làm việc trùng ca trong ngày, không thể xác định lịch cần xử lý",
        });
      }

      schedule = schedules[0];
    } else if (request.requestType === "SHIFT_CHANGE") {
      // Đổi ca: tìm lịch hiện tại của bác sĩ trong ngày
      const schedules = await DoctorSchedule.find(scheduleFilter).limit(2);

      if (schedules.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy lịch làm việc đang hoạt động",
        });
      }

      if (schedules.length > 1) {
        return res.status(409).json({
          success: false,
          message:
            "Bác sĩ có nhiều lịch làm việc trong ngày, không thể xác định lịch cần đổi",
        });
      }

      schedule = schedules[0];
    } else {
      return res.status(400).json({
        success: false,
        message: "Loại yêu cầu không hợp lệ",
      });
    }

    // 6. Giải phóng các khung giờ LOCKED đã hết hạn
    const now = new Date();

    await TimeSlot.updateMany(
      {
        scheduleId: schedule._id,
        status: "LOCKED",
        lockedUntil: { $lte: now },
      },
      {
        $set: {
          status: "AVAILABLE",
          lockedUntil: null,
          lockedByPatientId: null,
        },
      },
    );

    // 7. Kiểm tra các khung giờ còn lại
    const slots = await TimeSlot.find({
      scheduleId: schedule._id,
    });

    // Không cho duyệt nếu có bệnh nhân đang giữ hoặc đã đặt lịch
    const busySlot = slots.find((slot) => {
      if (slot.status === "BOOKED") {
        return true;
      }

      if (slot.status === "LOCKED") {
        return !slot.lockedUntil || slot.lockedUntil > now;
      }

      return false;
    });

    if (busySlot) {
      return res.status(409).json({
        success: false,
        message: "Lịch có khung giờ đang được giữ hoặc đã đặt, không thể duyệt",
      });
    }

    // 8. Xử lý theo loại yêu cầu
    if (request.requestType === "LEAVE") {
      // Vô hiệu hóa tất cả khung giờ cũ
      await TimeSlot.updateMany(
        {
          scheduleId: schedule._id,
        },
        {
          $set: {
            status: "INACTIVE",
            lockedUntil: null,
            lockedByPatientId: null,
          },
        },
      );

      // Vô hiệu hóa lịch làm việc
      schedule.status = false;
      await schedule.save();
    } else if (request.requestType === "SHIFT_CHANGE") {
      // Lấy giờ làm việc mới được đề xuất
      const startTime = request.startTime;
      const endTime = request.endTime;

      // Kiểm tra định dạng giờ
      const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

      if (!timePattern.test(startTime) || !timePattern.test(endTime)) {
        return res.status(400).json({
          success: false,
          message: "Giờ làm việc mới không hợp lệ",
        });
      }

      // Chuyển giờ thành số phút để tính thời lượng
      const toMinutes = (time) => {
        const [hour, minute] = time.split(":").map(Number);
        return hour * 60 + minute;
      };

      const startMinutes = toMinutes(startTime);
      const endMinutes = toMinutes(endTime);

      const duration = endMinutes - startMinutes;

      // Mỗi khung giờ phải dài 30 phút
      if (duration < 30 || duration % 30 !== 0) {
        return res.status(400).json({
          success: false,
          message: "Thời gian làm việc phải chia hết cho khung 30 phút",
        });
      }

      // Tạo danh sách khung giờ mới
      const newSlots = [];

      for (let current = startMinutes; current < endMinutes; current += 30) {
        const next = current + 30;

        const formatTime = (minutes) => {
          const hour = Math.floor(minutes / 60);
          const minute = minutes % 60;

          return (
            String(hour).padStart(2, "0") +
            ":" +
            String(minute).padStart(2, "0")
          );
        };

        newSlots.push({
          scheduleId: schedule._id,
          startTime: formatTime(current),
          endTime: formatTime(next),
          status: "AVAILABLE",
        });
      }

      // Vô hiệu hóa các khung giờ cũ
      await TimeSlot.updateMany(
        {
          scheduleId: schedule._id,
        },
        {
          $set: {
            status: "INACTIVE",
            lockedUntil: null,
            lockedByPatientId: null,
          },
        },
      );

      // Cập nhật lịch làm việc theo yêu cầu mới
      schedule.shift = request.shift;
      schedule.startTime = startTime;
      schedule.endTime = endTime;

      await schedule.save();

      // Tạo các khung giờ mới, mỗi khung 30 phút
      await TimeSlot.insertMany(newSlots);
    } else {
      return res.status(400).json({
        success: false,
        message: "Loại yêu cầu không hợp lệ",
      });
    }

    // 9. Cập nhật trạng thái yêu cầu đã được duyệt
    const updatedRequest = await WorkScheduleRequest.findOneAndUpdate(
      {
        _id: requestId,
        status: "PENDING",
      },
      {
        $set: {
          status: "APPROVED",
          processedByUserId: req.userId,
          reviewedAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    // Kiểm tra yêu cầu đã được cập nhật thành công chưa
    if (!updatedRequest) {
      return res.status(409).json({
        success: false,
        message: "Yêu cầu đã được xử lý trước đó",
      });
    }

    // Tạo thông báo cho bác sĩ
    const notificationCreated = await createWorkScheduleNotification(
      updatedRequest,
      "APPROVED",
    );

    // 10. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Đã duyệt yêu cầu lịch làm việc",
      notificationCreated: notificationCreated,
      request: {
        requestId: updatedRequest._id,
        requestType: updatedRequest.requestType,
        status: updatedRequest.status,
      },
      schedule: {
        scheduleId: schedule._id,
        shift: schedule.shift,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        status: schedule.status,
      },
    });
  } catch (error) {
    console.log("Approve work schedule request error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm Admin từ chối yêu cầu xin nghỉ hoặc đổi ca
const rejectWorkScheduleRequest = async (req, res) => {
  try {
    // 1. Lấy mã yêu cầu từ URL
    const { requestId } = req.params;

    // 2. Kiểm tra mã yêu cầu
    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Mã yêu cầu không hợp lệ",
      });
    }

    // 3. Tìm và cập nhật yêu cầu đang chờ xử lý
    const request = await WorkScheduleRequest.findOneAndUpdate(
      {
        _id: requestId,
        status: "PENDING",
      },
      {
        $set: {
          status: "REJECTED",
          processedByUserId: req.userId,
          reviewedAt: new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
      },
    );

    // 4. Kiểm tra yêu cầu
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy yêu cầu đang chờ xử lý",
      });
    }

    // Tạo thông báo cho bác sĩ
    const notificationCreated = await createWorkScheduleNotification(
      request,
      "REJECTED",
    );

    // 5. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Đã từ chối yêu cầu lịch làm việc",

      // Kiểm tra việc tạo thông báo có thành công không
      notificationCreated: notificationCreated,

      request: {
        requestId: request._id,
        requestType: request.requestType,
        status: request.status,
        reviewedAt: request.reviewedAt,
      },
    });
  } catch (error) {
    console.log("Reject work schedule request error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm tạo thông báo khi Admin xử lý yêu cầu lịch làm việc
const createWorkScheduleNotification = async (request, decision) => {
  try {
    // 1. Tìm hồ sơ bác sĩ gửi yêu cầu
    const doctor = await Doctor.findById(request.doctorId).select("userId");

    if (!doctor || !doctor.userId) {
      throw new Error("Không tìm thấy tài khoản bác sĩ");
    }

    // 2. Xác định nội dung thông báo
    const isApproved = decision === "APPROVED";

    // 3. Lưu thông báo vào MongoDB
    await Notification.create({
      userId: doctor.userId,
      appointmentId: null,

      title: isApproved
        ? "Yêu cầu lịch làm việc đã được chấp thuận"
        : "Yêu cầu lịch làm việc bị từ chối",

      message: isApproved
        ? "Admin đã chấp thuận yêu cầu xin nghỉ hoặc đổi ca làm việc của bạn."
        : "Admin đã từ chối yêu cầu xin nghỉ hoặc đổi ca làm việc. Lịch làm việc hiện tại được giữ nguyên.",

      type: isApproved ? "WORK_SCHEDULE_APPROVED" : "WORK_SCHEDULE_REJECTED",

      isRead: false,
    });

    return true;
  } catch (error) {
    console.log("Create work schedule notification error:", error.message);
    return false;
  }
};

// ==========================================
// QUẢN LÝ TÀI KHOẢN
// ==========================================

// Hàm lấy danh sách tài khoản
const getAccounts = async (req, res) => {
  try {
    // 1. Lấy tài khoản và vai trò, không lấy mật khẩu
    const users = await User.find()
      .select("-password")
      .populate("roleId", "roleName")
      .sort({ createdAt: -1 });

    // 2. Lấy hồ sơ bệnh nhân và bác sĩ tương ứng
    const userIds = users.map((user) => user._id);

    const [patients, doctors] = await Promise.all([
      Patient.find({ userId: { $in: userIds } }).select(
        "userId fullName phone dateOfBirth gender address",
      ),
      Doctor.find({ userId: { $in: userIds } }).select(
        "userId fullName phone specialization qualification experienceYears",
      ),
    ]);

    // 3. Tạo Map để tìm hồ sơ theo mã tài khoản
    const patientMap = new Map(
      patients.map((patient) => [patient.userId.toString(), patient]),
    );

    const doctorMap = new Map(
      doctors.map((doctor) => [doctor.userId.toString(), doctor]),
    );

    // 4. Kết hợp thông tin tài khoản và hồ sơ
    const accounts = users.map((user) => {
      const userId = user._id.toString();

      const patient = patientMap.get(userId);
      const doctor = doctorMap.get(userId);
      const profile = doctor || patient;

      return {
        userId: user._id,
        email: user.email,
        fullName: profile?.fullName || "Chưa cập nhật",
        phone: profile?.phone || "",
        roleName: user.roleId?.roleName || "unknown",
        isActive: user.isActive,
        createdAt: user.createdAt,

        specialization: doctor?.specialization || "",
        qualification: doctor?.qualification || "",
        experienceYears: doctor?.experienceYears ?? 0,

        dateOfBirth: patient?.dateOfBirth || null,
        gender: patient?.gender || "",
        address: patient?.address || "",
      };
    });

    return res.status(200).json({
      success: true,
      total: accounts.length,
      accounts,
    });
  } catch (error) {
    console.log("Get accounts error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm Admin tạo tài khoản bác sĩ
const createDoctorAccount = async (req, res) => {
  let newUser = null;

  try {
    // 1. Nhận thông tin từ Frontend
    const {
      email,
      password,
      fullName,
      phone,
      specialization,
      qualification,
      experienceYears,
    } = req.body;

    // 2. Kiểm tra thông tin bắt buộc
    if (!email || !password || !fullName) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập email, mật khẩu và họ tên bác sĩ",
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedName = String(fullName).trim();

    // 3. Kiểm tra định dạng email
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Email không hợp lệ",
      });
    }

    // 4. Kiểm tra mật khẩu tối thiểu 8 ký tự
    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu phải có ít nhất 8 ký tự",
      });
    }

    if (!normalizedName) {
      return res.status(400).json({
        success: false,
        message: "Họ tên bác sĩ không được để trống",
      });
    }

    // 5. Kiểm tra số năm kinh nghiệm
    const years = Number(experienceYears ?? 0);

    if (!Number.isFinite(years) || years < 0) {
      return res.status(400).json({
        success: false,
        message: "Số năm kinh nghiệm không hợp lệ",
      });
    }

    // 6. Kiểm tra email đã được sử dụng chưa
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email đã tồn tại trong hệ thống",
      });
    }

    // 7. Tìm vai trò doctor trong Collection roles
    const doctorRole = await Role.findOne({
      roleName: "doctor",
    });

    if (!doctorRole) {
      return res.status(500).json({
        success: false,
        message: "Chưa cấu hình vai trò bác sĩ trong hệ thống",
      });
    }

    // 8. Mã hóa mật khẩu
    const hashedPassword = await bcrypt.hash(password, 10);

    // 9. Tạo tài khoản và tự động gán quyền doctor
    newUser = await User.create({
      email: normalizedEmail,
      password: hashedPassword,
      roleId: doctorRole._id,
    });

    // 10. Tạo hồ sơ bác sĩ liên kết với tài khoản
    const newDoctor = await Doctor.create({
      userId: newUser._id,
      fullName: normalizedName,
      phone: phone ? String(phone).trim() : "",
      specialization: specialization ? String(specialization).trim() : "",
      qualification: qualification ? String(qualification).trim() : "",
      experienceYears: years,
    });

    // 11. Trả kết quả thành công
    return res.status(201).json({
      success: true,
      message: "Tạo tài khoản bác sĩ thành công",
      account: {
        userId: newUser._id,
        email: newUser.email,
        roleName: "doctor",
      },
      doctor: {
        doctorId: newDoctor._id,
        fullName: newDoctor.fullName,
        phone: newDoctor.phone,
        specialization: newDoctor.specialization,
        qualification: newDoctor.qualification,
        experienceYears: newDoctor.experienceYears,
      },
    });
  } catch (error) {
    console.log("Create doctor account error:", error.message);

    // Nếu tạo hồ sơ bác sĩ thất bại, xóa tài khoản vừa tạo
    if (newUser) {
      await User.findByIdAndDelete(newUser._id).catch((cleanupError) => {
        console.log("Rollback user error:", cleanupError.message);
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email hoặc thông tin tài khoản đã tồn tại",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// ==========================================
// CẬP NHẬT TÀI KHOẢN VÀ HỒ SƠ
// ==========================================

const updateAccount = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Mã tài khoản không hợp lệ",
      });
    }

    const user = await User.findById(userId).populate("roleId", "roleName");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản",
      });
    }

    const roleName = user.roleId?.roleName;

    // Không chỉnh sửa tài khoản quản trị tại màn hình này.
    if (roleName === "admin") {
      return res.status(403).json({
        success: false,
        message: "Không thể chỉnh sửa tài khoản quản trị",
      });
    }

    if (!["patient", "doctor"].includes(roleName)) {
      return res.status(400).json({
        success: false,
        message: "Vai trò tài khoản không hợp lệ",
      });
    }

    const {
      email,
      password,
      fullName,
      phone,
      specialization,
      qualification,
      experienceYears,
      dateOfBirth,
      gender,
      address,
    } = req.body || {};

    // Kiểm tra email
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Email không hợp lệ",
      });
    }

    const existingUser = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: user._id },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email đã được sử dụng bởi tài khoản khác",
      });
    }

    const normalizedName = typeof fullName === "string" ? fullName.trim() : "";

    if (!normalizedName) {
      return res.status(400).json({
        success: false,
        message: "Họ và tên không được để trống",
      });
    }

    if (password && (typeof password !== "string" || password.length < 8)) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới phải có ít nhất 8 ký tự",
      });
    }

    // Cập nhật hồ sơ theo vai trò
    let profile;

    if (roleName === "patient") {
      profile = await Patient.findOne({ userId: user._id });

      if (!profile) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy hồ sơ bệnh nhân liên kết",
        });
      }

      let parsedDateOfBirth = null;

      if (dateOfBirth) {
        parsedDateOfBirth = new Date(dateOfBirth);

        if (Number.isNaN(parsedDateOfBirth.getTime())) {
          return res.status(400).json({
            success: false,
            message: "Ngày sinh không hợp lệ",
          });
        }
      }

      profile.fullName = normalizedName;
      profile.phone = String(phone || "").trim();
      profile.dateOfBirth = parsedDateOfBirth;
      profile.gender = String(gender || "").trim();
      profile.address = String(address || "").trim();

      await profile.save();
    }

    if (roleName === "doctor") {
      profile = await Doctor.findOne({ userId: user._id });

      if (!profile) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy hồ sơ bác sĩ liên kết",
        });
      }

      const years = Number(experienceYears ?? 0);

      if (!Number.isFinite(years) || years < 0) {
        return res.status(400).json({
          success: false,
          message: "Số năm kinh nghiệm không hợp lệ",
        });
      }

      profile.fullName = normalizedName;
      profile.phone = String(phone || "").trim();
      profile.specialization = String(specialization || "").trim();
      profile.qualification = String(qualification || "").trim();
      profile.experienceYears = years;

      await profile.save();
    }

    // Cập nhật email và mật khẩu nếu có nhập mật khẩu mới
    user.email = normalizedEmail;

    if (password) {
      user.password = await bcrypt.hash(password, 10);
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Cập nhật tài khoản thành công",
    });
  } catch (error) {
    console.log("Update account error:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email đã tồn tại trong hệ thống",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật tài khoản",
    });
  }
};

// ==========================================
// KHÓA / MỞ KHÓA TÀI KHOẢN
// ==========================================

const updateAccountStatus = async (req, res) => {
  try {
    const { userId } = req.params;
    const { isActive } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Mã tài khoản không hợp lệ",
      });
    }

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Trạng thái tài khoản không hợp lệ",
      });
    }

    const user = await User.findById(userId).populate("roleId", "roleName");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản",
      });
    }

    if (user.roleId?.roleName === "admin") {
      return res.status(403).json({
        success: false,
        message: "Không thể khóa hoặc mở khóa tài khoản quản trị",
      });
    }

    user.isActive = isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: isActive ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản",
      account: {
        userId: user._id,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.log("Update account status error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể cập nhật trạng thái tài khoản",
    });
  }
};

// ==========================================
// XÓA TÀI KHOẢN AN TOÀN
// ==========================================

const deleteAccount = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Mã tài khoản không hợp lệ",
      });
    }

    // Không cho phép Admin tự xóa tài khoản đang đăng nhập
    if (String(req.userId) === String(userId)) {
      return res.status(403).json({
        success: false,
        message: "Không thể xóa tài khoản đang đăng nhập",
      });
    }

    const user = await User.findById(userId).populate("roleId", "roleName");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản",
      });
    }

    const roleName = user.roleId?.roleName;

    // Bảo vệ tài khoản Admin
    if (roleName === "admin") {
      return res.status(403).json({
        success: false,
        message: "Không thể xóa tài khoản quản trị",
      });
    }

    // Kiểm tra dữ liệu liên quan trước khi xóa
    if (roleName === "patient") {
      const patient = await Patient.findOne({
        userId: user._id,
      });

      if (!patient) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy hồ sơ bệnh nhân liên kết",
        });
      }

      const appointmentCount = await Appointment.countDocuments({
        patientId: patient._id,
      });

      if (appointmentCount > 0) {
        return res.status(409).json({
          success: false,
          message:
            "Không thể xóa bệnh nhân vì tài khoản đã có lịch sử khám. Bạn có thể khóa tài khoản thay thế.",
        });
      }

      // Chỉ xóa hồ sơ khi chưa có lịch hẹn liên quan
      await Patient.deleteOne({ _id: patient._id });
    } else if (roleName === "doctor") {
      const doctor = await Doctor.findOne({
        userId: user._id,
      });

      if (!doctor) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy hồ sơ bác sĩ liên kết",
        });
      }

      const [scheduleCount, requestCount] = await Promise.all([
        DoctorSchedule.countDocuments({
          doctorId: doctor._id,
        }),
        WorkScheduleRequest.countDocuments({
          doctorId: doctor._id,
        }),
      ]);

      if (scheduleCount > 0 || requestCount > 0) {
        return res.status(409).json({
          success: false,
          message:
            "Không thể xóa bác sĩ vì đã có lịch làm việc hoặc lịch sử yêu cầu. Bạn có thể khóa tài khoản thay thế.",
        });
      }

      await Doctor.deleteOne({ _id: doctor._id });
    } else {
      return res.status(400).json({
        success: false,
        message: "Không hỗ trợ xóa tài khoản thuộc vai trò này",
      });
    }

    // Xóa thông báo cá nhân sau khi đã kiểm tra an toàn
    await Notification.deleteMany({
      userId: user._id,
    });

    // Xóa tài khoản đăng nhập cuối cùng
    await User.deleteOne({
      _id: user._id,
    });

    return res.status(200).json({
      success: true,
      message: "Đã xóa tài khoản thành công",
    });
  } catch (error) {
    console.log("Delete account error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể xóa tài khoản",
    });
  }
};

// ==========================================
// THỐNG KÊ TỔNG QUAN ADMIN
// ==========================================

// Hàm lấy dữ liệu thống kê Dashboard
const getDashboardStats = async (req, res) => {
  try {
    // 1. Đếm số lượng tài khoản theo từng vai trò
    const roles = await Role.find({
      roleName: { $in: ["patient", "doctor", "admin"] },
    });

    const accountStats = {
      total: await User.countDocuments(),
      patient: 0,
      doctor: 0,
      admin: 0,
    };

    // Đếm tài khoản tương ứng với mỗi vai trò
    const roleCounts = await Promise.all(
      roles.map(async (role) => {
        const count = await User.countDocuments({
          roleId: role._id,
        });

        return {
          roleName: role.roleName,
          count,
        };
      }),
    );

    roleCounts.forEach((item) => {
      accountStats[item.roleName] = item.count;
    });

    // 2. Thống kê dịch vụ
    const [totalServices, activeServices] = await Promise.all([
      Service.countDocuments(),
      Service.countDocuments({ isActive: true }),
    ]);

    const serviceStats = {
      total: totalServices,
      active: activeServices,
      inactive: totalServices - activeServices,
    };

    // 3. Thống kê lịch hẹn theo trạng thái
    const [
      totalAppointments,
      pendingPayment,
      confirmed,
      completed,
      reviewed,
      cancelled,
      expired,
      noShow,
    ] = await Promise.all([
      Appointment.countDocuments(),
      Appointment.countDocuments({ status: "PENDING_PAYMENT" }),
      Appointment.countDocuments({ status: "CONFIRMED" }),
      Appointment.countDocuments({ status: "COMPLETED" }),
      Appointment.countDocuments({ status: "REVIEWED" }),
      Appointment.countDocuments({ status: "CANCELLED" }),
      Appointment.countDocuments({ status: "EXPIRED" }),
      Appointment.countDocuments({ status: "NO_SHOW" }),
    ]);

    const appointmentStats = {
      total: totalAppointments,
      pendingPayment,
      confirmed,
      completed,
      reviewed,
      cancelled,
      expired,
      noShow,
    };

    // 4. Thống kê thanh toán thành công
    const paymentResult = await Payment.aggregate([
      {
        $match: {
          status: "SUCCESS",
        },
      },
      {
        $group: {
          _id: null,
          totalTransactions: { $sum: 1 },
          totalAmount: { $sum: "$amount" },
        },
      },
    ]);

    const paymentStats = {
      successfulTransactions: paymentResult[0]?.totalTransactions || 0,

      totalSuccessfulAmount: Number(
        paymentResult[0]?.totalAmount?.toString() || 0,
      ),
    };

    // 5. Đếm yêu cầu hủy lịch đang chờ xử lý
    const pendingCancellationRequests = await Appointment.countDocuments({
      status: "CONFIRMED",
      refundStatus: "PENDING",
      cancellationReason: {
        $exists: true,
        $ne: "",
      },
    });

    // 6. Đếm yêu cầu đổi ca / xin nghỉ đang chờ
    const pendingWorkScheduleRequests =
      await WorkScheduleRequest.countDocuments({
        status: "PENDING",
      });

    const pendingRequestStats = {
      cancellation: pendingCancellationRequests,
      workSchedule: pendingWorkScheduleRequests,
    };

    // 7. Lấy 5 lịch hẹn mới nhất
    const recentAppointments = await Appointment.find()
      .populate("patientId", "fullName phone")
      .populate("serviceId", "serviceName")
      .populate({
        path: "timeSlotId",
        select: "startTime endTime scheduleId",
        populate: {
          path: "scheduleId",
          select: "doctorId",
          populate: {
            path: "doctorId",
            select: "fullName",
          },
        },
      })
      .sort({ createdAt: -1 })
      .limit(5);

    // 8. Chuẩn hóa dữ liệu lịch hẹn để trả về Frontend
    const recentAppointmentList = recentAppointments.map((item) => ({
      appointmentId: item._id,

      patientName: item.patientId?.fullName || "Không xác định",

      patientPhone: item.patientId?.phone || "",

      serviceName: item.serviceId?.serviceName || "Không xác định",

      doctorName:
        item.timeSlotId?.scheduleId?.doctorId?.fullName || "Chưa phân công",

      appointmentDate: item.appointmentDate,

      startTime: item.timeSlotId?.startTime || "",
      endTime: item.timeSlotId?.endTime || "",

      status: item.status,

      createdAt: item.createdAt,
    }));

    // 9. Trả kết quả thống kê
    return res.status(200).json({
      success: true,
      stats: {
        accounts: accountStats,
        services: serviceStats,
        appointments: appointmentStats,
        payments: paymentStats,
        pendingRequests: pendingRequestStats,
      },
      recentAppointments: recentAppointmentList,
    });
  } catch (error) {
    console.log("Get dashboard stats error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất hàm để adminRoutes.js sử dụng
module.exports = {
  // Quản lý yêu cầu hủy lịch
  getCancellationRequests,
  approveCancellationRequest,
  rejectCancellationRequest,

  // Thông báo
  //createCancellationNotification,
  createWorkScheduleNotification,

  // Quản lý yêu cầu lịch làm việc bác sĩ
  getWorkScheduleRequests,
  approveWorkScheduleRequest,
  rejectWorkScheduleRequest,

  // Quản lý tài khoản
  getAccounts,
  createDoctorAccount,
  updateAccount,
  updateAccountStatus,
  deleteAccount,

  // Thống kê Dashboard
  getDashboardStats,
};
