// Import các Model cần sử dụng
const mongoose = require("mongoose");

const Patient = require("../models/Patient.js");
const Doctor = require("../models/Doctor.js");
const Service = require("../models/Service.js");
const DoctorSchedule = require("../models/DoctorSchedule.js");
const TimeSlot = require("../models/TimeSlot.js");
const Appointment = require("../models/Appointment.js");
const MedicalRecord = require("../models/MedicalRecord.js");

// Hàm tạo lịch hẹn
const createAppointment = async (req, res) => {
  try {
    // 1. Lấy dữ liệu bệnh nhân gửi lên
    const { serviceId, timeSlotId, note } = req.body;

    // 2. Kiểm tra thông tin bắt buộc
    if (!serviceId || !timeSlotId) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng chọn dịch vụ và khung giờ",
      });
    }

    // Kiểm tra mã dịch vụ và mã khung giờ
    if (
      !mongoose.Types.ObjectId.isValid(serviceId) ||
      !mongoose.Types.ObjectId.isValid(timeSlotId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Mã dịch vụ hoặc khung giờ không hợp lệ",
      });
    }

    // 3. Tìm hồ sơ bệnh nhân đang đăng nhập
    const patient = await Patient.findOne({
      userId: req.userId,
    });

    if (!patient) {
      return res.status(403).json({
        success: false,
        message: "Chỉ bệnh nhân mới được đặt lịch",
      });
    }

    // 4. Kiểm tra dịch vụ có đang kinh doanh không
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

    // 5. Tìm khung giờ và lịch làm việc tương ứng
    const slot = await TimeSlot.findById(timeSlotId).populate("scheduleId");

    if (!slot || !slot.scheduleId) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy khung giờ",
      });
    }

    // 6. Kiểm tra ngày và giờ khám theo múi giờ Việt Nam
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

    const getVnPart = (type) =>
      vietnamParts.find((item) => item.type === type).value;

    const vietnamDate = `${getVnPart("year")}-${getVnPart("month")}-${getVnPart("day")}`;
    const vietnamTime = `${getVnPart("hour")}:${getVnPart("minute")}`;

    // Kiểm tra lịch làm việc còn hoạt động
    if (!slot.scheduleId.status) {
      return res.status(409).json({
        success: false,
        message: "Lịch làm việc không còn hoạt động",
      });
    }

    // Lấy ngày làm việc của lịch bác sĩ
    const scheduleDate = slot.scheduleId.workDate.toISOString().slice(0, 10);

    // Không cho tạo lịch nếu ngày khám đã qua
    if (scheduleDate < vietnamDate) {
      return res.status(409).json({
        success: false,
        message: "Ngày khám đã qua, không thể đặt lịch",
      });
    }

    // Không cho tạo lịch nếu khung giờ hôm nay đã bắt đầu
    if (scheduleDate === vietnamDate && slot.startTime <= vietnamTime) {
      return res.status(409).json({
        success: false,
        message: "Khung giờ đã bắt đầu, không thể đặt lịch",
      });
    }

    // Kiểm tra khung giờ có được bệnh nhân này giữ không
    const isHeldByPatient =
      slot.status === "LOCKED" &&
      slot.lockedByPatientId &&
      slot.lockedByPatientId.equals(patient._id) &&
      slot.lockedUntil &&
      slot.lockedUntil > now;

    // Chỉ cho phép tạo lịch khi bệnh nhân đang giữ khung giờ hợp lệ
    if (!isHeldByPatient) {
      return res.status(409).json({
        success: false,
        message: "Bạn cần giữ khung giờ hợp lệ trước khi đặt lịch",
      });
    }

    // 7. Kiểm tra đã có lịch hẹn đang hoạt động cho khung giờ chưa
    const existingAppointment = await Appointment.findOne({
      timeSlotId: slot._id,
      status: {
        $in: ["PENDING_PAYMENT", "CONFIRMED"],
      },
    });

    if (existingAppointment) {
      return res.status(409).json({
        success: false,
        message: "Khung giờ đã có lịch hẹn",
      });
    }

    // 8. Tính tiền cọc bằng 20% giá dịch vụ
    const deposit = (Number(service.price.toString()) * 0.2).toFixed(2);

    // 9. Tạo lịch hẹn chờ thanh toán
    const appointment = await Appointment.create({
      patientId: patient._id,
      serviceId: service._id,
      timeSlotId: slot._id,
      appointmentDate: slot.scheduleId.workDate,
      note: note || "",
      status: "PENDING_PAYMENT",
      depositAmount: mongoose.Types.Decimal128.fromString(deposit),
    });

    // 10. Trả kết quả về Frontend
    return res.status(201).json({
      success: true,
      message: "Tạo lịch hẹn thành công, vui lòng thanh toán tiền cọc",
      appointment: {
        appointmentId: appointment._id,
        serviceId: appointment.serviceId,
        timeSlotId: appointment.timeSlotId,
        appointmentDate: appointment.appointmentDate,
        status: appointment.status,
        depositAmount: Number(appointment.depositAmount.toString()),
      },
    });
  } catch (error) {
    console.log("Create appointment error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm lấy danh sách lịch hẹn của bệnh nhân
const getMyAppointments = async (req, res) => {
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

    // 2. Lấy danh sách lịch hẹn của bệnh nhân
    const appointments = await Appointment.find({
      patientId: patient._id,
    })
      // Lấy thêm thông tin dịch vụ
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

      // Sắp xếp lịch mới nhất lên trước
      .sort({ createdAt: -1 });

    // 3. Trả danh sách lịch hẹn về Frontend
    return res.status(200).json({
      success: true,
      total: appointments.length,

      appointments: appointments.map((item) => ({
        appointmentId: item._id,
        createdAt: item.createdAt,

        // Thông tin dịch vụ
        service: item.serviceId
          ? {
              serviceName: item.serviceId.serviceName,
              price: Number(item.serviceId.price.toString()),
              duration: item.serviceId.duration,
            }
          : null,

        // Thông tin bác sĩ
        doctor:
          item.timeSlotId &&
          item.timeSlotId.scheduleId &&
          item.timeSlotId.scheduleId.doctorId
            ? {
                fullName: item.timeSlotId.scheduleId.doctorId.fullName,
                specialization:
                  item.timeSlotId.scheduleId.doctorId.specialization,
              }
            : null,

        // Thông tin khung giờ và lịch hẹn
        appointmentDate: item.appointmentDate,
        startTime: item.timeSlotId?.startTime,
        endTime: item.timeSlotId?.endTime,
        status: item.status,
        refundStatus: item.refundStatus,
        cancellationReason: item.cancellationReason || "",
        depositAmount: Number(item.depositAmount.toString()),
        note: item.note,
      })),
    });
  } catch (error) {
    console.log("Get appointments error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm lấy danh sách lịch hẹn và hồ sơ bệnh án được phân công cho bác sĩ
const getMyDoctorAppointments = async (req, res) => {
  try {
    // 1. Tìm hồ sơ bác sĩ đang đăng nhập
    const doctor = await Doctor.findOne({
      userId: req.userId,
    });

    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: "Chỉ bác sĩ mới được xem danh sách lịch hẹn",
      });
    }

    // 2. Lấy các lịch làm việc thuộc bác sĩ này
    const schedules = await DoctorSchedule.find({
      doctorId: doctor._id,
    }).select("_id");

    const scheduleIds = schedules.map((item) => item._id);

    // 3. Lấy các khung giờ thuộc lịch làm việc của bác sĩ
    const slots = await TimeSlot.find({
      scheduleId: { $in: scheduleIds },
    }).select("_id");

    const slotIds = slots.map((item) => item._id);

    // 4. Tìm các lịch hẹn đã xác nhận hoặc đã có kết quả khám
    const appointments = slotIds.length
      ? await Appointment.find({
          timeSlotId: { $in: slotIds },
          status: {
            $in: ["CONFIRMED", "COMPLETED", "NO_SHOW", "REVIEWED"],
          },
        })
          .populate("patientId", "fullName phone dateOfBirth gender")
          .populate("serviceId", "serviceName duration")
          .populate({
            path: "timeSlotId",
            select: "startTime endTime scheduleId",
            populate: {
              path: "scheduleId",
              select: "workDate shift",
            },
          })
          .sort({
            appointmentDate: -1,
            createdAt: -1,
          })
      : [];

    // 5. Lấy các hồ sơ bệnh án liên quan đến danh sách lịch hẹn
    const appointmentIds = appointments.map((item) => item._id);

    const medicalRecords = appointmentIds.length
      ? await MedicalRecord.find({
          appointmentId: { $in: appointmentIds },
        }).lean()
      : [];

    // 6. Tạo bảng tra cứu hồ sơ bệnh án theo mã lịch hẹn
    const medicalRecordMap = new Map(
      medicalRecords.map((record) => [record.appointmentId.toString(), record]),
    );

    // 7. Trả dữ liệu cho bác sĩ
    return res.status(200).json({
      success: true,
      total: appointments.length,

      appointments: appointments.map((item) => {
        const medicalRecord = medicalRecordMap.get(item._id.toString());

        return {
          appointmentId: item._id,

          patient: item.patientId
            ? {
                patientId: item.patientId._id,
                fullName: item.patientId.fullName,
                phone: item.patientId.phone,
                dateOfBirth: item.patientId.dateOfBirth,
                gender: item.patientId.gender,
              }
            : null,

          service: item.serviceId
            ? {
                serviceName: item.serviceId.serviceName,
                duration: item.serviceId.duration,
              }
            : null,

          appointmentDate:
            item.timeSlotId?.scheduleId?.workDate || item.appointmentDate,

          shift: item.timeSlotId?.scheduleId?.shift || "",

          time: item.timeSlotId
            ? {
                startTime: item.timeSlotId.startTime,
                endTime: item.timeSlotId.endTime,
              }
            : null,

          status: item.status,
          note: item.note || "",
          createdAt: item.createdAt,

          // Thông tin bệnh án, nếu lịch hẹn đã được khám
          medicalRecord: medicalRecord
            ? {
                medicalRecordId: medicalRecord._id,
                diagnosis: medicalRecord.diagnosis,
                treatment: medicalRecord.treatment,
                createdAt: medicalRecord.createdAt,
              }
            : null,
        };
      }),
    });
  } catch (error) {
    console.log("Get doctor appointments error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể tải danh sách hồ sơ bệnh án",
    });
  }
};

