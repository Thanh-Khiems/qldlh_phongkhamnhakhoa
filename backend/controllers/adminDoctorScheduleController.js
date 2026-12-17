// Controller quản lý lịch làm việc bác sĩ dành cho Admin
const mongoose = require("mongoose");
const Appointment = require("../models/Appointment.js");
const TimeSlot = require("../models/TimeSlot.js");
const Doctor = require("../models/Doctor.js");
const DoctorSchedule = require("../models/DoctorSchedule.js");
const User = require("../models/User.js");

// ==========================================
// QUẢN LÝ LỊCH LÀM VIỆC BÁC SĨ (ADMIN)
// ==========================================

// Lấy ngày hiện tại theo múi giờ Việt Nam
const getAdminVietnamDateString = (value = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const getPart = (type) => parts.find((item) => item.type === type).value;
  return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
};

// Chuyển YYYY-MM-DD thành Date UTC và kiểm tra ngày hợp lệ
const parseAdminWorkDate = (value) => {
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

// Đổi HH:mm thành số phút để kiểm tra khoảng thời gian
const getAdminTimeMinutes = (value) => {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
};

// Tự tạo các khung giờ khám 30 phút
const buildAdminTimeSlots = (scheduleId, startTime, endTime) => {
  const start = getAdminTimeMinutes(startTime);
  const end = getAdminTimeMinutes(endTime);
  const slots = [];

  for (let current = start; current < end; current += 30) {
    const next = current + 30;

    const formatTime = (minutes) => {
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;

      return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    };

    slots.push({
      scheduleId,
      startTime: formatTime(current),
      endTime: formatTime(next),
      status: "AVAILABLE",
    });
  }

  return slots;
};

// Kiểm tra dữ liệu lịch do Admin gửi lên
const validateAdminScheduleInput = async (body) => {
  const { doctorId, workDate, shift, startTime, endTime } = body || {};

  if (!mongoose.Types.ObjectId.isValid(doctorId || "")) {
    return { error: "Mã bác sĩ không hợp lệ" };
  }

  const doctor = await Doctor.findById(doctorId);

  if (!doctor) {
    return {
      error: "Không tìm thấy hồ sơ bác sĩ",
      status: 404,
    };
  }

  const doctorUser = await User.findById(doctor.userId).select("isActive");

  if (!doctorUser || !doctorUser.isActive) {
    return {
      error: "Tài khoản bác sĩ đang bị khóa hoặc không còn hoạt động",
      status: 409,
    };
  }

  const parsedDate = parseAdminWorkDate(workDate);

  if (!parsedDate) {
    return {
      error:
        "Ngày làm việc không hợp lệ. Vui lòng chọn ngày theo định dạng YYYY-MM-DD",
    };
  }

  if (workDate < getAdminVietnamDateString()) {
    return {
      error: "Không thể tạo hoặc cập nhật lịch làm việc cho ngày đã qua",
    };
  }

  const normalizedShift =
    typeof shift === "string" ? shift.trim().toUpperCase() : "";

  const normalizedStartTime =
    typeof startTime === "string" ? startTime.trim() : "";

  const normalizedEndTime = typeof endTime === "string" ? endTime.trim() : "";

  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

  if (!normalizedShift) {
    return { error: "Vui lòng nhập ca làm việc" };
  }

  if (
    !timePattern.test(normalizedStartTime) ||
    !timePattern.test(normalizedEndTime)
  ) {
    return {
      error: "Giờ làm việc phải đúng định dạng HH:mm",
    };
  }

  const duration =
    getAdminTimeMinutes(normalizedEndTime) -
    getAdminTimeMinutes(normalizedStartTime);

  if (duration < 30 || duration % 30 !== 0) {
    return {
      error:
        "Thời gian làm việc phải dài ít nhất 30 phút và chia hết cho khung 30 phút",
    };
  }

  return {
    doctor,
    parsedDate,
    workDate,
    shift: normalizedShift,
    startTime: normalizedStartTime,
    endTime: normalizedEndTime,
  };
};

// Kiểm tra trùng ca hoặc trùng giờ của cùng bác sĩ trong một ngày
const findAdminScheduleConflict = async ({
  doctorId,
  workDate,
  shift,
  startTime,
  endTime,
  excludeScheduleId,
}) => {
  const nextDate = new Date(workDate);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);

  const filter = {
    doctorId,
    workDate: {
      $gte: workDate,
      $lt: nextDate,
    },
    status: true,
  };

  if (excludeScheduleId) {
    filter._id = { $ne: excludeScheduleId };
  }

  const existingSchedules = await DoctorSchedule.find(filter).select(
    "shift startTime endTime",
  );

  const duplicateShift = existingSchedules.find(
    (item) => item.shift.trim().toUpperCase() === shift,
  );

  if (duplicateShift) {
    return "Bác sĩ đã có lịch làm việc thuộc ca này trong ngày được chọn";
  }

  const start = getAdminTimeMinutes(startTime);
  const end = getAdminTimeMinutes(endTime);

  const overlapping = existingSchedules.find((item) => {
    const existingStart = getAdminTimeMinutes(item.startTime);
    const existingEnd = getAdminTimeMinutes(item.endTime);

    return start < existingEnd && end > existingStart;
  });

  if (overlapping) {
    return "Thời gian làm việc bị trùng với lịch khác của bác sĩ trong ngày";
  }

  return null;
};

