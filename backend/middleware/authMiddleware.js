const jwt = require("jsonwebtoken");
const User = require("../models/User.js");

// Kiểm tra JWT và trạng thái tài khoản trên MongoDB
const authMiddleware = async (req, res, next) => {
  // 1. Lấy Token từ Header
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Vui lòng đăng nhập",
    });
  }

  // 2. Xác thực JWT
  let decoded;

  try {
    const token = authHeader.split(" ")[1];

    decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.userId) {
      return res.status(401).json({
        success: false,
        message: "Token không hợp lệ",
      });
    }
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Token không hợp lệ hoặc đã hết hạn",
    });
  }

  // 3. Kiểm tra tài khoản hiện tại trong MongoDB
  try {
    const user = await User.findById(decoded.userId).select("isActive");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Tài khoản không còn tồn tại",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.",
      });
    }

    // 4. Gán mã tài khoản cho request
    req.userId = user._id;

    return next();
  } catch (error) {
    console.log("Auth middleware error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Không thể xác thực tài khoản",
    });
  }
};

module.exports = authMiddleware;
