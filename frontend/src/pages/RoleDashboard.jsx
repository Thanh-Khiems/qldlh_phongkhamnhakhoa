
import { useNavigate } from "react-router-dom";

function RoleDashboard({ roleLabel }) {
  const navigate = useNavigate();

  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login", { replace: true });
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>Xin chào, {roleLabel}!</h1>

        <p style={{ marginTop: "18px", color: "#788b92" }}>
          Đăng nhập thành công.
        </p>

        <p style={{ marginTop: "10px", fontSize: "13px" }}>
          Email: {user.email}
        </p>

        <button
          className="auth-submit"
          style={{ marginTop: "25px" }}
          onClick={handleLogout}
        >
          Đăng xuất
        </button>
      </section>
    </main>
  );
}

export default RoleDashboard;
