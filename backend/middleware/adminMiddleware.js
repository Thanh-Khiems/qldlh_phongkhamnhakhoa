const User = require("../models/User.js");

// Hàm kiểm tra người dùng có quyền Admin hay không
const adminMiddleware = async (req, res, next) => {
  try {
    // 1. Tìm tài khoản dựa vào userId đã được authMiddleware xác thực
    const user = await User.findById(req.userId).populate("roleId");

    // 2. Kiểm tra tài khoản có tồn tại không
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Không tìm thấy tài khoản",
      });
    }

    // 3. Kiểm tra tài khoản có đang hoạt động không
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản đã bị khóa",
      });
    }

    // 4. Kiểm tra vai trò có phải Admin không
    if (!user.roleId || user.roleId.roleName !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền truy cập chức năng này",
      });
    }

    // 5. Cho phép tiếp tục xử lý API
    next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Lỗi kiểm tra quyền Admin",
    });
  }
};

module.exports = adminMiddleware;
