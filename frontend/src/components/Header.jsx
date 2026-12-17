
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

function Header() {
  const navigate = useNavigate();

  // Lấy thông tin người dùng đang đăng nhập
  const [user, setUser] = useState(() => {
    try {
      const token = localStorage.getItem("token");

      return token
        ? JSON.parse(localStorage.getItem("user") || "null")
        : null;
    } catch {
      return null;
    }
  });

  // Cập nhật thông tin bệnh nhân nếu localStorage chưa có họ tên
  useEffect(() => {
    const token = localStorage.getItem("token");

    if (
      !token ||
      !user ||
      user.role?.toLowerCase() !== "patient" ||
      user.fullName
    ) {
      return;
    }

    const fetchCurrentUser = async () => {
      try {
        const response = await api.get("/auth/me");

        if (response.data.success && response.data.user) {
          const updatedUser = {
            ...user,
            ...response.data.user,
          };

          setUser(updatedUser);

          localStorage.setItem(
            "user",
            JSON.stringify(updatedUser)
          );
        }
      } catch (error) {
        console.error(
          "Không thể cập nhật thông tin tài khoản:",
          error
        );
      }
    };

    fetchCurrentUser();
  }, []);

  // Lắng nghe sự kiện khi bệnh nhân cập nhật thông tin cá nhân
  useEffect(() => {
    const handleUserUpdated = (event) => {
      if (event.detail) {
        setUser(event.detail);
      }
    };

    window.addEventListener("userUpdated", handleUserUpdated);

    return () => {
      window.removeEventListener(
        "userUpdated",
        handleUserUpdated
      );
    };
  }, []);

  // Xác định đường dẫn khu vực theo vai trò
  const rolePaths = {
    patient: "/patient",
    doctor: "/doctor",
    admin: "/admin",
  };

  const dashboardPath = rolePaths[user?.role?.toLowerCase()];

  // Hiển thị họ tên đối với bệnh nhân
  const accountLabel =
    user?.role?.toLowerCase() === "patient" && user.fullName
      ? user.fullName
      : "Khu vực của tôi";

  // Đăng xuất
  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setUser(null);

    navigate("/", { replace: true });
  };

  return (
    <header className="header">
      <div className="container header-inner">

        {/* Logo */}
        <Link to="/" className="brand">
          <span className="brand-icon">✚</span>

          <span>
            NhaKhoa<span className="brand-highlight">+</span>
          </span>
        </Link>

        {/* Menu điều hướng */}
        <nav className="nav">
          <a href="/#home">Trang chủ</a>
          <a href="/#services">Dịch vụ</a>
          <a href="/#doctors">Bác sĩ</a>
          <a href="/#benefits">Giới thiệu</a>
          <a href="/#contact">Liên hệ</a>
        </nav>

        {/* Các nút tài khoản */}
        <div className="header-actions">
          {user && dashboardPath ? (
            <>
              <Link
                to={dashboardPath}
                className="header-account-link"
                title={accountLabel}
              >
                {accountLabel}
              </Link>

              <button
                type="button"
                className="btn btn-primary header-logout"
                onClick={handleLogout}
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="btn btn-outline header-auth-button"
              >
                Đăng nhập
              </Link>

              <Link
                to="/register"
                className="btn btn-primary header-auth-button"
              >
                Đăng ký
              </Link>
            </>
          )}
        </div>

      </div>
    </header>
  );
}

export default Header;
