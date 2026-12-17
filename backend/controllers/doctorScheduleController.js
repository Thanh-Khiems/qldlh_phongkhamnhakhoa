const Doctor = require("../models/Doctor.js");
const DoctorSchedule = require("../models/DoctorSchedule.js");
const WorkScheduleRequest = require("../models/WorkScheduleRequest.js");

const TimeSlot = require("../models/TimeSlot.js");
const Appointment = require("../models/Appointment.js");

// Hàm lấy lịch làm việc của bác sĩ đang đăng nhập
const getMyDoctorSchedules = async (req, res) => {
  try {
    // 1. Tìm hồ sơ bác sĩ dựa vào tài khoản đang đăng nhập
    const doctor = await Doctor.findOne({
      userId: req.userId,
    });

    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: "Chỉ bác sĩ mới được xem lịch làm việc",
      });
    }

    // 2. Lấy danh sách lịch làm việc được phân công
    const schedules = await DoctorSchedule.find({
      doctorId: doctor._id,
    }).sort({
      workDate: 1,
      startTime: 1,
    });

    // 3. Trả kết quả
    return res.status(200).json({
      success: true,
      total: schedules.length,

      doctor: {
        doctorId: doctor._id,
        fullName: doctor.fullName,
        specialization: doctor.specialization,
      },

      schedules: schedules.map((item) => ({
        scheduleId: item._id,
        workDate: item.workDate,
        shift: item.shift,
        startTime: item.startTime,
        endTime: item.endTime,
        status: item.status,
      })),
    });
  } catch (error) {
    console.log("Get doctor schedules error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Lấy dữ liệu lịch dạng tuần/tháng cho bác sĩ đang đăng nhập
const getMyDoctorScheduleCalendar = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    // Kiểm tra định dạng ngày YYYY-MM-DD
    const parseDateKey = (value) => {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
      }

      const date = new Date(`${value}T00:00:00.000Z`);

      if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
      ) {
        return null;
      }

      return date;
    };

    const rangeStart = parseDateKey(startDate);
    const rangeEnd = parseDateKey(endDate);

    if (!rangeStart || !rangeEnd) {
      return res.status(400).json({
        success: false,
        message:
          "Vui lòng cung cấp startDate và endDate hợp lệ theo YYYY-MM-DD",
      });
    }

    if (rangeEnd < rangeStart) {
      return res.status(400).json({
        success: false,
        message: "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu",
      });
    }

    // Giới hạn khoảng tra cứu để tránh truy vấn quá lớn.
    const numberOfDays =
      Math.floor((rangeEnd.getTime() - rangeStart.getTime()) / 86400000) + 1;

    if (numberOfDays > 62) {
      return res.status(400).json({
        success: false,
        message: "Khoảng thời gian tra cứu không được vượt quá 62 ngày",
      });
    }

    const rangeEndExclusive = new Date(rangeEnd);
    rangeEndExclusive.setUTCDate(rangeEndExclusive.getUTCDate() + 1);

    // Xác định bác sĩ đang đăng nhập.
    const doctor = await Doctor.findOne({
      userId: req.userId,
    });

    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: "Chỉ bác sĩ mới được xem lịch làm việc",
      });
    }

    // Lấy lịch được phân công trong khoảng thời gian yêu cầu.
    const schedules = await DoctorSchedule.find({
      doctorId: doctor._id,
      workDate: {
        $gte: rangeStart,
        $lt: rangeEndExclusive,
      },
    }).sort({
      workDate: 1,
      startTime: 1,
    });

    const scheduleIds = schedules.map((schedule) => schedule._id);

    // Lấy các khung giờ thuộc những lịch trên.
    const slots = scheduleIds.length
      ? await TimeSlot.find({
          scheduleId: { $in: scheduleIds },
        }).sort({
          startTime: 1,
        })
      : [];

    const slotIds = slots.map((slot) => slot._id);

    // Chỉ lấy lịch hẹn còn giá trị trong quá trình vận hành.
    const activeAppointmentStatuses = [
      "PENDING_PAYMENT",
      "CONFIRMED",
      "COMPLETED",
      "NO_SHOW",
      "REVIEWED",
    ];

    const appointments = slotIds.length
      ? await Appointment.find({
          timeSlotId: { $in: slotIds },
          status: { $in: activeAppointmentStatuses },
        })
          .populate("patientId", "fullName phone")
          .populate("serviceId", "serviceName duration")
          .sort({ createdAt: -1 })
      : [];

    // Ghép lịch hẹn với khung giờ tương ứng.
    const appointmentBySlot = new Map();

    appointments.forEach((appointment) => {
      const slotId = appointment.timeSlotId?.toString();

      if (slotId && !appointmentBySlot.has(slotId)) {
        appointmentBySlot.set(slotId, appointment);
      }
    });

    const scheduleById = new Map(
      schedules.map((schedule) => [schedule._id.toString(), schedule]),
    );

    const slotsBySchedule = new Map();
    const now = new Date();

    slots.forEach((slot) => {
      const scheduleId = slot.scheduleId.toString();
      const schedule = scheduleById.get(scheduleId);
      const appointment = appointmentBySlot.get(slot._id.toString()) || null;

      let displayStatus = slot.status;

      // Khung giờ giữ chỗ đã hết hạn được hiển thị như khung giờ trống.
      // Không thay đổi dữ liệu trong MongoDB tại API đọc này.
      if (
        displayStatus === "LOCKED" &&
        slot.lockedUntil &&
        slot.lockedUntil <= now
      ) {
        displayStatus = "AVAILABLE";
      }

      // Lịch đã ngừng hoạt động thì các khung giờ chưa có lịch hẹn
      // được hiển thị là ngừng khai thác.
      if (!schedule?.status && !appointment) {
        displayStatus = "INACTIVE";
      }

      const slotData = {
        slotId: slot._id,
        startTime: slot.startTime,
        endTime: slot.endTime,
        status: displayStatus,
        lockedUntil: displayStatus === "LOCKED" ? slot.lockedUntil : null,

        appointment: appointment
          ? {
              appointmentId: appointment._id,
              status: appointment.status,
              note: appointment.note || "",

              patient: appointment.patientId
                ? {
                    fullName: appointment.patientId.fullName,
                    phone: appointment.patientId.phone || "",
                  }
                : null,

              service: appointment.serviceId
                ? {
                    serviceName: appointment.serviceId.serviceName,
                    duration: appointment.serviceId.duration,
                  }
                : null,
            }
          : null,
      };

      if (!slotsBySchedule.has(scheduleId)) {
        slotsBySchedule.set(scheduleId, []);
      }

      slotsBySchedule.get(scheduleId).push(slotData);
    });

    return res.status(200).json({
      success: true,

      doctor: {
        doctorId: doctor._id,
        fullName: doctor.fullName,
        specialization: doctor.specialization || "",
      },

      range: {
        startDate,
        endDate,
      },

      totalSchedules: schedules.length,

      schedules: schedules.map((schedule) => ({
        scheduleId: schedule._id,
        workDate: schedule.workDate,
        shift: schedule.shift,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        status: schedule.status,
        slots: slotsBySchedule.get(schedule._id.toString()) || [],
      })),
    });
  } catch (error) {
    console.log("Get doctor schedule calendar error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể tải lịch làm việc",
    });
  }
};

