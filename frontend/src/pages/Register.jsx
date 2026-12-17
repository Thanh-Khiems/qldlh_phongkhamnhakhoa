
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import "./Register.css";

function Register() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    dateOfBirth: "",
    gender: "",
    address: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (formData.password.length < 8) {
      setError("Mật khẩu phải có ít nhất 8 ký tự");
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError("Mật khẩu xác nhận không khớp");
      return;
    }

    setLoading(true);

    try {
      const payload = {
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
      };

      // Chỉ gửi các thông tin bổ sung khi người dùng đã nhập
      if (formData.dateOfBirth) {
        payload.dateOfBirth = formData.dateOfBirth;
      }

      if (formData.gender) {
        payload.gender = formData.gender;
      }

      if (formData.address.trim()) {
        payload.address = formData.address.trim();
      }

      const response = await api.post("/auth/register", payload);

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Đăng ký không thành công"
        );
      }

      // Đăng ký thành công, chuyển về trang đăng nhập
      navigate("/login", {
        replace: true,
        state: {
          successMessage: response.data.message,
        },
      });
    } catch (error) {
      setError(
        error.response?.data?.message ||
        error.message ||
        "Không thể kết nối máy chủ"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page register-page">
      <section className="auth-card register-card">
        <Link to="/" className="auth-brand">
          <span className="brand-icon">✚</span>
          <span>
            NhaKhoa<span className="brand-highlight">+</span>
          </span>
        </Link>

        <div className="auth-heading">
          <span className="eyebrow">TẠO TÀI KHOẢN MỚI</span>
          <h1>Đăng ký</h1>
          <p>
            Tạo tài khoản để bắt đầu quản lý lịch hẹn
            và chăm sóc sức khỏe răng miệng.
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="register-grid">
            <div className="auth-field register-full">
              <label htmlFor="fullName">Họ và tên *</label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                placeholder="Nhập họ và tên"
                value={formData.fullName}
                onChange={handleChange}
                autoComplete="name"
                required
              />
            </div>

            <div className="auth-field register-full">
              <label htmlFor="email">Địa chỉ email *</label>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="example@email.com"
                value={formData.email}
                onChange={handleChange}
                autoComplete="email"
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="phone">Số điện thoại *</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                placeholder="Nhập số điện thoại"
                value={formData.phone}
                onChange={handleChange}
                autoComplete="tel"
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="dateOfBirth">Ngày sinh</label>
              <input
                id="dateOfBirth"
                name="dateOfBirth"
                type="date"
                value={formData.dateOfBirth}
                onChange={handleChange}
              />
            </div>

            <div className="auth-field register-full">
              <label htmlFor="gender">Giới tính</label>
              <select
                id="gender"
                name="gender"
                value={formData.gender}
                onChange={handleChange}
              >
                <option value="">Chọn giới tính</option>
                <option value="Nam">Nam</option>
                <option value="Nữ">Nữ</option>
                <option value="Khác">Khác</option>
              </select>
            </div>

            <div className="auth-field register-full">
              <label htmlFor="address">Địa chỉ</label>
              <input
                id="address"
                name="address"
                type="text"
                placeholder="Nhập địa chỉ của bạn"
                value={formData.address}
                onChange={handleChange}
                autoComplete="street-address"
              />
            </div>

            <div className="auth-field register-full">
              <label htmlFor="password">Mật khẩu *</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Ít nhất 8 ký tự"
                value={formData.password}
                onChange={handleChange}
                autoComplete="new-password"
                required
              />
            </div>

            <div className="auth-field register-full">
              <label htmlFor="confirmPassword">Xác nhận mật khẩu *</label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                placeholder="Nhập lại mật khẩu"
                value={formData.confirmPassword}
                onChange={handleChange}
                autoComplete="new-password"
                required
              />
            </div>
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading ? "Đang đăng ký..." : "Tạo tài khoản"}
          </button>
        </form>

        <div className="register-login">
          Đã có tài khoản?
          <Link to="/login"> Đăng nhập</Link>
        </div>

        <div className="auth-bottom">
          <Link to="/" className="auth-back">
            ← Trở về trang chủ
          </Link>
        </div>
      </section>
    </main>
  );
}

export default Register;
