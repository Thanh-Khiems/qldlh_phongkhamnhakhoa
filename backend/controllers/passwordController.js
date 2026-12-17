const bcrypt = require("bcryptjs");
const User = require("../models/User.js");

// API đổi mật khẩu của tài khoản đang đăng nhập
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    // 1. Kiểm tra thông tin đầu vào
    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      typeof confirmPassword !== "string" ||
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập đầy đủ thông tin mật khẩu.",
      });
    }

    // 2. Kiểm tra độ dài mật khẩu mới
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

    // 4. Tìm tài khoản từ Token đăng nhập
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản.",
      });
    }

    // 5. Kiểm tra tài khoản có đang hoạt động không
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản đã bị khóa.",
      });
    }

    // 6. Kiểm tra mật khẩu hiện tại
    const isCurrentPasswordCorrect = await bcrypt.compare(
      currentPassword,
      user.password,
    );

    if (!isCurrentPasswordCorrect) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu hiện tại không chính xác.",
      });
    }

    // 7. Không cho sử dụng lại mật khẩu hiện tại
    const isSamePassword = await bcrypt.compare(newPassword, user.password);

    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu mới phải khác mật khẩu hiện tại.",
      });
    }

    // 8. Mã hóa mật khẩu mới
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // 9. Cập nhật mật khẩu cho chính tài khoản này
    const updateResult = await User.updateOne(
      {
        _id: user._id,
        password: user.password,
        isActive: true,
      },
      {
        $set: {
          password: hashedPassword,
        },
      },
    );

    if (updateResult.modifiedCount !== 1) {
      return res.status(409).json({
        success: false,
        message:
          "Mật khẩu đã thay đổi hoặc tài khoản không còn hợp lệ. Vui lòng thử lại.",
      });
    }

    // 10. Trả kết quả
    return res.status(200).json({
      success: true,
      message: "Đổi mật khẩu thành công.",
    });
  } catch (error) {
    console.log("Change password error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể đổi mật khẩu lúc này. Vui lòng thử lại sau.",
    });
  }
};

// Xuất Controller
module.exports = {
  changePassword,
};
