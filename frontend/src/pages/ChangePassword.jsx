
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import "./ChangePassword.css";

// Xác định trang chính theo vai trò tài khoản
const getDashboardPath = () => {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const role = user.role?.toLowerCase();

    if (role === "doctor") return "/doctor";
    if (role === "admin") return "/admin";

    return "/patient";
  } catch {
    return "/";
  }
};

function ChangePassword() {
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Gửi yêu cầu đổi mật khẩu đến Backend
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    // Kiểm tra độ dài mật khẩu mới
    if (newPassword.length < 8) {
      setError("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }

    // Kiểm tra hai mật khẩu mới có khớp nhau không
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.patch(
        "/auth/change-password",
        {
          currentPassword,
          newPassword,
          confirmPassword,
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Đổi mật khẩu thất bại."
        );
      }

      // Xóa phiên đăng nhập hiện tại để yêu cầu đăng nhập lại
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      // Chuyển về trang đăng nhập
      navigate("/login", {
        replace: true,
        state: {
          successMessage: "Đổi mật khẩu thành công",
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Không thể đổi mật khẩu. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="change-password-page">
      <div className="change-password-heading">
        <div>
          <p className="change-password-eyebrow">
            BẢO MẬT TÀI KHOẢN
          </p>

          <h1>Đổi mật khẩu</h1>

          <p>
            Cập nhật mật khẩu để bảo vệ tài khoản NhaKhoa+.
          </p>
        </div>
      </div>

      <div className="change-password-card">
        <div className="change-password-card-heading">
          <div className="change-password-icon">
            🔒
          </div>

          <div>
            <h2>Thông tin mật khẩu</h2>
            <p>
              Vui lòng xác nhận mật khẩu hiện tại trước khi thay đổi.
            </p>
          </div>
        </div>

        {message && (
          <div
            className="change-password-alert success"
            role="status"
          >
            {message}
          </div>
        )}

        {error && (
          <div
            className="change-password-alert error"
            role="alert"
          >
            {error}
          </div>
        )}

        <form
          className="change-password-form"
          onSubmit={handleSubmit}
        >
          <div className="change-password-field">
            <label htmlFor="current-password">
              Mật khẩu hiện tại
            </label>

            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              placeholder="Nhập mật khẩu hiện tại"
              value={currentPassword}
              onChange={(event) =>
                setCurrentPassword(event.target.value)
              }
              required
            />
          </div>

          <div className="change-password-field">
            <label htmlFor="new-password">
              Mật khẩu mới
            </label>

            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              placeholder="Nhập mật khẩu mới"
              value={newPassword}
              onChange={(event) =>
                setNewPassword(event.target.value)
              }
              minLength={8}
              required
            />

            <small>
              Mật khẩu phải có ít nhất 8 ký tự.
            </small>
          </div>

          <div className="change-password-field">
            <label htmlFor="confirm-password">
              Xác nhận mật khẩu mới
            </label>

            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              minLength={8}
              required
            />
          </div>

          <div className="change-password-actions">
            <Link
              to={getDashboardPath()}
              className="change-password-back"
            >
              Quay lại
            </Link>

            <button
              type="submit"
              className="change-password-submit"
              disabled={loading}
            >
              {loading ? "Đang cập nhật..." : "Lưu mật khẩu mới"}
            </button>
          </div>
        </form>

        <div className="change-password-note">
          <span>ⓘ</span>
          Sau khi đổi mật khẩu thành công, bạn sẽ cần đăng nhập lại.
        </div>
      </div>
    </section>
  );
}

export default ChangePassword;