// Hàm gửi yêu cầu xin nghỉ hoặc đổi ca làm việc
const createWorkScheduleRequest = async (req, res) => {
  try {
    // 1. Lấy dữ liệu bác sĩ gửi lên
    const { requestType, shift, workDate, startTime, endTime, reason } =
      req.body || {};

    // 2. Kiểm tra thông tin bắt buộc
    if (
      typeof requestType !== "string" ||
      typeof shift !== "string" ||
      typeof workDate !== "string" ||
      typeof reason !== "string" ||
      !requestType.trim() ||
      !shift.trim() ||
      !workDate.trim() ||
      !reason.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập đầy đủ thông tin yêu cầu",
      });
    }

    // 3. Kiểm tra loại yêu cầu
    const normalizedType = requestType.trim().toUpperCase();

    if (!["LEAVE", "SHIFT_CHANGE"].includes(normalizedType)) {
      return res.status(400).json({
        success: false,
        message: "Loại yêu cầu không hợp lệ",
      });
    }

    // Chuẩn hóa ca làm việc
    const normalizedShift = shift.trim().toUpperCase();

    // 4. Kiểm tra ngày làm việc theo định dạng YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(workDate)) {
      return res.status(400).json({
        success: false,
        message: "Ngày làm việc phải có định dạng YYYY-MM-DD",
      });
    }

    const date = new Date(`${workDate}T00:00:00.000Z`);

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== workDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Ngày làm việc không hợp lệ",
      });
    }

    // 5. Không cho gửi yêu cầu cho ngày đã qua
    const todayParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const getTodayValue = (type) =>
      todayParts.find((item) => item.type === type).value;

    const todayVN = `${getTodayValue("year")}-${getTodayValue("month")}-${getTodayValue("day")}`;

    if (workDate < todayVN) {
      return res.status(400).json({
        success: false,
        message: "Không thể gửi yêu cầu cho ngày đã qua",
      });
    }

    // Xác định khoảng thời gian của ngày được chọn
    const nextDate = new Date(date);
    nextDate.setUTCDate(nextDate.getUTCDate() + 1);

    // 6. Tìm hồ sơ bác sĩ đang đăng nhập
    const doctor = await Doctor.findOne({
      userId: req.userId,
    });

    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: "Chỉ bác sĩ mới được gửi yêu cầu",
      });
    }

    // Điều kiện tìm lịch làm việc đang hoạt động
    const scheduleFilter = {
      doctorId: doctor._id,
      workDate: {
        $gte: date,
        $lt: nextDate,
      },
      status: true,
    };

    let schedule = null;

    // 7. Xác định lịch cần xử lý theo loại yêu cầu
    if (normalizedType === "LEAVE") {
      // Xin nghỉ: phải tìm đúng ca được phân công
      schedule = await DoctorSchedule.findOne({
        ...scheduleFilter,
        shift: normalizedShift,
      });

      if (!schedule) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy lịch làm việc thuộc ca muốn xin nghỉ",
        });
      }
    } else {
      // Đổi ca: hiện tại chỉ xử lý khi bác sĩ có đúng một
      // lịch đang hoạt động trong ngày được chọn
      const schedules = await DoctorSchedule.find(scheduleFilter).limit(2);

      if (schedules.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Bạn không có lịch làm việc trong ngày này",
        });
      }

      // Tránh chọn nhầm lịch nếu có nhiều ca trong cùng ngày
      if (schedules.length > 1) {
        return res.status(409).json({
          success: false,
          message:
            "Bác sĩ có nhiều lịch làm việc trong ngày này. Chưa thể xác định lịch cần đổi ca",
        });
      }

      schedule = schedules[0];
    }

    // 8. Xác định giờ làm việc của yêu cầu
    let requestStartTime;
    let requestEndTime;

    if (normalizedType === "LEAVE") {
      // Xin nghỉ: dùng giờ của lịch đã được phân công
      requestStartTime = schedule.startTime;
      requestEndTime = schedule.endTime;
    } else {
      // Đổi ca: bác sĩ phải nhập giờ làm việc mới
      if (
        typeof startTime !== "string" ||
        typeof endTime !== "string" ||
        !startTime.trim() ||
        !endTime.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng nhập giờ bắt đầu và giờ kết thúc của ca mới",
        });
      }

      requestStartTime = startTime.trim();
      requestEndTime = endTime.trim();
    }

    // 9. Kiểm tra định dạng và tính hợp lệ của giờ
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (
      !timePattern.test(requestStartTime) ||
      !timePattern.test(requestEndTime) ||
      requestStartTime >= requestEndTime
    ) {
      return res.status(400).json({
        success: false,
        message: "Thời gian làm việc không hợp lệ",
      });
    }

    // 10. Không cho gửi yêu cầu mới khi đã có yêu cầu chờ cùng ngày
    const existingRequest = await WorkScheduleRequest.findOne({
      doctorId: doctor._id,
      workDate: {
        $gte: date,
        $lt: nextDate,
      },
      status: "PENDING",
    });

    if (existingRequest) {
      return res.status(409).json({
        success: false,
        message: "Bạn đã có yêu cầu đang chờ xử lý trong ngày này",
      });
    }

    // 11. Tạo yêu cầu mới
    const request = await WorkScheduleRequest.create({
      doctorId: doctor._id,
      requestType: normalizedType,
      shift: normalizedShift,
      workDate: date,
      startTime: requestStartTime,
      endTime: requestEndTime,
      reason: reason.trim(),
      status: "PENDING",
    });

    // 12. Trả kết quả
    return res.status(201).json({
      success: true,
      message: "Đã gửi yêu cầu, vui lòng chờ Admin xử lý",
      request: {
        requestId: request._id,
        requestType: request.requestType,
        shift: request.shift,
        workDate: request.workDate,
        startTime: request.startTime,
        endTime: request.endTime,
        reason: request.reason,
        status: request.status,
      },
    });
  } catch (error) {
    console.log("Create work schedule request error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất các hàm để Routes sử dụng
module.exports = {
  getMyDoctorSchedules,
  getMyDoctorScheduleCalendar,
  createWorkScheduleRequest,
};
