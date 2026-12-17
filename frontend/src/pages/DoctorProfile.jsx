
import { useEffect, useState } from "react";
import api from "../services/api";
import "./DoctorProfile.css";

function DoctorProfile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isMounted = true;

    const fetchProfile = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/doctors/me");

        if (!response.data.success) {
          throw new Error(
            response.data.message || "Không thể tải hồ sơ bác sĩ."
          );
        }

        if (isMounted) {
          setProfile(response.data.doctor);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Không thể tải thông tin cá nhân."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchProfile();

    return () => {
      isMounted = false;
    };
  }, [retryCount]);

  const displayValue = (value) => {
    if (value === null || value === undefined || String(value).trim() === "") {
      return "Chưa cập nhật";
    }

    return value;
  };

  const avatarLetter =
    profile?.fullName?.trim()?.charAt(0).toUpperCase() || "B";

  return (
    <main className="doctor-profile-page">
      <header className="doctor-page-header">
        <div>
          <h2>Thông tin cá nhân</h2>
          <p>Thông tin hồ sơ và tài khoản bác sĩ trong hệ thống.</p>
        </div>
      </header>

      {loading && (
        <div className="doctor-profile-feedback">
          Đang tải thông tin cá nhân...
        </div>
      )}

      {error && (
        <div className="doctor-profile-error" role="alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setRetryCount((previous) => previous + 1)}
          >
            Thử lại
          </button>
        </div>
      )}

      {!loading && !error && profile && (
        <>
          {/* THÔNG TIN NỔI BẬT */}
          <section className="doctor-profile-overview">
            <div className="doctor-profile-avatar">
              {avatarLetter}
            </div>

            <div className="doctor-profile-overview-info">
              <span className="doctor-profile-eyebrow">
                HỒ SƠ BÁC SĨ
              </span>

              <h1>{displayValue(profile.fullName)}</h1>

              <p>
                {displayValue(profile.specialization)}
              </p>
            </div>

            <span
              className={`doctor-profile-account-status ${
                profile.isActive ? "active" : "inactive"
              }`}
            >
              <span className="doctor-profile-status-dot" />
              {profile.isActive ? "Đang hoạt động" : "Đã khóa"}
            </span>
          </section>

          {/* THÔNG TIN CÁ NHÂN */}
          <section className="doctor-profile-section">
            <div className="doctor-profile-section-heading">
              <div className="doctor-profile-section-icon">👤</div>

              <div>
                <h3>Thông tin cá nhân</h3>
                <p>Thông tin được lưu trong hồ sơ bác sĩ.</p>
              </div>
            </div>

            <div className="doctor-profile-info-grid">
              <div className="doctor-profile-info-item">
                <span>Họ và tên</span>
                <strong>{displayValue(profile.fullName)}</strong>
              </div>

              <div className="doctor-profile-info-item">
                <span>Số điện thoại</span>
                <strong>{displayValue(profile.phone)}</strong>
              </div>

              <div className="doctor-profile-info-item">
                <span>Chuyên môn</span>
                <strong>{displayValue(profile.specialization)}</strong>
              </div>

              <div className="doctor-profile-info-item">
                <span>Bằng cấp</span>
                <strong>{displayValue(profile.qualification)}</strong>
              </div>

              <div className="doctor-profile-info-item">
                <span>Kinh nghiệm</span>
                <strong>
                  {Number.isFinite(Number(profile.experienceYears))
                    ? `${profile.experienceYears} năm`
                    : "Chưa cập nhật"}
                </strong>
              </div>
            </div>
          </section>

          {/* THÔNG TIN TÀI KHOẢN */}
          <section className="doctor-profile-section">
            <div className="doctor-profile-section-heading">
              <div className="doctor-profile-section-icon">🔐</div>

              <div>
                <h3>Thông tin tài khoản</h3>
                <p>Thông tin đăng nhập và trạng thái tài khoản.</p>
              </div>
            </div>

            <div className="doctor-profile-info-grid doctor-profile-account-grid">
              <div className="doctor-profile-info-item">
                <span>Địa chỉ email</span>
                <strong>{displayValue(profile.email)}</strong>
              </div>

              <div className="doctor-profile-info-item">
                <span>Vai trò</span>
                <strong>Bác sĩ</strong>
              </div>

              <div className="doctor-profile-info-item">
                <span>Trạng thái tài khoản</span>
                <strong>
                  {profile.isActive ? "Đang hoạt động" : "Đã khóa"}
                </strong>
              </div>
            </div>
          </section>

          <p className="doctor-profile-note">
            Thông tin trên được lấy trực tiếp từ hồ sơ bác sĩ và tài khoản
            đang đăng nhập.
          </p>
        </>
      )}
    </main>
  );
}

export default DoctorProfile;
