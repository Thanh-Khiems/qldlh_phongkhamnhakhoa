// Import các Model cần sử dụng
const User = require("../models/User.js");
const Role = require("../models/Role.js");
const Patient = require("../models/Patient.js");

// Thư viện JWT để tạo và xác thực Token
const jwt = require("jsonwebtoken");

// Import thư viện mã hóa mật khẩu
const bcrypt = require("bcryptjs");

// Hàm xử lý đăng ký tài khoản
const register = async (req, res) => {
  try {
    // Lấy thông tin người dùng gửi lên từ Request Body
    const { email, password, fullName, phone, dateOfBirth, gender, address } =
      req.body || {};

    // 1. Kiểm tra các thông tin bắt buộc
    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      typeof fullName !== "string" ||
      !fullName.trim() ||
      typeof phone !== "string" ||
      !phone.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập đầy đủ thông tin",
      });
    }

    // Kiểm tra độ dài mật khẩu
    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Mật khẩu phải có ít nhất 8 ký tự",
      });
    }

    // Chuẩn hóa email để tránh khác biệt chữ hoa, chữ thường
    const normalizedEmail = email.trim().toLowerCase();

    // 2. Kiểm tra email đã tồn tại chưa
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email đã được sử dụng",
      });
    }

    // 3. Tìm vai trò Patient trong Collection roles
    const patientRole = await Role.findOne({
      roleName: "patient",
    });

    if (!patientRole) {
      return res.status(500).json({
        success: false,
        message: "Không tìm thấy vai trò bệnh nhân",
      });
    }

    // 4. Mã hóa mật khẩu trước khi lưu
    const hashedPassword = await bcrypt.hash(password, 10);

    // 5. Tạo tài khoản trong Collection users
    const user = await User.create({
      email: normalizedEmail,
      password: hashedPassword,
      roleId: patientRole._id,
    });

    try {
      // 6. Tạo hồ sơ bệnh nhân trong Collection patients
      const patient = await Patient.create({
        userId: user._id,
        fullName: fullName.trim(),
        phone: phone.trim(),
        dateOfBirth,
        gender,
        address,
      });

      // 7. Trả kết quả đăng ký thành công
      return res.status(201).json({
        success: true,
        message: "Đăng ký tài khoản thành công",
        data: {
          userId: user._id,
          patientId: patient._id,
          email: user.email,
          role: "patient",
        },
      });
    } catch (error) {
      // Nếu tạo hồ sơ bệnh nhân thất bại,
      // xóa tài khoản vừa tạo để tránh dữ liệu bị thiếu
      await User.deleteOne({ _id: user._id });
      throw error;
    }
  } catch (error) {
    console.log("Register error:", error.message);

    // Xử lý trường hợp dữ liệu bị trùng
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email đã được sử dụng",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm xử lý đăng nhập tài khoản
const login = async (req, res) => {
  try {
    // Lấy email và mật khẩu người dùng gửi lên
    const { email, password } = req.body || {};

    // 1. Kiểm tra thông tin đầu vào
    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      password.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng nhập email và mật khẩu",
      });
    }

    // Chuẩn hóa email
    const normalizedEmail = email.trim().toLowerCase();

    // 2. Tìm tài khoản trong Collection users
    // populate dùng để lấy thông tin vai trò từ Collection roles
    const user = await User.findOne({
      email: normalizedEmail,
    }).populate("roleId", "roleName");

    // Không tìm thấy tài khoản
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Email hoặc mật khẩu không chính xác",
      });
    }

    // 3. Kiểm tra tài khoản có đang hoạt động không
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản đã bị khóa",
      });
    }

    // 4. So sánh mật khẩu nhập vào với mật khẩu đã mã hóa
    const isPasswordCorrect = await bcrypt.compare(password, user.password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Email hoặc mật khẩu không chính xác",
      });
    }

    // Kiểm tra tài khoản đã được gán vai trò hợp lệ chưa
    if (
      !user.roleId ||
      typeof user.roleId.roleName !== "string" ||
      !user.roleId.roleName.trim()
    ) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản chưa được gán vai trò hợp lệ",
      });
    }

    // Lấy họ tên bệnh nhân từ hồ sơ cá nhân
    let fullName = "";

    if (user.roleId.roleName === "patient") {
      const patient = await Patient.findOne({
        userId: user._id,
      }).select("fullName");

      fullName = patient?.fullName || "";
    }

    // 5. Tạo JWT Token sau khi đăng nhập thành công
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    // 6. Trả kết quả về Frontend
    return res.status(200).json({
      success: true,
      message: "Đăng nhập thành công",
      token: token,
      user: {
        id: user._id,
        email: user.email,
        role: user.roleId.roleName,
        fullName: fullName,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.log("Login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm lấy thông tin tài khoản hiện tại
const getMe = async (req, res) => {
  try {
    // 1. Tìm tài khoản theo userId lấy từ Token
    const user = await User.findById(req.userId)
      .select("-password")
      .populate("roleId", "roleName");

    // 2. Kiểm tra tài khoản có tồn tại không
    if (!user) {
      return res.status(404).json({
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

    // Lấy họ tên nếu tài khoản thuộc vai trò bệnh nhân
    // Lấy hồ sơ cá nhân nếu tài khoản thuộc vai trò bệnh nhân
    let patientProfile = null;

    if (user.roleId?.roleName === "patient") {
      const patient = await Patient.findOne({
        userId: user._id,
      }).select("fullName phone dateOfBirth gender address medicalNote");

      if (!patient) {
        return res.status(404).json({
          success: false,
          message: "Không tìm thấy hồ sơ bệnh nhân",
        });
      }

      patientProfile = {
        fullName: patient.fullName,
        phone: patient.phone,
        dateOfBirth: patient.dateOfBirth,
        gender: patient.gender,
        address: patient.address,
        medicalNote: patient.medicalNote,
      };
    }

    // 4. Trả thông tin tài khoản về Frontend
    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        email: user.email,
        role: user.roleId.roleName,
        isActive: user.isActive,

        // Thông tin cá nhân bệnh nhân
        fullName: patientProfile?.fullName || "",
        phone: patientProfile?.phone || "",
        dateOfBirth: patientProfile?.dateOfBirth || null,
        gender: patientProfile?.gender || "",
        address: patientProfile?.address || "",
        medicalNote: patientProfile?.medicalNote || "",
      },
    });
  } catch (error) {
    console.log("Get user error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Hàm cập nhật thông tin cá nhân của bệnh nhân
const updatePatientProfile = async (req, res) => {
  try {
    // 1. Tìm tài khoản hiện tại từ Token
    const user = await User.findById(req.userId).populate("roleId", "roleName");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy tài khoản",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản đã bị khóa",
      });
    }

    // 2. Chỉ cho phép tài khoản bệnh nhân cập nhật hồ sơ
    if (user.roleId?.roleName !== "patient") {
      return res.status(403).json({
        success: false,
        message: "Chỉ bệnh nhân mới được cập nhật hồ sơ cá nhân",
      });
    }

    // 3. Chỉ tiếp nhận 5 trường được phép chỉnh sửa
    const { fullName, phone, dateOfBirth, gender, address } = req.body || {};

    const updates = {};

    // Họ và tên
    if (fullName !== undefined) {
      if (typeof fullName !== "string" || !fullName.trim()) {
        return res.status(400).json({
          success: false,
          message: "Họ và tên không được để trống",
        });
      }

      updates.fullName = fullName.trim();
    }

    // Số điện thoại
    if (phone !== undefined) {
      if (typeof phone !== "string" || !phone.trim()) {
        return res.status(400).json({
          success: false,
          message: "Số điện thoại không được để trống",
        });
      }

      updates.phone = phone.trim();
    }

    // Ngày sinh
    if (dateOfBirth !== undefined) {
      if (dateOfBirth === null || dateOfBirth === "") {
        updates.dateOfBirth = null;
      } else {
        // Chỉ chấp nhận định dạng YYYY-MM-DD
        if (
          typeof dateOfBirth !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)
        ) {
          return res.status(400).json({
            success: false,
            message: "Ngày sinh không đúng định dạng",
          });
        }

        const [year, month, day] = dateOfBirth.split("-").map(Number);

        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        // Kiểm tra ngày có tồn tại trên lịch hay không
        if (
          parsedDate.getUTCFullYear() !== year ||
          parsedDate.getUTCMonth() !== month - 1 ||
          parsedDate.getUTCDate() !== day
        ) {
          return res.status(400).json({
            success: false,
            message: "Ngày sinh không hợp lệ",
          });
        }

        // Không cho phép ngày sinh ở tương lai
        const today = new Date();
        today.setUTCHours(0, 0, 0, 0);

        if (parsedDate > today) {
          return res.status(400).json({
            success: false,
            message: "Ngày sinh không được ở tương lai",
          });
        }

        updates.dateOfBirth = parsedDate;
      }
    }

    // Giới tính
    if (gender !== undefined) {
      const allowedGenders = ["Nam", "Nữ", "Khác", ""];

      if (typeof gender !== "string" || !allowedGenders.includes(gender)) {
        return res.status(400).json({
          success: false,
          message: "Giới tính không hợp lệ",
        });
      }

      updates.gender = gender;
    }

    // Địa chỉ
    if (address !== undefined) {
      if (typeof address !== "string") {
        return res.status(400).json({
          success: false,
          message: "Địa chỉ không hợp lệ",
        });
      }

      updates.address = address.trim();
    }

    // 4. Kiểm tra có dữ liệu cần cập nhật không
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Không có thông tin cần cập nhật",
      });
    }

    // 5. Chỉ cập nhật hồ sơ liên kết với tài khoản hiện tại
    const patient = await Patient.findOneAndUpdate(
      { userId: user._id },
      { $set: updates },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy hồ sơ bệnh nhân",
      });
    }

    // 6. Trả thông tin mới về Frontend
    return res.status(200).json({
      success: true,
      message: "Cập nhật thông tin cá nhân thành công",
      user: {
        id: user._id,
        email: user.email,
        role: user.roleId.roleName,
        isActive: user.isActive,
        fullName: patient.fullName,
        phone: patient.phone,
        dateOfBirth: patient.dateOfBirth,
        gender: patient.gender,
        address: patient.address,
        medicalNote: patient.medicalNote,
      },
    });
  } catch (error) {
    console.log("Update patient profile error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Lỗi máy chủ",
    });
  }
};

// Xuất các hàm để Route sử dụng
module.exports = { register, login, getMe, updatePatientProfile };