// Giải phóng khung giờ LOCKED đã hết hạn trước khi sửa hoặc xóa
const releaseExpiredAdminScheduleLocks = async (
  scheduleId,
  now = new Date(),
) => {
  await TimeSlot.updateMany(
    {
      scheduleId,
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
};

// Kiểm tra lịch có khung giờ đang được đặt hoặc giữ chỗ hay không
const findBusyAdminScheduleSlot = async (scheduleId) => {
  return TimeSlot.findOne({
    scheduleId,
    status: { $in: ["BOOKED", "LOCKED"] },
  });
};

// ==========================================
// 1. LẤY DANH SÁCH LỊCH LÀM VIỆC THEO THÁNG
// ==========================================

// Admin lấy danh sách bác sĩ và lịch làm việc theo tháng
const getAdminDoctorSchedules = async (req, res) => {
  try {
    const today = getAdminVietnamDateString();
    const month = req.query.month || today.slice(0, 7);
    const { doctorId } = req.query;

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({
        success: false,
        message: "Tháng không hợp lệ. Vui lòng dùng định dạng YYYY-MM",
      });
    }

    if (doctorId && !mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Mã bác sĩ không hợp lệ",
      });
    }

    const [yearNumber, monthNumber] = month.split("-").map(Number);

    const monthStart = new Date(Date.UTC(yearNumber, monthNumber - 1, 1));

    const monthEnd = new Date(Date.UTC(yearNumber, monthNumber, 1));

    const [doctors, schedules] = await Promise.all([
      Doctor.find()
        .select(
          "fullName phone specialization qualification experienceYears userId",
        )
        .populate({
          path: "userId",
          select: "email isActive",
        })
        .sort({ fullName: 1 }),

      DoctorSchedule.find({
        workDate: {
          $gte: monthStart,
          $lt: monthEnd,
        },
        ...(doctorId ? { doctorId } : {}),
      })
        .populate({
          path: "doctorId",
          select: "fullName phone specialization qualification experienceYears",
        })
        .sort({ workDate: 1, startTime: 1 }),
    ]);

    const scheduleIds = schedules.map((item) => item._id);

    const slots = scheduleIds.length
      ? await TimeSlot.find({
          scheduleId: { $in: scheduleIds },
        }).sort({ startTime: 1 })
      : [];

    const slotIds = slots.map((item) => item._id);

    const appointmentHistory = slotIds.length
      ? await Appointment.aggregate([
          {
            $match: {
              timeSlotId: { $in: slotIds },
            },
          },
          {
            $group: {
              _id: "$timeSlotId",
              total: { $sum: 1 },
            },
          },
        ])
      : [];

    const historyBySlot = new Map(
      appointmentHistory.map((item) => [String(item._id), item.total]),
    );

    const slotsBySchedule = new Map();

    slots.forEach((slot) => {
      const key = String(slot.scheduleId);

      if (!slotsBySchedule.has(key)) {
        slotsBySchedule.set(key, []);
      }

      slotsBySchedule.get(key).push(slot);
    });

    const now = new Date();

    const scheduleList = schedules.map((schedule) => {
      const scheduleSlots = slotsBySchedule.get(String(schedule._id)) || [];

      const slotDetails = scheduleSlots.map((slot) => ({
        slotId: slot._id,
        startTime: slot.startTime,
        endTime: slot.endTime,
        status: slot.status,
        lockedUntil: slot.lockedUntil,
        appointmentCount: historyBySlot.get(String(slot._id)) || 0,
      }));

      return {
        scheduleId: schedule._id,

        doctor: schedule.doctorId
          ? {
              doctorId: schedule.doctorId._id,
              fullName: schedule.doctorId.fullName,
              phone: schedule.doctorId.phone || "",
              specialization: schedule.doctorId.specialization || "",
              qualification: schedule.doctorId.qualification || "",
              experienceYears: schedule.doctorId.experienceYears || 0,
            }
          : null,

        workDate: schedule.workDate,
        shift: schedule.shift,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        status: schedule.status,
        slots: slotDetails,

        summary: {
          totalSlots: slotDetails.length,

          availableCount: slotDetails.filter(
            (item) => item.status === "AVAILABLE",
          ).length,

          bookedCount: slotDetails.filter((item) => item.status === "BOOKED")
            .length,

          activeLockedCount: slotDetails.filter(
            (item) =>
              item.status === "LOCKED" &&
              (!item.lockedUntil || new Date(item.lockedUntil) > now),
          ).length,

          inactiveCount: slotDetails.filter(
            (item) => item.status === "INACTIVE",
          ).length,

          historyCount: slotDetails.reduce(
            (total, item) => total + item.appointmentCount,
            0,
          ),
        },
      };
    });

    return res.status(200).json({
      success: true,
      month,
      totalDoctors: doctors.length,

      doctors: doctors.map((doctor) => ({
        doctorId: doctor._id,
        fullName: doctor.fullName,
        phone: doctor.phone || "",
        specialization: doctor.specialization || "",
        qualification: doctor.qualification || "",
        experienceYears: doctor.experienceYears || 0,
        email: doctor.userId?.email || "",
        isActive: doctor.userId?.isActive === true,
      })),

      totalSchedules: scheduleList.length,
      schedules: scheduleList,
    });
  } catch (error) {
    console.log("Get admin doctor schedules error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi tải lịch làm việc bác sĩ",
    });
  }
};

