// Import các Model cần sử dụng
const mongoose = require("mongoose");
const TimeSlot = require("../models/TimeSlot.js");
const Patient = require("../models/Patient.js");

// Hàm giữ chỗ khung giờ
const holdSlot = async (req, res) => {
  try {
    // 1. Lấy mã khung giờ từ URL
    const { slotId } = req.params;

    // 2. Kiểm tra mã khung giờ có hợp lệ không
    if (!mongoose.Types.ObjectId.isValid(slotId)) {
      return res.status(400).json({
        success: false,
        message: "Mã khung giờ không hợp lệ",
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

    // 4. Tìm khung giờ và lịch làm việc tương ứng
    const slot = await TimeSlot.findById(slotId).populate("scheduleId");

    if (!slot) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy khung giờ",
      });
    }

    // Kiểm tra lịch làm việc có đang hoạt động không
    if (!slot.scheduleId || !slot.scheduleId.status) {
      return res.status(400).json({
        success: false,
        message: "Lịch làm việc của bác sĩ không hợp lệ",
      });
    }

    const now = new Date();

    // 5. Lấy ngày và giờ hiện tại theo múi giờ Việt Nam
    const vietnamParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);

    // Lấy giá trị từng thành phần ngày giờ
    const getVnPart = (type) =>
      vietnamParts.find((item) => item.type === type).value;

    // Tạo chuỗi ngày YYYY-MM-DD
    const vietnamDate = `${getVnPart("year")}-${getVnPart("month")}-${getVnPart("day")}`;

    // Tạo chuỗi giờ HH:mm
    const vietnamTime = `${getVnPart("hour")}:${getVnPart("minute")}`;

    // Lấy ngày làm việc của lịch bác sĩ
    const scheduleDate = slot.scheduleId.workDate.toISOString().slice(0, 10);

    // Chặn giữ chỗ nếu ngày khám đã qua
    if (scheduleDate < vietnamDate) {
      return res.status(409).json({
        success: false,
        message: "Ngày khám đã qua, không thể giữ khung giờ",
      });
    }

    // Chặn giữ chỗ nếu khung giờ hôm nay đã bắt đầu
    if (scheduleDate === vietnamDate && slot.startTime <= vietnamTime) {
      return res.status(409).json({
        success: false,
        message: "Khung giờ đã bắt đầu, không thể giữ chỗ",
      });
    }

    // 6. Giải phóng những khung giờ bệnh nhân này
    // đã giữ nhưng bị hết thời gian
    await TimeSlot.updateMany(
      {
        lockedByPatientId: patient._id,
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

    // 7. Kiểm tra bệnh nhân có đang giữ khung giờ khác không
    const activeHold = await TimeSlot.findOne({
      lockedByPatientId: patient._id,
      status: "LOCKED",
      lockedUntil: { $gt: now },
    });

    if (activeHold) {
      // Nếu đang giữ chính khung giờ này
      if (activeHold._id.equals(slot._id)) {
        return res.status(200).json({
          success: true,
          message: "Bạn đang giữ khung giờ này",
          lockedUntil: activeHold.lockedUntil,
        });
      }

      return res.status(409).json({
        success: false,
        message: "Bạn đang giữ một khung giờ khác",
      });
    }

    // 8. Tính thời gian giữ chỗ 5 phút
    const lockedUntil = new Date(now.getTime() + 5 * 60 * 1000);

    // 9. Khóa khung giờ nếu vẫn còn trống
    const updatedSlot = await TimeSlot.findOneAndUpdate(
      {
        _id: slotId,
        $or: [
          { status: "AVAILABLE" },
          {
            status: "LOCKED",
            lockedUntil: { $lte: now },
          },
        ],
      },
      {
        $set: {
          status: "LOCKED",
          lockedUntil: lockedUntil,
          lockedByPatientId: patient._id,
        },
      },
      { new: true },
    );

    // Nếu có người khác giữ hoặc đã đặt khung giờ
    if (!updatedSlot) {
      return res.status(409).json({
        success: false,
        message: "Khung giờ này không còn trống",
      });
    }

    // 10. Trả kết quả thành công
    return res.status(200).json({
      success: true,
      message: "Giữ chỗ thành công trong 5 phút",
      slotId: updatedSlot._id,
      status: updatedSlot.status,
      lockedUntil: updatedSlot.lockedUntil,
    });
  } catch (error) {
    console.log("Hold slot error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất hàm để Route sử dụng
module.exports = { holdSlot };
