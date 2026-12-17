
import { Link } from "react-router-dom";
import doctorHero from "../assets/doctor-hero.png";
import "./DoctorDashboard.css";

function DoctorDashboard() {
  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const displayName = user.fullName?.trim() || "Bác sĩ";
  const accountLabel = user.email || "Tài khoản bác sĩ";
  const avatarLetter = (user.fullName || user.email || "D")
    .trim()
    .charAt(0)
    .toUpperCase();

  const features = [
    {
      icon: "👤",
      title: "Thông tin cá nhân",
      description:
        "Xem thông tin hồ sơ, chuyên môn và kinh nghiệm làm việc của bạn.",
      path: "/doctor/profile",
      action: "Xem thông tin cá nhân",
    },
    {
      icon: "📅",
      title: "Lịch làm việc",
      description:
        "Theo dõi ca làm việc, khung giờ khám và lịch hẹn được phân công.",
      path: "/doctor/schedules",
      action: "Xem lịch làm việc",
    },
    {
      icon: "📝",
      title: "Yêu cầu đổi ca / xin nghỉ",
      description:
        "Gửi yêu cầu điều chỉnh lịch làm việc và theo dõi quá trình xử lý.",
      path: "/doctor/schedule-requests",
      action: "Quản lý yêu cầu",
    },
    {
      icon: "📋",
      title: "Hồ sơ bệnh án",
      description:
        "Theo dõi lịch khám, thông tin bệnh nhân và cập nhật kết quả điều trị.",
      path: "/doctor/appointments",
      action: "Xem hồ sơ bệnh án",
    },
    {
      icon: "🔔",
      title: "Thông báo",
      description:
        "Theo dõi thông tin từ hệ thống và cập nhật trạng thái đã đọc.",
      path: "/doctor/notifications",
      action: "Xem thông báo",
    },
  ];

  return (
    <div className="doctor-dashboard">
      <header className="doctor-topbar">
        <div className="doctor-topbar-heading">
          <span className="doctor-page-eyebrow">KHU VỰC BÁC SĨ</span>
          <h2>Tổng quan</h2>
          <p>Quản lý lịch làm việc và hoạt động khám chữa bệnh.</p>
        </div>

        <div className="doctor-account">
          <div className="doctor-avatar" aria-hidden="true">
            {avatarLetter}
          </div>

          <div className="doctor-account-info">
            <strong>{accountLabel}</strong>
            <span>Bác sĩ</span>
          </div>
        </div>
      </header>

      <section className="doctor-welcome">
        <div className="doctor-welcome-content">
          <span className="doctor-welcome-label">
            NHAKHOA+ · DOCTOR PORTAL
          </span>

          <h1>
            Chào mừng {displayName} đến với NhaKhoa+!
          </h1>

          <p>
            Theo dõi lịch làm việc, quản lý lịch khám và cập nhật kết quả
            điều trị của bệnh nhân trong cùng một không gian làm việc.
          </p>

          <Link to="/doctor/schedules" className="doctor-welcome-button">
            Xem lịch làm việc
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="doctor-welcome-media">
          <img
            src={doctorHero}
            alt="Bác sĩ nha khoa tư vấn cho bệnh nhân tại phòng khám"
            className="doctor-welcome-image"
          />
        </div>
      </section>

      <section className="doctor-content">
        <div className="doctor-section-heading">
          <div>
            <span className="doctor-section-eyebrow">
              CÔNG CỤ LÀM VIỆC
            </span>
            <h2>Chức năng dành cho bác sĩ</h2>
            <p>
              Chọn một chức năng bên dưới để truy cập và quản lý công việc.
            </p>
          </div>
        </div>

        <div className="doctor-feature-grid">
          {features.map((item) => (
            <Link
              to={item.path}
              className="doctor-feature-card"
              key={item.path}
              aria-label={`${item.action}: ${item.title}`}
            >
              <div className="doctor-feature-card-top">
                <div className="doctor-feature-icon" aria-hidden="true">
                  {item.icon}
                </div>
                <span className="doctor-feature-arrow" aria-hidden="true">
                  ↗
                </span>
              </div>

              <h3>{item.title}</h3>
              <p>{item.description}</p>

              <span className="doctor-feature-action">
                {item.action}
                <span aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default DoctorDashboard;