// ==========================================
// 2. TẠO LỊCH LÀM VIỆC MỚI
// ==========================================

// Admin tạo lịch làm việc và tự sinh khung giờ 30 phút
const createAdminDoctorSchedule = async (req, res) => {
  try {
    const validated = await validateAdminScheduleInput(req.body);

    if (validated.error) {
      return res.status(validated.status || 400).json({
        success: false,
        message: validated.error,
      });
    }

    const conflict = await findAdminScheduleConflict({
      doctorId: validated.doctor._id,
      workDate: validated.workDate,
      shift: validated.shift,
      startTime: validated.startTime,
      endTime: validated.endTime,
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: conflict,
      });
    }

    const schedule = await DoctorSchedule.create({
      doctorId: validated.doctor._id,
      workDate: validated.parsedDate,
      shift: validated.shift,
      startTime: validated.startTime,
      endTime: validated.endTime,
      status: true,
    });

    try {
      await TimeSlot.insertMany(
        buildAdminTimeSlots(
          schedule._id,
          validated.startTime,
          validated.endTime,
        ),
      );
    } catch (slotError) {
      // Nếu tạo khung giờ lỗi, xóa lịch vừa tạo để tránh dữ liệu không đồng bộ
      await TimeSlot.deleteMany({
        scheduleId: schedule._id,
      });

      await DoctorSchedule.deleteOne({
        _id: schedule._id,
      });

      throw slotError;
    }

    return res.status(201).json({
      success: true,
      message: "Đã tạo lịch làm việc và các khung giờ khám",

      schedule: {
        scheduleId: schedule._id,
        doctorId: schedule.doctorId,
        workDate: schedule.workDate,
        shift: schedule.shift,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        status: schedule.status,

        totalSlots:
          (getAdminTimeMinutes(schedule.endTime) -
            getAdminTimeMinutes(schedule.startTime)) /
          30,
      },
    });
  } catch (error) {
    console.log("Create admin doctor schedule error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi tạo lịch làm việc bác sĩ",
    });
  }
};