// Hàm xem chi tiết một lịch hẹn
const getAppointmentById = async (req, res) => {
  try {
    // 1. Lấy mã lịch hẹn từ URL
    const { appointmentId } = req.params;

    // 2. Kiểm tra mã lịch hẹn có hợp lệ không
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
    })
      // Lấy thông tin dịch vụ
      .populate("serviceId", "serviceName description price duration")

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
      });

    // 5. Kiểm tra lịch hẹn có tồn tại không
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy lịch hẹn",
      });
    }

    // Lấy thông tin khung giờ
    const slot = appointment.timeSlotId;
    const schedule = slot ? slot.scheduleId : null;
    const doctor = schedule ? schedule.doctorId : null;

    // 6. Trả thông tin chi tiết lịch hẹn
    return res.status(200).json({
      success: true,
      appointment: {
        appointmentId: appointment._id,

        service: appointment.serviceId
          ? {
              serviceName: appointment.serviceId.serviceName,
              description: appointment.serviceId.description,
              price: Number(appointment.serviceId.price.toString()),
              duration: appointment.serviceId.duration,
            }
          : null,

        doctor: doctor
          ? {
              fullName: doctor.fullName,
              specialization: doctor.specialization,
            }
          : null,

        appointmentDate: appointment.appointmentDate,

        time: slot
          ? {
              startTime: slot.startTime,
              endTime: slot.endTime,
            }
          : null,

        note: appointment.note,
        status: appointment.status,
        depositAmount: Number(appointment.depositAmount.toString()),
      },
    });
  } catch (error) {
    console.log("Get appointment detail error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm gửi yêu cầu hủy lịch hẹn,
const cancelAppointmentRequest = async (req, res) => {
  try {
    // 1. Lấy mã lịch hẹn từ URL
    const { appointmentId } = req.params;

    // Lấy lý do hủy từ Request Body
    const { cancellationReason } = req.body || {};

    // 2. Kiểm tra mã lịch hẹn
    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Mã lịch hẹn không hợp lệ",
      });
    }

    // Kiểm tra lý do hủy
    if (typeof cancellationReason !== "string" || !cancellationReason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập lý do hủy lịch",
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

    // 5. Chỉ cho phép gửi yêu cầu với lịch đã xác nhận
    if (appointment.status !== "CONFIRMED") {
      return res.status(400).json({
        success: false,
        message: "Chỉ được yêu cầu hủy lịch đã xác nhận",
      });
    }

    // Không cho gửi lại yêu cầu đã xử lý hoặc đang chờ
    if (appointment.cancellationReason) {
      return res.status(409).json({
        success: false,
        message: "Yêu cầu hủy lịch đã được gửi trước đó",
      });
    }

    // 6. Lấy giờ bắt đầu của khung giờ khám
    const slot = await TimeSlot.findById(appointment.timeSlotId);

    if (!slot) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy khung giờ khám",
      });
    }

    // Ghép ngày khám và giờ bắt đầu
    // +07:00 là múi giờ Việt Nam
    const dateString = appointment.appointmentDate.toISOString().slice(0, 10);

    const appointmentStart = new Date(
      `${dateString}T${slot.startTime}:00+07:00`,
    );

    // 7. Kiểm tra thời gian hủy trước giờ khám ít nhất 12 tiếng
    const twelveHours = 12 * 60 * 60 * 1000;
    const remainingTime = appointmentStart.getTime() - Date.now();

    if (remainingTime < twelveHours) {
      return res.status(400).json({
        success: false,
        message: "Chỉ được yêu cầu hủy trước giờ khám ít nhất 12 tiếng",
      });
    }

    // 8. Lưu yêu cầu hủy để Admin xử lý
    appointment.cancellationReason = cancellationReason.trim();
    appointment.refundStatus = "PENDING";

    await appointment.save();

    // 9. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Đã gửi yêu cầu hủy lịch, vui lòng chờ Admin xử lý",
    });
  } catch (error) {
    console.log("Cancel appointment error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất các hàm để Route sử dụng
module.exports = {
  createAppointment,
  getMyAppointments,
  getAppointmentById,
  cancelAppointmentRequest,
  getMyDoctorAppointments,
};
