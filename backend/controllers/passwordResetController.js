const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const User = require("../models/User.js");
const PasswordResetOTP = require("../models/PasswordResetOTP.js");
const { sendOTPEmail } = require("../config/mailer.js");

// Thời hạn OTP: 5 phút
const OTP_EXPIRY_TIME = 5 * 60 * 1000;

// Số lần nhập OTP sai tối đa
const MAX_OTP_ATTEMPTS = 5;

// Thời hạn resetToken: 10 phút
const RESET_TOKEN_EXPIRY_TIME = 10 * 60 * 1000;

// Khoảng cách tối thiểu giữa hai lần gửi OTP: 60 giây
const RESEND_COOLDOWN = 60 * 1000;

// Mã hóa OTP bằng OTP_SECRET
const hashOTP = (email, otp) => {
  const secret = process.env.OTP_SECRET;

  if (!secret) {
    throw new Error("Chưa cấu hình OTP_SECRET");
  }

  return crypto
    .createHmac("sha256", secret)
    .update(`${email}:${otp}`)
    .digest("hex");
};

// API gửi OTP khôi phục mật khẩu
const requestPasswordResetOTP = async (req, res) => {
  try {
    const { email } = req.body || {};

    // 1. Kiểm tra email
    if (
      typeof email !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Email không hợp lệ",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Kiểm tra cấu hình khóa bí mật
    if (!process.env.OTP_SECRET) {
      throw new Error("Chưa cấu hình OTP_SECRET");
    }

    // 2. Tìm tài khoản theo email
    const user = await User.findOne({
      email: normalizedEmail,
    }).select("_id isActive");

    // Không tiết lộ email có tồn tại hay không
    const successResponse = {
      success: true,
      message:
        "Nếu email đã đăng ký và hợp lệ, hệ thống sẽ gửi mã OTP đến email của bạn.",
    };

    if (!user || !user.isActive) {
      return res.status(200).json(successResponse);
    }

    // 3. Kiểm tra thời gian gửi OTP gần nhất
    const existingOTP = await PasswordResetOTP.findOne({
      email: normalizedEmail,
    });

    const now = new Date();

    if (
      existingOTP &&
      existingOTP.expiresAt > now &&
      existingOTP.lastSentAt &&
      now.getTime() - existingOTP.lastSentAt.getTime() < RESEND_COOLDOWN
    ) {
      return res.status(200).json(successResponse);
    }

    // 4. Tạo OTP ngẫu nhiên gồm 6 chữ số
    const otp = crypto.randomInt(0, 1000000).toString().padStart(6, "0");

    // Mã hóa OTP trước khi lưu MongoDB
    const otpHash = hashOTP(normalizedEmail, otp);

    // 5. Lưu OTP vào MongoDB
    await PasswordResetOTP.updateOne(
      { email: normalizedEmail },
      {
        $set: {
          otpHash,
          expiresAt: new Date(now.getTime() + OTP_EXPIRY_TIME),
          attempts: 0,
          lastSentAt: now,
          resetTokenHash: null,
          resetTokenExpiresAt: null,
        },
      },
      {
        upsert: true,
        runValidators: true,
      },
    );

    // 6. Gửi OTP đến email người dùng
    try {
      await sendOTPEmail(normalizedEmail, otp);
    } catch (mailError) {
      // Xóa OTP vừa tạo nếu gửi email thất bại
      await PasswordResetOTP.deleteOne({
        email: normalizedEmail,
        otpHash,
      });

      throw mailError;
    }

    // 7. Trả kết quả thành công
    return res.status(200).json(successResponse);
  } catch (error) {
    console.log("Request password reset OTP error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau.",
    });
  }
};

// Mã hóa token đặt lại mật khẩu
const hashResetToken = (token) => {
  return crypto
    .createHmac("sha256", process.env.OTP_SECRET)
    .update(`reset:${token}`)
    .digest("hex");
};

