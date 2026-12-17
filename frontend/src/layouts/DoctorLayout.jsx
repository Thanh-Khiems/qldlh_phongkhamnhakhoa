
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import "./DoctorLayout.css";

function DoctorLayout() {
  const navigate = useNavigate();

  // Lấy thông tin tài khoản bác sĩ
  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  // Đăng xuất tài khoản
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <div className="doctor-layout">
      <aside className="doctor-sidebar">
        <Link to="/" className="doctor-brand">
          <span className="doctor-brand-icon">✚</span>
          <span>
            NhaKhoa<span className="doctor-brand-highlight">+</span>
          </span>
        </Link>
        
        <div className="doctor-menu">
          <p className="doctor-menu-label">MENU CHÍNH</p>

          <NavLink
            to="/doctor"
            end
            className={({ isActive }) =>
              `doctor-menu-item ${isActive ? "active" : ""}`
            }
          >
            Tổng quan
          </NavLink>

          <NavLink
            to="/doctor/profile"
            className={({ isActive }) =>
              `doctor-menu-item ${isActive ? "active" : ""}`
            }
          >
            Thông tin cá nhân
          </NavLink>

          <NavLink
            to="/doctor/change-password"
            className={({ isActive }) =>
              `doctor-menu-item ${isActive ? "active" : ""}`
            }
          >
            Đổi mật khẩu
          </NavLink>

          <NavLink
            to="/doctor/schedules"
            className={({ isActive }) =>
              `doctor-menu-item ${isActive ? "active" : ""}`
            }
          >
            Lịch làm việc
          </NavLink>

          <NavLink
            to="/doctor/schedule-requests"
            className={({ isActive }) =>
              `doctor-menu-item ${isActive ? "active" : ""}`
            }
          >
            Yêu cầu đổi ca / xin nghỉ
          </NavLink>

          <NavLink
            to="/doctor/appointments"
            className={({ isActive }) =>
              `doctor-menu-item ${isActive ? "active" : ""}`
            }
          >
            Hồ sơ bệnh án
          </NavLink>

          <NavLink
            to="/doctor/notifications"
            className={({ isActive }) =>
              `doctor-menu-item ${isActive ? "active" : ""}`
            }
          >
            Thông báo
          </NavLink>
        </div>

        <button
          className="doctor-logout"
          type="button"
          onClick={handleLogout}
        >
          Đăng xuất
        </button>
      </aside>

      <main className="doctor-main">
        <Outlet />
      </main>
    </div>
  );
}

export default DoctorLayout;
