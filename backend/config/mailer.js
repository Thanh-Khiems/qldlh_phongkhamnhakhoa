const nodemailer = require("nodemailer");

// Tạo kết nối Gmail SMTP
const createTransporter = () => {
  const mailUser = process.env.MAIL_USER?.trim();
  const mailPassword = process.env.MAIL_APP_PASSWORD?.replace(/\s/g, "");

  // Kiểm tra cấu hình Gmail
  if (!mailUser || !mailPassword) {
    throw new Error("Chưa cấu hình MAIL_USER hoặc MAIL_APP_PASSWORD");
  }

  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: mailUser,
      pass: mailPassword,
    },
  });
};

// Kiểm tra kết nối Gmail SMTP
const verifyMailConfig = async () => {
  const transporter = createTransporter();

  await transporter.verify();

  return true;
};

// Gửi email chứa mã OTP
const sendOTPEmail = async (email, otp) => {
  const transporter = createTransporter();

  const mailUser = process.env.MAIL_USER.trim();

  // Gửi email OTP đến người dùng
  const result = await transporter.sendMail({
    from: `"NhaKhoa+" <${mailUser}>`,
    to: email.trim().toLowerCase(),
    subject: "Mã OTP khôi phục mật khẩu - NhaKhoa+",

    text: `
Xin chào!

Mã OTP khôi phục mật khẩu của bạn là: ${otp}

Mã OTP có hiệu lực trong 5 phút.

Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.
    `,

    html: `
      <div style="font-family: Arial, sans-serif; max-width: 500px;">
        <h2 style="color: #1686b8;">NhaKhoa+</h2>

        <p>Xin chào!</p>

        <p>Mã OTP khôi phục mật khẩu của bạn là:</p>

        <h1 style="letter-spacing: 6px; color: #1686b8;">
          ${otp}
        </h1>

        <p>Mã OTP có hiệu lực trong <b>5 phút</b>.</p>

        <p>
          Nếu bạn không thực hiện yêu cầu này,
          vui lòng bỏ qua email.
        </p>
      </div>
    `,
  });

  return result;
};

// Xuất các hàm để Controller sử dụng
module.exports = {
  sendOTPEmail,
  verifyMailConfig,
};
