
import { Link } from "react-router-dom";
import "./PatientDashboard.css";

function PatientDashboard() {
  // Lấy thông tin tài khoản đang đăng nhập
  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  // Danh sách chức năng dành cho bệnh nhân
  const features = [
    {
      icon: "📅",
      title: "Đặt lịch khám",
      description:
        "Xem lịch làm việc của bác sĩ, lựa chọn dịch vụ và đặt lịch khám phù hợp.",
      path: "/booking",
    },
    {
      icon: "🗓️",
      title: "Lịch hẹn của tôi",
      description:
        "Theo dõi lịch khám, thời gian hẹn và trạng thái các cuộc hẹn.",
      path: "/patient/appointments",
    },
    {
      icon: "📋",
      title: "Hồ sơ y tế",
      description:
        "Theo dõi kết quả khám, chẩn đoán và thông tin điều trị.",
      path: "/patient/medical-records",
    },
    {
      icon: "⭐",
      title: "Đánh giá của tôi",
      description:
        "Xem lại những đánh giá dịch vụ bạn đã gửi.",
      path: "/patient/reviews",
    },
    {
      icon: "👤",
      title: "Thông tin cá nhân",
      description:
        "Xem thông tin tài khoản và hồ sơ cá nhân của bạn.",
      path: "/patient/profile",
    },
    {
      icon: "🔔",
      title: "Thông báo",
      description:
        "Cập nhật thông tin về lịch khám và các yêu cầu đã xử lý.",
      path: "/patient/notifications",
    },
  ];

  return (
    <div className="patient-dashboard-page">
      {/* Thanh thông tin tài khoản */}
      <header className="patient-topbar">
        <div>
          <h2>Tổng quan</h2>
          <p>Quản lý thông tin và theo dõi hoạt động khám chữa bệnh.</p>
        </div>

        <div className="patient-account">
          <div className="patient-avatar">
            {(
              user.fullName ||
              user.email ||
              "P"
            ).charAt(0).toUpperCase()}
          </div>

          <div>
            <strong>
              {user.fullName || user.email || "Bệnh nhân"}
            </strong>
            <span>Bệnh nhân</span>
          </div>
        </div>
      </header>

      {/* Khu vực chào mừng */}
      <section className="patient-welcome">
        <div>
          <span>TRUNG TÂM NHA KHOA</span>

          <h1>
            Xin chào, {user.fullName || "bạn"}!
          </h1>

          <p>
            Chào mừng bạn đến với NhaKhoa+.
            Theo dõi lịch khám, hồ sơ y tế và quản lý
            thông tin chăm sóc răng miệng của bạn tại đây.
          </p>
        </div>

        <div className="patient-welcome-icon">🦷</div>
      </section>

      {/* Danh sách chức năng */}
      <section className="patient-content">
        <div className="patient-section-heading">
          <div>
            <h2>Các chức năng dành cho bạn</h2>
            <p>
              Lựa chọn chức năng bên dưới để xem thông tin chi tiết
              và thực hiện các thao tác cần thiết.
            </p>
          </div>
        </div>

        <div className="patient-feature-grid">
          {features.map((item) => (
            <Link
              to={item.path}
              className="patient-feature-card"
              key={item.path}
            >
              <div className="feature-icon">
                {item.icon}
              </div>

              <h3>{item.title}</h3>

              <p>{item.description}</p>

              <span className="patient-feature-link">
                Xem chi tiết →
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default PatientDashboard;
