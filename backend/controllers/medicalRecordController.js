const mongoose = require("mongoose");

const Doctor = require("../models/Doctor.js");
const Patient = require("../models/Patient.js");
const Appointment = require("../models/Appointment.js");
const MedicalRecord = require("../models/MedicalRecord.js");

// Hàm bác sĩ cập nhật kết quả khám
const updateExamResult = async (req, res) => {
  let createdRecord = null;

  try {
    // 1. Lấy mã lịch hẹn từ URL
    const { appointmentId } = req.params;

    // Lấy dữ liệu kết quả khám
    const { status, diagnosis, treatment } = req.body || {};

    // 2. Kiểm tra mã lịch hẹn
    if (!mongoose.Types.ObjectId.isValid(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Mã lịch hẹn không hợp lệ",
      });
    }

    // 3. Kiểm tra trạng thái muốn cập nhật
    const normalizedStatus = String(status || "")
      .trim()
      .toUpperCase();

    if (!["COMPLETED", "NO_SHOW"].includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Trạng thái lịch hẹn không hợp lệ",
      });
    }

    // 4. Nếu khám hoàn thành thì phải có chẩn đoán và điều trị
    if (normalizedStatus === "COMPLETED") {
      if (
        typeof diagnosis !== "string" ||
        !diagnosis.trim() ||
        typeof treatment !== "string" ||
        !treatment.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng nhập chẩn đoán và phương pháp điều trị",
        });
      }
    }

    // 5. Tìm hồ sơ bác sĩ đang đăng nhập
    const doctor = await Doctor.findOne({
      userId: req.userId,
    });

    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: "Chỉ bác sĩ mới được cập nhật kết quả khám",
      });
    }

    // 6. Tìm lịch hẹn và thông tin bác sĩ được phân công
    const appointment = await Appointment.findById(appointmentId).populate({
      path: "timeSlotId",
      select: "startTime endTime scheduleId",
      populate: {
        path: "scheduleId",
        select: "workDate doctorId",
      },
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy lịch hẹn",
      });
    }

    // Kiểm tra chưa đến thời điểm khám
    const workDate = appointment.timeSlotId?.scheduleId?.workDate;
    const startTime = appointment.timeSlotId?.startTime;

    if (
      !workDate ||
      typeof startTime !== "string" ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)
    ) {
      return res.status(409).json({
        success: false,
        message: "Không xác định được thời gian khám hợp lệ",
      });
    }

    // Ngày làm việc được lưu theo YYYY-MM-DD trong UTC
    const workDateString = new Date(workDate).toISOString().slice(0, 10);

    // Chuyển ngày và giờ khám thành thời điểm Việt Nam (UTC+7)
    const appointmentStart = new Date(
      `${workDateString}T${startTime}:00+07:00`,
    );

    if (
      Number.isNaN(appointmentStart.getTime()) ||
      new Date() < appointmentStart
    ) {
      return res.status(409).json({
        success: false,
        message: "Chưa đến thời điểm khám, không thể cập nhật kết quả",
      });
    }

    // 7. Kiểm tra bác sĩ có được phân công lịch hẹn này không
    const assignedDoctorId = appointment.timeSlotId?.scheduleId?.doctorId;

    if (
      !assignedDoctorId ||
      assignedDoctorId.toString() !== doctor._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "Bạn không được phân công lịch hẹn này",
      });
    }

    // 8. Chỉ cập nhật lịch hẹn đã được xác nhận
    if (appointment.status !== "CONFIRMED") {
      return res.status(409).json({
        success: false,
        message: "Chỉ được cập nhật lịch hẹn đang ở trạng thái CONFIRMED",
      });
    }

    // 9. Xử lý trường hợp bệnh nhân đến khám
    if (normalizedStatus === "COMPLETED") {
      // Kiểm tra hồ sơ bệnh án đã tồn tại chưa
      const existingRecord = await MedicalRecord.findOne({
        appointmentId: appointment._id,
      });

      if (existingRecord) {
        return res.status(409).json({
          success: false,
          message: "Lịch hẹn đã có hồ sơ bệnh án",
        });
      }

      // Tạo hồ sơ bệnh án
      createdRecord = await MedicalRecord.create({
        appointmentId: appointment._id,
        diagnosis: diagnosis.trim(),
        treatment: treatment.trim(),
      });
    }

    // 10. Cập nhật trạng thái lịch hẹn
    // Chỉ cập nhật nếu lịch vẫn đang CONFIRMED
    let updatedAppointment;

    try {
      updatedAppointment = await Appointment.findOneAndUpdate(
        {
          _id: appointmentId,
          status: "CONFIRMED",
        },
        {
          $set: {
            status: normalizedStatus,
          },
        },
        {
          new: true,
          runValidators: true,
        },
      );
    } catch (error) {
      // Nếu cập nhật lịch hẹn thất bại thì xóa hồ sơ vừa tạo
      if (createdRecord) {
        await MedicalRecord.deleteOne({
          _id: createdRecord._id,
        });
      }

      throw error;
    }

    // Nếu lịch đã được người khác cập nhật trước đó
    if (!updatedAppointment) {
      if (createdRecord) {
        await MedicalRecord.deleteOne({
          _id: createdRecord._id,
        });
      }

      return res.status(409).json({
        success: false,
        message: "Lịch hẹn đã được cập nhật trước đó",
      });
    }

    // 11. Trả kết quả
    return res.status(200).json({
      success: true,
      message:
        normalizedStatus === "COMPLETED"
          ? "Đã cập nhật kết quả khám và tạo hồ sơ bệnh án"
          : "Đã cập nhật bệnh nhân vắng mặt",

      appointment: {
        appointmentId: updatedAppointment._id,
        status: updatedAppointment.status,
      },

      medicalRecord: createdRecord
        ? {
            medicalRecordId: createdRecord._id,
            diagnosis: createdRecord.diagnosis,
            treatment: createdRecord.treatment,
          }
        : null,
    });
  } catch (error) {
    // Xử lý trường hợp tạo hồ sơ thành công nhưng phát sinh lỗi phía sau
    if (createdRecord) {
      await MedicalRecord.deleteOne({
        _id: createdRecord._id,
      }).catch(() => {});
    }

    console.log("Update exam result error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm lấy danh sách hồ sơ bệnh án của bệnh nhân
const getMyMedicalRecords = async (req, res) => {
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

    // 2. Tìm các lịch hẹn đã hoàn thành của bệnh nhân
    const appointments = await Appointment.find({
      patientId: patient._id,
      status: {
        $in: ["COMPLETED", "REVIEWED"],
      },
    })
      .populate("serviceId", "serviceName price duration")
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
      .sort({ appointmentDate: -1 });

    // 3. Lấy mã các lịch hẹn
    const appointmentIds = appointments.map((item) => item._id);

    // 4. Tìm hồ sơ bệnh án thuộc các lịch hẹn trên
    const records = await MedicalRecord.find({
      appointmentId: {
        $in: appointmentIds,
      },
    }).sort({ createdAt: -1 });

    // 5. Liên kết hồ sơ bệnh án với lịch hẹn
    const appointmentMap = new Map(
      appointments.map((item) => [item._id.toString(), item]),
    );

    // 6. Trả kết quả
    return res.status(200).json({
      success: true,
      total: records.length,

      medicalRecords: records.map((record) => {
        const appointment = appointmentMap.get(record.appointmentId.toString());

        const doctor = appointment?.timeSlotId?.scheduleId?.doctorId;

        return {
          medicalRecordId: record._id,
          appointmentId: record.appointmentId,

          serviceName: appointment?.serviceId?.serviceName,

          appointmentDate: appointment?.appointmentDate,

          doctor: doctor
            ? {
                fullName: doctor.fullName,
                specialization: doctor.specialization,
              }
            : null,

          time: appointment?.timeSlotId
            ? {
                startTime: appointment.timeSlotId.startTime,
                endTime: appointment.timeSlotId.endTime,
              }
            : null,

          diagnosis: record.diagnosis,
          treatment: record.treatment,
          createdAt: record.createdAt,
        };
      }),
    });
  } catch (error) {
    console.log("Get medical records error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm xem chi tiết một hồ sơ bệnh án
const getMedicalRecordById = async (req, res) => {
  try {
    // 1. Lấy mã hồ sơ bệnh án từ URL
    const { recordId } = req.params;

    // 2. Kiểm tra mã hồ sơ
    if (!mongoose.Types.ObjectId.isValid(recordId)) {
      return res.status(400).json({
        success: false,
        message: "Mã hồ sơ bệnh án không hợp lệ",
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

    // 4. Tìm hồ sơ bệnh án
    const record = await MedicalRecord.findById(recordId);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy hồ sơ bệnh án",
      });
    }

    // 5. Kiểm tra hồ sơ có thuộc bệnh nhân này không
    const appointment = await Appointment.findOne({
      _id: record.appointmentId,
      patientId: patient._id,
      status: {
        $in: ["COMPLETED", "REVIEWED"],
      },
    })
      .populate("serviceId", "serviceName price duration")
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

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy hồ sơ bệnh án của bạn",
      });
    }

    // 6. Lấy thông tin bác sĩ
    const doctor = appointment.timeSlotId?.scheduleId?.doctorId;

    // 7. Trả chi tiết hồ sơ bệnh án
    return res.status(200).json({
      success: true,

      medicalRecord: {
        medicalRecordId: record._id,
        appointmentId: appointment._id,

        service: appointment.serviceId
          ? {
              serviceName: appointment.serviceId.serviceName,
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

        time: appointment.timeSlotId
          ? {
              startTime: appointment.timeSlotId.startTime,
              endTime: appointment.timeSlotId.endTime,
            }
          : null,

        diagnosis: record.diagnosis,
        treatment: record.treatment,
        createdAt: record.createdAt,
      },
    });
  } catch (error) {
    console.log("Get medical record detail error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất hàm để Routes sử dụng
module.exports = {
  updateExamResult,
  getMyMedicalRecords,
  getMedicalRecordById,
};
