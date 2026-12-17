
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import "./PatientLayout.css";
import "./PatientPageHeader.css";

function PatientLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  // Lấy thông tin tài khoản đang đăng nhập
  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  // Danh sách chức năng của bệnh nhân
  const menuItems = [
    { label: "Tổng quan", path: "/patient" },
    { label: "Thông tin cá nhân", path: "/patient/profile" },
    { label: "Đổi mật khẩu", path: "/patient/change-password" },
    { label: "Đặt lịch khám", path: "/booking" },
    { label: "Lịch hẹn của tôi", path: "/patient/appointments" },
    { label: "Hồ sơ y tế", path: "/patient/medical-records" },
    { label: "Đánh giá của tôi", path: "/patient/reviews" },
    { label: "Thông báo", path: "/patient/notifications" },
  ];

  // Đăng xuất tài khoản
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  // Khi ở trang thanh toán, vẫn làm nổi bật mục Đặt lịch khám
  const isBookingActive =
    location.pathname === "/booking" ||
    location.pathname.startsWith("/payment/");

  return (
    <div className="patient-layout">
      <aside className="patient-sidebar">
        <Link to="/" className="patient-brand">
          <span className="brand-icon">✚</span>
          <span>
            NhaKhoa<span className="brand-highlight">+</span>
          </span>
        </Link>

        <div className="patient-menu">
          <p className="menu-label">MENU CHÍNH</p>

          {menuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end
              className={({ isActive }) => {
                const active =
                  item.path === "/booking"
                    ? isBookingActive
                    : isActive;

                return `patient-menu-item ${active ? "active" : ""}`;
              }}
            >
              {item.label}
            </NavLink>
          ))}
        </div>

        <button
          className="patient-logout"
          onClick={handleLogout}
          type="button"
        >
          Đăng xuất
        </button>
      </aside>

      <main className="patient-main">
        <Outlet />
      </main>
    </div>
  );
}

export default PatientLayout;
