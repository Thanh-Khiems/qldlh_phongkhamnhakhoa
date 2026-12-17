
import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import api from "../services/api";
import "./Login.css";

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const successMessage = location.state?.successMessage;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      // Gửi thông tin đăng nhập đến Backend
      const response = await api.post("/auth/login", {
        email: email.trim(),
        password,
      });

      const data = response.data;

      if (!data.success || !data.token || !data.user) {
        throw new Error(data.message || "Đăng nhập không thành công");
      }

      // Xác định trang theo vai trò
      const role = data.user.role.toLowerCase();

      const rolePaths = {
        patient: "/patient",
        doctor: "/doctor",
        admin: "/admin",
      };

      const destination = rolePaths[role];

      if (!destination) {
        throw new Error("Vai trò tài khoản không hợp lệ");
      }

      // Lưu Token và thông tin tài khoản
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));

      // Chuyển đến trang tương ứng
      // navigate(destination, { replace: true });
      // Bệnh nhân trở về trang chủ
      // Bác sĩ và Admin vào Dashboard riêng
      if (role === "patient") {
        navigate("/", { replace: true });
      } else {
        navigate(destination, { replace: true });
      }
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
    <main className="auth-page">
      <section className="auth-card">
        <Link to="/" className="auth-brand">
          <span className="brand-icon">✚</span>
          <span>
            NhaKhoa<span className="brand-highlight">+</span>
          </span>
        </Link>

        <div className="auth-heading">
          <span className="eyebrow">CHÀO MỪNG BẠN</span>
          <h1>Đăng nhập</h1>
          <p>
            Đăng nhập để quản lý lịch hẹn và theo dõi thông tin
            chăm sóc răng miệng của bạn.
          </p>
        </div>

        {successMessage && (
          <p className="auth-success" role="status">
            {successMessage}. Vui lòng đăng nhập.
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="auth-field">
            <label htmlFor="email">Địa chỉ email</label>
            <input
              id="email"
              type="email"
              placeholder="Nhập email của bạn"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="password">Mật khẩu</label>
            <input
              id="password"
              type="password"
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          <div className="login-forgot-row">
            <Link to="/forgot-password">
              Quên mật khẩu?
            </Link>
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
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>

        <div className="auth-bottom">
          <p className="register-login">
            Chưa có tài khoản?
            <Link to="/register"> Đăng ký ngay</Link>
          </p>

          <Link to="/" className="auth-back">
            ← Trở về trang chủ
          </Link>
        </div>

      </section>
    </main>
  );
}

export default Login;
