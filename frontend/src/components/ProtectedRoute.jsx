
import { Navigate } from "react-router-dom";

function ProtectedRoute({ allowedRole, children }) {
  const token = localStorage.getItem("token");

  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    user = null;
  }

  // Chưa đăng nhập thì chuyển về trang đăng nhập
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  // Sai vai trò thì không cho truy cập
  if (user.role?.toLowerCase() !== allowedRole) {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default ProtectedRoute;
