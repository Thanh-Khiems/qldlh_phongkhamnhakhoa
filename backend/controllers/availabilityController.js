// Import các Model cần sử dụng
const mongoose = require("mongoose");
const Service = require("../models/Service.js");
const DoctorSchedule = require("../models/DoctorSchedule.js");
const TimeSlot = require("../models/TimeSlot.js");

// Hàm tra cứu lịch bác sĩ và khung giờ trống
const getAvailability = async (req, res) => {
  try {
    // 1. Lấy thông tin từ đường dẫn GET
    const { serviceId, date, doctorId } = req.query;

    // 2. Kiểm tra dữ liệu đầu vào
    if (!serviceId || !date) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn dịch vụ và ngày khám",
      });
    }

    // Kiểm tra mã dịch vụ có hợp lệ không
    if (!mongoose.Types.ObjectId.isValid(serviceId)) {
      return res.status(400).json({
        success: false,
        message: "Mã dịch vụ không hợp lệ",
      });
    }

    // Nếu có chọn bác sĩ cụ thể thì kiểm tra mã bác sĩ
    if (doctorId && !mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Mã bác sĩ không hợp lệ",
      });
    }

    // Kiểm tra định dạng ngày YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Ngày khám không hợp lệ",
      });
    }

    const startDate = new Date(`${date}T00:00:00.000Z`);

    if (
      Number.isNaN(startDate.getTime()) ||
      startDate.toISOString().slice(0, 10) !== date
    ) {
      return res.status(400).json({
        success: false,
        message: "Ngày khám không hợp lệ",
      });
    }

    // Lấy ngày và giờ hiện tại theo múi giờ Việt Nam
    const vietnamDateTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date());

    // Lấy giá trị từng thành phần ngày giờ
    const getVnValue = (type) =>
      vietnamDateTime.find((item) => item.type === type).value;

    // Tạo chuỗi ngày YYYY-MM-DD
    const vietnamDate = `${getVnValue("year")}-${getVnValue("month")}-${getVnValue("day")}`;

    // Tạo chuỗi giờ HH:mm
    const vietnamTime = `${getVnValue("hour")}:${getVnValue("minute")}`;

    // Xác định ngày tiếp theo để tìm lịch trong đúng một ngày
    const endDate = new Date(startDate);
    endDate.setUTCDate(endDate.getUTCDate() + 1);

    // 3. Kiểm tra dịch vụ có tồn tại và đang kinh doanh không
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

    // Nếu ngày khám đã qua thì không trả về khung giờ
    if (date < vietnamDate) {
      return res.status(200).json({
        success: true,
        service: {
          serviceId: service._id,
          serviceName: service.serviceName,
          duration: service.duration,
        },
        date: date,
        doctors: [],
      });
    }

    // 4. Giải phóng những khung giờ đã hết hạn giữ chỗ
    await TimeSlot.updateMany(
      {
        status: "LOCKED",
        lockedUntil: { $lte: new Date() },
      },
      {
        $set: {
          status: "AVAILABLE",
          lockedUntil: null,
          lockedByPatientId: null,
        },
      },
    );

    // 5. Tìm lịch làm việc của bác sĩ trong ngày đã chọn
    const scheduleQuery = {
      workDate: {
        $gte: startDate,
        $lt: endDate,
      },
      status: true,
    };

    // Nếu người dùng chọn bác sĩ cụ thể
    if (doctorId) {
      scheduleQuery.doctorId = doctorId;
    }

    const schedules = await DoctorSchedule.find(scheduleQuery).populate({
      path: "doctorId",
      populate: {
        path: "userId",
        select: "isActive",
      },
    });

    // Tạo danh sách kết quả
    const doctors = [];

    // 6. Tìm khung giờ trống thuộc từng lịch làm việc
    for (const schedule of schedules) {
      const doctor = schedule.doctorId;

      // Bỏ qua bác sĩ không tồn tại hoặc tài khoản đã bị khóa
      if (!doctor || !doctor.userId || !doctor.userId.isActive) {
        continue;
      }

      // Tạo điều kiện lọc khung giờ
      const slotQuery = {
        scheduleId: schedule._id,
        status: "AVAILABLE",
      };

      // Nếu tra cứu ngày hôm nay, chỉ lấy khung giờ chưa bắt đầu
      if (date === vietnamDate) {
        slotQuery.startTime = {
          $gt: vietnamTime,
        };
      }

      // Lấy danh sách khung giờ hợp lệ
      const slots = await TimeSlot.find(slotQuery).sort({
        startTime: 1,
      });

      // Nếu không còn khung giờ trống thì bỏ qua
      if (slots.length === 0) {
        continue;
      }

      // Kiểm tra bác sĩ đã có trong danh sách chưa
      let doctorInfo = doctors.find(
        (item) => item.doctorId === doctor._id.toString(),
      );

      // Nếu chưa có thì thêm bác sĩ vào danh sách
      if (!doctorInfo) {
        doctorInfo = {
          doctorId: doctor._id,
          fullName: doctor.fullName,
          specialization: doctor.specialization,
          qualification: doctor.qualification,
          experienceYears: doctor.experienceYears,
          slots: [],
        };

        doctors.push(doctorInfo);
      }

      // Thêm các khung giờ trống vào danh sách bác sĩ
      slots.forEach((slot) => {
        doctorInfo.slots.push({
          slotId: slot._id,
          scheduleId: schedule._id,
          startTime: slot.startTime,
          endTime: slot.endTime,
          status: slot.status,
        });
      });
    }

    // 7. Trả kết quả về Frontend
    return res.status(200).json({
      success: true,
      service: {
        serviceId: service._id,
        serviceName: service.serviceName,
        duration: service.duration,
      },
      date: date,
      doctors: doctors,
    });
  } catch (error) {
    console.log("Get availability error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm lấy lịch làm việc và khung giờ theo khoảng ngày
const getAvailabilityCalendar = async (req, res) => {
  try {
    const { startDate, endDate, doctorId } = req.query;

    // 1. Kiểm tra dữ liệu đầu vào
    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng cung cấp ngày bắt đầu và ngày kết thúc",
      });
    }

    // Kiểm tra định dạng ngày YYYY-MM-DD
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;

    if (!datePattern.test(startDate) || !datePattern.test(endDate)) {
      return res.status(400).json({
        success: false,
        message: "Ngày không đúng định dạng YYYY-MM-DD",
      });
    }

    // Chuyển ngày thành Date theo UTC
    const parseDate = (value) => {
      const date = new Date(`${value}T00:00:00.000Z`);

      if (
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
      ) {
        return null;
      }

      return date;
    };

    const start = parseDate(startDate);
    const end = parseDate(endDate);

    if (!start || !end || end < start) {
      return res.status(400).json({
        success: false,
        message: "Khoảng ngày tra cứu không hợp lệ",
      });
    }

    // Chỉ cho phép tra cứu tối đa 42 ngày mỗi lần
    const rangeDays =
      Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;

    if (rangeDays > 42) {
      return res.status(400).json({
        success: false,
        message: "Khoảng thời gian tra cứu không được vượt quá 42 ngày",
      });
    }

    // Kiểm tra mã bác sĩ nếu có chọn
    if (doctorId && !mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Mã bác sĩ không hợp lệ",
      });
    }

    // 2. Lấy ngày và giờ hiện tại theo múi giờ Việt Nam
    const now = new Date();

    const vietnamParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);

    const getVnValue = (type) =>
      vietnamParts.find((item) => item.type === type).value;

    const vietnamDate = `${getVnValue("year")}-${getVnValue("month")}-${getVnValue("day")}`;

    const vietnamTime = `${getVnValue("hour")}:${getVnValue("minute")}`;

    // Ngày kết thúc truy vấn được tính bao gồm cả endDate
    const endExclusive = new Date(end);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

    // 3. Tìm các lịch làm việc đang hoạt động trong khoảng ngày
    const scheduleQuery = {
      workDate: {
        $gte: start,
        $lt: endExclusive,
      },
      status: true,
    };

    // Nếu bệnh nhân chọn bác sĩ cụ thể
    if (doctorId) {
      scheduleQuery.doctorId = doctorId;
    }

    const schedules = await DoctorSchedule.find(scheduleQuery)
      .populate({
        path: "doctorId",
        populate: {
          path: "userId",
          select: "isActive",
        },
      })
      .sort({ workDate: 1, startTime: 1 });

    // Chỉ lấy lịch của bác sĩ có tài khoản đang hoạt động
    const validSchedules = schedules.filter(
      (schedule) =>
        schedule.doctorId &&
        schedule.doctorId.userId &&
        schedule.doctorId.userId.isActive,
    );

    const scheduleIds = validSchedules.map((schedule) => schedule._id);

    // Không có lịch làm việc trong khoảng ngày
    if (scheduleIds.length === 0) {
      return res.status(200).json({
        success: true,
        startDate,
        endDate,
        totalSchedules: 0,
        totalSlots: 0,
        availableSlots: 0,
        schedules: [],
      });
    }

    // 4. Giải phóng các khung giờ đã hết hạn giữ chỗ
    await TimeSlot.updateMany(
      {
        scheduleId: { $in: scheduleIds },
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

    // 5. Lấy cả khung giờ trống, đang giữ và đã đặt
    // Không lấy các khung giờ INACTIVE
    const slots = await TimeSlot.find({
      scheduleId: { $in: scheduleIds },
      status: {
        $in: ["AVAILABLE", "LOCKED", "BOOKED"],
      },
    }).sort({ startTime: 1 });

    // Gom khung giờ theo mã lịch làm việc
    const slotMap = new Map();

    slots.forEach((slot) => {
      const scheduleKey = slot.scheduleId.toString();

      if (!slotMap.has(scheduleKey)) {
        slotMap.set(scheduleKey, []);
      }

      const schedule = validSchedules.find(
        (item) => item._id.toString() === scheduleKey,
      );

      const scheduleDate = schedule.workDate.toISOString().slice(0, 10);

      // Kiểm tra khung giờ có thể đặt hay không
      const isUpcoming =
        scheduleDate > vietnamDate ||
        (scheduleDate === vietnamDate && slot.startTime > vietnamTime);

      const canBook = slot.status === "AVAILABLE" && isUpcoming;

      let unavailableReason = "";

      if (slot.status === "BOOKED") {
        unavailableReason = "Khung giờ này đã được đặt chỗ";
      } else if (slot.status === "LOCKED") {
        unavailableReason = "Khung giờ này đang được giữ chỗ";
      } else if (!isUpcoming) {
        unavailableReason = "Khung giờ đã qua, không thể đặt";
      }

      slotMap.get(scheduleKey).push({
        slotId: slot._id,
        startTime: slot.startTime,
        endTime: slot.endTime,
        status: slot.status,
        canBook,
        unavailableReason,
      });
    });

    // 6. Tạo danh sách lịch làm việc trả về Frontend
    const calendarSchedules = validSchedules.map((schedule) => {
      const doctor = schedule.doctorId;

      return {
        scheduleId: schedule._id,

        date: schedule.workDate.toISOString().slice(0, 10),

        shift: schedule.shift,
        startTime: schedule.startTime,
        endTime: schedule.endTime,

        doctor: {
          doctorId: doctor._id,
          fullName: doctor.fullName,
          specialization: doctor.specialization,
          qualification: doctor.qualification,
          experienceYears: doctor.experienceYears,
        },

        slots: slotMap.get(schedule._id.toString()) || [],
      };
    });

    // 7. Tính tổng số khung giờ
    const totalSlots = slots.length;

    const availableSlots = calendarSchedules.reduce(
      (total, schedule) =>
        total + schedule.slots.filter((slot) => slot.canBook).length,
      0,
    );

    // 8. Trả dữ liệu về Frontend
    return res.status(200).json({
      success: true,

      startDate,
      endDate,

      totalSchedules: calendarSchedules.length,
      totalSlots,
      availableSlots,

      schedules: calendarSchedules,
    });
  } catch (error) {
    console.log("Get availability calendar error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất hàm để Route sử dụng
module.exports = {
  getAvailability,
  getAvailabilityCalendar,
};