// ==========================================
// 3. CẬP NHẬT LỊCH LÀM VIỆC
// ==========================================

// Admin cập nhật lịch khi chưa phát sinh lịch hẹn hoặc lượt giữ chỗ
const updateAdminDoctorSchedule = async (req, res) => {
  try {
    const { scheduleId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(scheduleId)) {
      return res.status(400).json({
        success: false,
        message: "Mã lịch làm việc không hợp lệ",
      });
    }

    const schedule = await DoctorSchedule.findById(scheduleId);

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy lịch làm việc",
      });
    }

    const validated = await validateAdminScheduleInput(req.body);

    if (validated.error) {
      return res.status(validated.status || 400).json({
        success: false,
        message: validated.error,
      });
    }

    const conflict = await findAdminScheduleConflict({
      doctorId: validated.doctor._id,
      workDate: validated.workDate,
      shift: validated.shift,
      startTime: validated.startTime,
      endTime: validated.endTime,
      excludeScheduleId: schedule._id,
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: conflict,
      });
    }

    const now = new Date();

    // Giải phóng những lượt giữ chỗ đã hết hạn
    await releaseExpiredAdminScheduleLocks(schedule._id, now);

    const oldSlots = await TimeSlot.find({
      scheduleId: schedule._id,
    });

    const busySlot = await findBusyAdminScheduleSlot(schedule._id);

    if (busySlot) {
      return res.status(409).json({
        success: false,
        message: "Không thể sửa lịch vì có khung giờ đang được giữ hoặc đã đặt",
      });
    }

    const oldSlotIds = oldSlots.map((item) => item._id);

    const historyCount = oldSlotIds.length
      ? await Appointment.countDocuments({
          timeSlotId: { $in: oldSlotIds },
        })
      : 0;

    if (historyCount > 0) {
      return res.status(409).json({
        success: false,
        message:
          "Lịch đã phát sinh lịch hẹn. Để bảo toàn lịch sử, vui lòng ngừng lịch cũ và tạo lịch mới thay thế.",
      });
    }

    // Sao lưu thông tin lịch cũ để khôi phục nếu cập nhật thất bại
    const oldSchedule = {
      doctorId: schedule.doctorId,
      workDate: schedule.workDate,
      shift: schedule.shift,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      status: schedule.status,
    };

    const oldSlotDocuments = oldSlots.map((item) => item.toObject());

    // Tạm ngừng lịch trong lúc thay bộ khung giờ
    // để bệnh nhân không thể giữ chỗ trong quá trình cập nhật
    schedule.status = false;
    await schedule.save();

    try {
      // Xóa các khung giờ cũ
      await TimeSlot.deleteMany({
        scheduleId: schedule._id,
      });

      // Cập nhật thông tin lịch làm việc
      schedule.doctorId = validated.doctor._id;
      schedule.workDate = validated.parsedDate;
      schedule.shift = validated.shift;
      schedule.startTime = validated.startTime;
      schedule.endTime = validated.endTime;

      await schedule.save();

      // Tạo lại các khung giờ 30 phút
      await TimeSlot.insertMany(
        buildAdminTimeSlots(
          schedule._id,
          validated.startTime,
          validated.endTime,
        ),
      );

      // Khôi phục trạng thái hoạt động ban đầu
      schedule.status = oldSchedule.status;
      await schedule.save();
    } catch (updateError) {
      // Khôi phục khung giờ cũ nếu cập nhật thất bại
      await TimeSlot.deleteMany({
        scheduleId: schedule._id,
      });

      if (oldSlotDocuments.length > 0) {
        await TimeSlot.insertMany(oldSlotDocuments);
      }

      // Khôi phục thông tin lịch cũ
      schedule.doctorId = oldSchedule.doctorId;
      schedule.workDate = oldSchedule.workDate;
      schedule.shift = oldSchedule.shift;
      schedule.startTime = oldSchedule.startTime;
      schedule.endTime = oldSchedule.endTime;
      schedule.status = oldSchedule.status;

      await schedule.save();

      throw updateError;
    }

    return res.status(200).json({
      success: true,
      message: "Đã cập nhật lịch làm việc và tạo lại các khung giờ khám",

      schedule: {
        scheduleId: schedule._id,
        doctorId: schedule.doctorId,
        workDate: schedule.workDate,
        shift: schedule.shift,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
        status: schedule.status,

        totalSlots:
          (getAdminTimeMinutes(schedule.endTime) -
            getAdminTimeMinutes(schedule.startTime)) /
          30,
      },
    });
  } catch (error) {
    console.log("Update admin doctor schedule error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi cập nhật lịch làm việc bác sĩ",
    });
  }
};