// API xác minh OTP khôi phục mật khẩu
const verifyPasswordResetOTP = async (req, res) => {
  try {
    const { email, otp } = req.body || {};

    // 1. Kiểm tra dữ liệu đầu vào
    if (
      typeof email !== "string" ||
      typeof otp !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "Email hoặc mã OTP không hợp lệ.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Kiểm tra khóa bí mật
    if (!process.env.OTP_SECRET) {
      throw new Error("Chưa cấu hình OTP_SECRET");
    }

    // 2. Tìm thông tin OTP trong MongoDB
    const otpRecord = await PasswordResetOTP.findOne({
      email: normalizedEmail,
    });

    if (!otpRecord || !otpRecord.otpHash) {
      return res.status(400).json({
        success: false,
        message: "Mã OTP không hợp lệ hoặc đã hết hạn.",
      });
    }

    const now = new Date();

    // 3. Kiểm tra thời hạn OTP
    if (otpRecord.expiresAt <= now) {
      return res.status(400).json({
        success: false,
        message: "Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.",
      });
    }

    // 4. Kiểm tra số lần nhập OTP sai
    if (otpRecord.attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message:
          "Bạn đã nhập sai OTP quá số lần cho phép. Vui lòng yêu cầu mã mới.",
      });
    }

    // 5. So sánh OTP người dùng nhập với OTP đã mã hóa
    const inputHash = hashOTP(normalizedEmail, otp);

    const inputBuffer = Buffer.from(inputHash, "hex");
    const storedBuffer = Buffer.from(otpRecord.otpHash, "hex");

    const isOTPValid =
      inputBuffer.length === storedBuffer.length &&
      crypto.timingSafeEqual(inputBuffer, storedBuffer);

    // 6. Nếu OTP sai, tăng số lần nhập sai
    if (!isOTPValid) {
      const nextAttempts = otpRecord.attempts + 1;

      await PasswordResetOTP.updateOne(
        {
          _id: otpRecord._id,
          otpHash: otpRecord.otpHash,
          attempts: { $lt: MAX_OTP_ATTEMPTS },
        },
        {
          $set: {
            attempts: nextAttempts,
            ...(nextAttempts >= MAX_OTP_ATTEMPTS ? { otpHash: null } : {}),
          },
        },
      );

      return res.status(nextAttempts >= MAX_OTP_ATTEMPTS ? 429 : 400).json({
        success: false,
        message:
          nextAttempts >= MAX_OTP_ATTEMPTS
            ? "Bạn đã nhập sai OTP quá số lần cho phép. Vui lòng yêu cầu mã mới."
            : `Mã OTP không chính xác. Bạn còn ${MAX_OTP_ATTEMPTS - nextAttempts} lần thử.`,
      });
    }

    // 7. Tạo token ngẫu nhiên sau khi OTP chính xác
    const resetToken = crypto.randomBytes(32).toString("hex");

    const resetTokenHash = hashResetToken(resetToken);

    const resetTokenExpiresAt = new Date(
      now.getTime() + RESET_TOKEN_EXPIRY_TIME,
    );

    // 8. Đánh dấu OTP đã sử dụng và lưu token đặt lại mật khẩu
    const updateResult = await PasswordResetOTP.updateOne(
      {
        _id: otpRecord._id,
        otpHash: otpRecord.otpHash,
        attempts: { $lt: MAX_OTP_ATTEMPTS },
        expiresAt: { $gt: now },
        resetTokenHash: null,
      },
      {
        $set: {
          otpHash: null,
          attempts: 0,
          resetTokenHash,
          resetTokenExpiresAt,
          expiresAt: resetTokenExpiresAt,
        },
      },
    );

    // Nếu OTP đã được xử lý ở một yêu cầu khác
    if (updateResult.modifiedCount !== 1) {
      return res.status(400).json({
        success: false,
        message: "Mã OTP không hợp lệ hoặc đã được sử dụng.",
      });
    }

    // 9. Trả token cho Frontend sử dụng ở bước đặt mật khẩu mới
    return res.status(200).json({
      success: true,
      message: "Xác minh OTP thành công.",
      resetToken,
    });
  } catch (error) {
    console.log("Verify password reset OTP error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể xác minh OTP lúc này. Vui lòng thử lại sau.",
    });
  }
};

// API đặt lại mật khẩu sau khi xác minh OTP
const resetPassword = async (req, res) => {
  try {
    const { email, resetToken, newPassword, confirmPassword } = req.body || {};

    // 1. Kiểm tra dữ liệu đầu vào
    if (
      typeof email !== "string" ||
      typeof resetToken !== "string" ||
      typeof newPassword !== "string" ||
      typeof confirmPassword !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "Thông tin đặt lại mật khẩu không hợp lệ.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 2. Kiểm tra độ dài mật khẩu
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới phải có ít nhất 8 ký tự.",
      });
    }

    // 3. Kiểm tra xác nhận mật khẩu
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu xác nhận không khớp.",
      });
    }

    // 4. Kiểm tra cấu hình khóa bí mật
    if (!process.env.OTP_SECRET) {
      throw new Error("Chưa cấu hình OTP_SECRET");
    }

    // 5. Tìm tài khoản
    const user = await User.findOne({
      email: normalizedEmail,
    }).select("_id isActive");

    if (!user || !user.isActive) {
      return res.status(400).json({
        success: false,
        message: "Yêu cầu đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
      });
    }

    // 6. Mã hóa resetToken để đối chiếu với MongoDB
    const tokenHash = hashResetToken(resetToken);
    const now = new Date();

    // 7. Mã hóa mật khẩu mới bằng bcrypt
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // 8. Kiểm tra và sử dụng resetToken đúng một lần
    const tokenResult = await PasswordResetOTP.updateOne(
      {
        email: normalizedEmail,
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { $gt: now },
        expiresAt: { $gt: now },
      },
      {
        $set: {
          resetTokenHash: null,
          resetTokenExpiresAt: null,
          otpHash: null,
        },
      },
    );

    // Token sai, hết hạn hoặc đã được sử dụng
    if (tokenResult.modifiedCount !== 1) {
      return res.status(400).json({
        success: false,
        message: "Yêu cầu đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.",
      });
    }

    // 9. Cập nhật mật khẩu trong MongoDB
    const updateResult = await User.updateOne(
      {
        _id: user._id,
        isActive: true,
      },
      {
        $set: {
          password: hashedPassword,
        },
      },
      {
        runValidators: true,
      },
    );

    if (updateResult.modifiedCount !== 1) {
      throw new Error("Không thể cập nhật mật khẩu người dùng");
    }

    // 10. Xóa dữ liệu OTP sau khi đặt lại mật khẩu thành công
    await PasswordResetOTP.deleteOne({
      email: normalizedEmail,
    });

    return res.status(200).json({
      success: true,
      message:
        "Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.",
    });
  } catch (error) {
    console.log("Reset password error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể đặt lại mật khẩu lúc này. Vui lòng thử lại sau.",
    });
  }
};

// Xuất Controller
module.exports = {
  requestPasswordResetOTP,
  verifyPasswordResetOTP,
  resetPassword,
};
