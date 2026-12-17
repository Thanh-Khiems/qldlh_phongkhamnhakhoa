
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";
import "./Login.css";
import "./ForgotPassword.css";

function ForgotPassword() {
  const navigate = useNavigate();

  // Quản lý các bước khôi phục mật khẩu
  const [step, setStep] = useState(1);

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  // Đếm ngược thời gian gửi lại OTP
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds <= 0) return;

    const timer = setTimeout(() => {
      setResendSeconds((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendSeconds]);

  // Bước 1: Gửi OTP đến email
  const handleSendOTP = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await api.post(
        "/auth/forgot-password/send-otp",
        {
          email: email.trim(),
        }
      );

      if (!response.data.success) {
        throw new Error(response.data.message);
      }

      setStep(2);
      setMessage(response.data.message);
      setResendSeconds(60);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Không thể gửi mã OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  // Bước 2: Xác minh OTP
  const handleVerifyOTP = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await api.post(
        "/auth/forgot-password/verify-otp",
        {
          email: email.trim(),
          otp: otp.trim(),
        }
      );

      if (!response.data.success || !response.data.resetToken) {
        throw new Error(
          response.data.message || "Xác minh OTP thất bại."
        );
      }

      // Lưu token trong bộ nhớ để sử dụng ở bước tiếp theo
      setResetToken(response.data.resetToken);
      setStep(3);
      setMessage("Xác minh OTP thành công. Hãy đặt mật khẩu mới.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Không thể xác minh OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  // Bước 3: Đặt mật khẩu mới
  const handleResetPassword = async (event) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (newPassword.length < 8) {
      setError("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post(
        "/auth/forgot-password/reset-password",
        {
          email: email.trim(),
          resetToken,
          newPassword,
          confirmPassword,
        }
      );

      if (!response.data.success) {
        throw new Error(response.data.message);
      }

      // Chuyển về đăng nhập sau khi đặt mật khẩu thành công
      navigate("/login", {
        replace: true,
        state: {
          successMessage: "Đặt lại mật khẩu thành công",
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Không thể đặt lại mật khẩu."
      );
    } finally {
      setLoading(false);
    }
  };

  // Gửi lại OTP
  const handleResendOTP = async () => {
    if (resendSeconds > 0 || loading) return;

    setError("");
    setMessage("");
    setLoading(true);

    try {
      const response = await api.post(
        "/auth/forgot-password/send-otp",
        {
          email: email.trim(),
        }
      );

      if (!response.data.success) {
        throw new Error(response.data.message);
      }

      setOtp("");
      setResendSeconds(60);
      setMessage(response.data.message);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Không thể gửi lại OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card forgot-card">

        {/* Logo */}
        <Link to="/" className="auth-brand">
          <span className="brand-icon">✚</span>
          <span>
            NhaKhoa<span className="brand-highlight">+</span>
          </span>
        </Link>

        {/* Tiêu đề */}
        <div className="auth-heading">
          <h1>Quên mật khẩu</h1>
          <p>
            Khôi phục quyền truy cập tài khoản NhaKhoa+
            bằng mã xác minh gửi đến email.
          </p>
        </div>

        {/* Hiển thị tiến trình */}
        <div className="forgot-steps">
          <span className={step >= 1 ? "active" : ""}>1</span>
          <div className={step >= 2 ? "active" : ""}></div>
          <span className={step >= 2 ? "active" : ""}>2</span>
          <div className={step >= 3 ? "active" : ""}></div>
          <span className={step >= 3 ? "active" : ""}>3</span>
        </div>

        {/* Thông báo */}
        {message && (
          <p className="auth-success" role="status">
            {message}
          </p>
        )}

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}

        {/* Bước 1: Nhập email */}
        {step === 1 && (
          <form className="auth-form" onSubmit={handleSendOTP}>
            <div className="auth-field">
              <label htmlFor="forgot-email">
                Địa chỉ email
              </label>

              <input
                id="forgot-email"
                type="email"
                placeholder="Nhập email đã đăng ký"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? "Đang gửi OTP..." : "Gửi mã OTP"}
            </button>
          </form>
        )}

        {/* Bước 2: Nhập OTP */}
        {step === 2 && (
          <form className="auth-form" onSubmit={handleVerifyOTP}>
            <div className="auth-field">
              <label htmlFor="forgot-otp">
                Mã OTP
              </label>

              <input
                id="forgot-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="Nhập mã OTP gồm 6 chữ số"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, ""))
                }
                required
              />
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={loading || otp.length !== 6}
            >
              {loading ? "Đang xác minh..." : "Xác minh OTP"}
            </button>

            <div className="forgot-resend">
              {resendSeconds > 0 ? (
                <span>
                  Có thể gửi lại mã sau {resendSeconds} giây
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleResendOTP}
                  disabled={loading}
                >
                  Gửi lại mã OTP
                </button>
              )}
            </div>

            <button
              type="button"
              className="forgot-text-button"
              onClick={() => {
                setStep(1);
                setOtp("");
                setError("");
                setMessage("");
              }}
            >
              Sử dụng email khác
            </button>
          </form>
        )}

        {/* Bước 3: Đặt mật khẩu mới */}
        {step === 3 && (
          <form
            className="auth-form"
            onSubmit={handleResetPassword}
          >
            <div className="auth-field">
              <label htmlFor="new-password">
                Mật khẩu mới
              </label>

              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                placeholder="Nhập mật khẩu mới"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="confirm-new-password">
                Xác nhận mật khẩu mới
              </label>

              <input
                id="confirm-new-password"
                type="password"
                autoComplete="new-password"
                placeholder="Nhập lại mật khẩu mới"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                minLength={8}
                required
              />
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? "Đang cập nhật..." : "Đặt lại mật khẩu"}
            </button>
          </form>
        )}

        {/* Quay lại đăng nhập */}
        <div className="auth-bottom">
          <Link to="/login" className="auth-back">
            ← Quay lại đăng nhập
          </Link>
        </div>

      </section>
    </main>
  );
}

export default ForgotPassword;