// ==========================================
// 4. XÓA LỊCH LÀM VIỆC
// ==========================================

// Admin xóa lịch:
// - Xóa hẳn nếu chưa có lịch hẹn.
// - Ngừng hoạt động nếu đã có lịch sử.
const deleteAdminDoctorSchedule = async (req, res) => {
  try {
    const { scheduleId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(scheduleId)) {
      return res.status(400).json({
        success: false,
        message: "Mã lịch làm việc không hợp lệ",
      });
    }

    const schedule = await DoctorSchedule.findById(scheduleId);

    if (!schedule) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy lịch làm việc",
      });
    }

    const now = new Date();

    // Giải phóng những lượt giữ chỗ đã hết hạn
    await releaseExpiredAdminScheduleLocks(schedule._id, now);

    const slots = await TimeSlot.find({
      scheduleId: schedule._id,
    }).select("_id status");

    const slotIds = slots.map((item) => item._id);

    // Lấy lịch sử đặt lịch liên quan đến các khung giờ
    const historyAppointments = slotIds.length
      ? await Appointment.find({
          timeSlotId: { $in: slotIds },
        }).select("timeSlotId status")
      : [];

    // Kiểm tra khung giờ vẫn đang được giữ
    const lockedSlot = await TimeSlot.findOne({
      scheduleId: schedule._id,
      status: "LOCKED",
    });

    // Kiểm tra lịch hẹn chưa hoàn tất
    const activeAppointment = historyAppointments.find((item) =>
      ["PENDING_PAYMENT", "CONFIRMED"].includes(item.status),
    );

    // Xác định những khung giờ đã đặt nhưng không có lịch hẹn tương ứng
    const appointmentSlotIds = new Set(
      historyAppointments.map((item) => String(item.timeSlotId)),
    );

    const orphanBookedSlot = slots.find(
      (item) =>
        item.status === "BOOKED" && !appointmentSlotIds.has(String(item._id)),
    );

    // Chỉ chặn lịch đang có lượt giữ chỗ hoặc lịch hẹn chưa kết thúc
    if (lockedSlot || activeAppointment || orphanBookedSlot) {
      return res.status(409).json({
        success: false,
        message:
          "Không thể xóa lịch vì vẫn còn khung giờ đang được giữ hoặc lịch hẹn chưa hoàn tất",
      });
    }

    const historyCount = historyAppointments.length;

    if (historyCount > 0) {
      // Giữ nguyên lịch và khung giờ để các lịch hẹn cũ
      // vẫn truy xuất được thông tin lịch làm việc
      schedule.status = false;
      await schedule.save();

      // Ngừng tất cả khung giờ thuộc lịch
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

      return res.status(200).json({
        success: true,
        mode: "SOFT_DELETE",
        message:
          "Lịch đã phát sinh lịch hẹn nên được chuyển sang ngừng hoạt động để bảo toàn lịch sử",
        scheduleId: schedule._id,
      });
    }

    // Nếu chưa phát sinh lịch hẹn thì xóa hoàn toàn
    await TimeSlot.deleteMany({
      scheduleId: schedule._id,
    });

    await DoctorSchedule.deleteOne({
      _id: schedule._id,
    });

    return res.status(200).json({
      success: true,
      mode: "HARD_DELETE",
      message: "Đã xóa lịch làm việc và các khung giờ liên quan",
      scheduleId: schedule._id,
    });
  } catch (error) {
    console.log("Delete admin doctor schedule error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ khi xóa lịch làm việc bác sĩ",
    });
  }
};

// ==========================================
// EXPORT CÁC HÀM CONTROLLER
// ==========================================

module.exports = {
  getAdminDoctorSchedules,
  createAdminDoctorSchedule,
  updateAdminDoctorSchedule,
  deleteAdminDoctorSchedule,
};
