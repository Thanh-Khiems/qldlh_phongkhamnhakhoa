
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import "./AdminLayout.css";

function AdminLayout() {
  const navigate = useNavigate();

  // Lấy thông tin tài khoản quản trị viên
  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  // Đăng xuất
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link to="/" className="admin-brand">
          <span className="admin-brand-icon">✚</span>
          <span>
            NhaKhoa<span className="admin-brand-highlight">+</span>
          </span>
        </Link>

        <div className="admin-menu">
          <p className="admin-menu-label">MENU QUẢN TRỊ</p>

          <NavLink
            to="/admin"
            end
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? "active" : ""}`
            }
          >
            Tổng quan
          </NavLink>

          <NavLink
            to="/admin/accounts"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? "active" : ""}`
            }
          >
            Quản lý tài khoản
          </NavLink>

          <NavLink
            to="/admin/change-password"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? "active" : ""}`
            }
          >
            Đổi mật khẩu
          </NavLink>

          <NavLink
            to="/admin/services"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? "active" : ""}`
            }
          >
            Quản lý dịch vụ
          </NavLink>

          <NavLink
            to="/admin/doctor-schedules"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? "active" : ""}`
            }
          >
            Quản lý lịch bác sĩ
          </NavLink>

          <NavLink
            to="/admin/cancellation-requests"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? "active" : ""}`
            }
          >
            Yêu cầu hủy lịch
          </NavLink>

          <NavLink
            to="/admin/work-schedule-requests"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? "active" : ""}`
            }
          >
            Quản lý yêu cầu lịch làm việc
          </NavLink>

          <NavLink
            to="/admin/notifications"
            className={({ isActive }) =>
              `admin-menu-item ${isActive ? "active" : ""}`
            }
          >
            Thông báo
          </NavLink>
        </div>

        <button
          className="admin-logout"
          type="button"
          onClick={handleLogout}
        >
          Đăng xuất
        </button>
      </aside>

      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}

export default AdminLayout;
