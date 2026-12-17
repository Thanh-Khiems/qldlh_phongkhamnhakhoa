
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import adminHero from "../assets/admin-hero.png";
import "./AdminDashboard.css";

const initialStats = {
  accounts: {
    total: 0,
    patient: 0,
    doctor: 0,
    admin: 0,
  },
  services: {
    total: 0,
    active: 0,
    inactive: 0,
  },
  appointments: {
    total: 0,
    pendingPayment: 0,
    confirmed: 0,
    completed: 0,
    reviewed: 0,
    cancelled: 0,
    expired: 0,
    noShow: 0,
  },
  payments: {
    successfulTransactions: 0,
    totalSuccessfulAmount: 0,
  },
  pendingRequests: {
    cancellation: 0,
    workSchedule: 0,
  },
};

const appointmentStatusList = [
  {
    label: "Chờ thanh toán",
    key: "pendingPayment",
    className: "pending",
  },
  {
    label: "Đã xác nhận",
    key: "confirmed",
    className: "confirmed",
  },
  {
    label: "Hoàn thành",
    key: "completed",
    className: "completed",
  },
  {
    label: "Đã đánh giá",
    key: "reviewed",
    className: "reviewed",
  },
  {
    label: "Đã hủy",
    key: "cancelled",
    className: "cancelled",
  },
  {
    label: "Hết hạn",
    key: "expired",
    className: "expired",
  },
  {
    label: "Không đến khám",
    key: "noShow",
    className: "noshow",
  },
];

const adminFeatures = [
  {
    icon: "👥",
    title: "Quản lý tài khoản",
    description:
      "Theo dõi, tạo và quản lý tài khoản bệnh nhân, bác sĩ và quản trị viên.",
    path: "/admin/accounts",
    action: "Quản lý tài khoản",
  },
  {
    icon: "🦷",
    title: "Quản lý dịch vụ",
    description:
      "Thêm, chỉnh sửa thông tin và quản lý trạng thái dịch vụ nha khoa.",
    path: "/admin/services",
    action: "Quản lý dịch vụ",
  },
  {
    icon: "📅",
    title: "Yêu cầu hủy lịch",
    description:
      "Kiểm tra yêu cầu hủy lịch, hoàn tiền và xử lý lịch hẹn của bệnh nhân.",
    path: "/admin/cancellation-requests",
    action: "Xem yêu cầu",
  },
  {
    icon: "🗓️",
    title: "Quản lý duyệt ca",
    description:
      "Xem xét và xử lý yêu cầu xin nghỉ hoặc đổi ca của bác sĩ.",
    path: "/admin/work-schedule-requests",
    action: "Quản lý duyệt ca",
  },
  {
    icon: "🔔",
    title: "Thông báo",
    description:
      "Theo dõi các thông tin và cập nhật liên quan đến hoạt động quản trị.",
    path: "/admin/notifications",
    action: "Xem thông báo",
  },
];

function AdminDashboard() {
  const [stats, setStats] = useState(initialStats);
  const [recentAppointments, setRecentAppointments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Lấy thông tin tài khoản Admin
  let user = {};

  try {
    user = JSON.parse(localStorage.getItem("user") || "{}");
  } catch {
    user = {};
  }

  // Tải dữ liệu thống kê từ Backend
  const fetchDashboardStats = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/dashboard-stats");

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể tải dữ liệu thống kê."
        );
      }

      const data = response.data.stats || {};

      // Gộp từng nhóm thống kê để tránh mất dữ liệu mặc định
      setStats({
        accounts: {
          ...initialStats.accounts,
          ...(data.accounts || {}),
        },
        services: {
          ...initialStats.services,
          ...(data.services || {}),
        },
        appointments: {
          ...initialStats.appointments,
          ...(data.appointments || {}),
        },
        payments: {
          ...initialStats.payments,
          ...(data.payments || {}),
        },
        pendingRequests: {
          ...initialStats.pendingRequests,
          ...(data.pendingRequests || {}),
        },
      });

      setRecentAppointments(response.data.recentAppointments || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể tải dữ liệu thống kê."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardStats();
  }, [fetchDashboardStats]);

  // Định dạng số lượng
  const formatNumber = (number) => {
    return Number(number || 0).toLocaleString("vi-VN");
  };

  // Định dạng tiền Việt Nam
  const formatCurrency = (amount) => {
    return Number(amount || 0).toLocaleString("vi-VN") + " đ";
  };

  // Định dạng ngày khám
  const formatDate = (date) => {
    if (!date) return "Chưa xác định";

    const value = new Date(date);

    if (Number.isNaN(value.getTime())) {
      return "Chưa xác định";
    }

    return value.toLocaleDateString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  // Chuyển trạng thái lịch hẹn sang tiếng Việt
  const getAppointmentStatus = (status) => {
    const statusNames = {
      PENDING_PAYMENT: "Chờ thanh toán",
      CONFIRMED: "Đã xác nhận",
      COMPLETED: "Hoàn thành",
      REVIEWED: "Đã đánh giá",
      CANCELLED: "Đã hủy",
      EXPIRED: "Hết hạn",
      NO_SHOW: "Không đến khám",
    };

    return statusNames[status] || "Không xác định";
  };

  const pendingRequestTotal =
    stats.pendingRequests.cancellation +
    stats.pendingRequests.workSchedule;

  return (
    <main className="admin-dashboard-page">
      {/* HEADER */}
      <header className="admin-topbar">
        <div className="admin-topbar-heading">
          <span className="admin-page-eyebrow">KHU VỰC QUẢN TRỊ</span>

          <h2>Tổng quan</h2>

          <p>
            Theo dõi và quản lý hoạt động của hệ thống nha khoa.
          </p>
        </div>

        <div className="admin-account">
          <div className="admin-avatar">
            {user.email?.charAt(0).toUpperCase() || "A"}
          </div>

          <div className="admin-account-info">
            <strong>{user.email || "Quản trị viên"}</strong>
            <span>Quản trị viên</span>
          </div>
        </div>
      </header>

      {/* KHU VỰC CHÀO MỪNG */}
      <section className="admin-welcome">
        <div className="admin-welcome-content">
          <span className="admin-welcome-label">
            NHAKHOA+ · ADMIN PORTAL
          </span>

          <h1>Chào mừng đến với hệ thống NhaKhoa+!</h1>

          <p>
            Quản lý tài khoản, dịch vụ, lịch làm việc bác sĩ và các yêu cầu
            từ bệnh nhân, bác sĩ trong cùng một không gian quản trị.
          </p>

          <Link
            to="/admin/accounts"
            className="admin-welcome-button"
          >
            Khám phá quản trị
            <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="admin-welcome-media">
          <img
            src={adminHero}
            alt="Khu vực quản lý tại phòng khám nha khoa"
            className="admin-welcome-image"
          />
        </div>
      </section>

      {/* THÔNG BÁO LỖI */}
      {error && (
        <div className="admin-dashboard-alert" role="alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={fetchDashboardStats}
            disabled={loading}
          >
            Thử lại
          </button>
        </div>
      )}

      {/* ĐANG TẢI DỮ LIỆU */}
      {loading && (
        <div className="admin-dashboard-loading">
          <span>◷</span>
          Đang tải dữ liệu thống kê...
        </div>
      )}

      {!loading && !error && (
        <>
          {/* THỐNG KÊ TỔNG QUAN */}
          <section className="admin-dashboard-content">
            <div className="admin-section-heading">
              <div>
                <span className="admin-section-eyebrow">
                  TÌNH HÌNH HOẠT ĐỘNG
                </span>

                <h2>Tổng quan hệ thống</h2>

                <p>
                  Các chỉ số hoạt động chính của phòng khám.
                </p>
              </div>

              <button
                type="button"
                className="admin-dashboard-refresh"
                onClick={fetchDashboardStats}
                disabled={loading}
              >
                ↻ Làm mới dữ liệu
              </button>
            </div>

            <div className="admin-stat-grid">
              <article className="admin-stat-card">
                <div className="admin-stat-card-heading">
                  <span>Tổng tài khoản</span>
                  <div className="admin-stat-icon account-icon">👥</div>
                </div>

                <strong className="admin-stat-value">
                  {formatNumber(stats.accounts.total)}
                </strong>

                <p>
                  {formatNumber(stats.accounts.patient)} bệnh nhân ·{" "}
                  {formatNumber(stats.accounts.doctor)} bác sĩ
                </p>

                <Link to="/admin/accounts" className="admin-stat-link">
                  Xem tài khoản →
                </Link>
              </article>

              <article className="admin-stat-card">
                <div className="admin-stat-card-heading">
                  <span>Tổng lịch hẹn</span>
                  <div className="admin-stat-icon appointment-icon">📅</div>
                </div>

                <strong className="admin-stat-value">
                  {formatNumber(stats.appointments.total)}
                </strong>

                <p>
                  {formatNumber(stats.appointments.confirmed)} lịch đã xác nhận
                </p>

                <span className="admin-stat-caption">
                  Tổng lịch hẹn trong hệ thống
                </span>
              </article>

              <article className="admin-stat-card">
                <div className="admin-stat-card-heading">
                  <span>Dịch vụ hoạt động</span>
                  <div className="admin-stat-icon service-icon">🦷</div>
                </div>

                <strong className="admin-stat-value">
                  {formatNumber(stats.services.active)}
                  <small> / {formatNumber(stats.services.total)}</small>
                </strong>

                <p>
                  {formatNumber(stats.services.inactive)} dịch vụ ngừng hoạt động
                </p>

                <Link to="/admin/services" className="admin-stat-link">
                  Quản lý dịch vụ →
                </Link>
              </article>

              <article className="admin-stat-card">
                <div className="admin-stat-card-heading">
                  <span>Tiền cọc đã thanh toán</span>
                  <div className="admin-stat-icon payment-icon">💳</div>
                </div>

                <strong className="admin-stat-money">
                  {formatCurrency(
                    stats.payments.totalSuccessfulAmount
                  )}
                </strong>

                <p>
                  {formatNumber(
                    stats.payments.successfulTransactions
                  )} giao dịch thành công
                </p>

                <span className="admin-stat-caption">
                  Tổng giao dịch có trạng thái thành công
                </span>
              </article>
            </div>
          </section>

          {/* THỐNG KÊ CHI TIẾT */}
          <section className="admin-dashboard-detail">
            <div className="admin-section-heading">
              <div>
                <span className="admin-section-eyebrow">
                  BÁO CÁO HỆ THỐNG
                </span>

                <h2>Thống kê chi tiết</h2>

                <p>
                  Tình hình tài khoản, dịch vụ và yêu cầu đang chờ.
                </p>
              </div>
            </div>

            <div className="admin-detail-grid">
              <article className="admin-detail-card">
                <h3>👥 Tài khoản người dùng</h3>

                <div className="admin-detail-row">
                  <span>Bệnh nhân</span>
                  <strong>{formatNumber(stats.accounts.patient)}</strong>
                </div>

                <div className="admin-detail-row">
                  <span>Bác sĩ</span>
                  <strong>{formatNumber(stats.accounts.doctor)}</strong>
                </div>

                <div className="admin-detail-row">
                  <span>Quản trị viên</span>
                  <strong>{formatNumber(stats.accounts.admin)}</strong>
                </div>

                <div className="admin-detail-footer">
                  Tổng cộng: {formatNumber(stats.accounts.total)} tài khoản
                </div>
              </article>

              <article className="admin-detail-card">
                <h3>🦷 Dịch vụ nha khoa</h3>

                <div className="admin-detail-row">
                  <span>Tổng số dịch vụ</span>
                  <strong>{formatNumber(stats.services.total)}</strong>
                </div>

                <div className="admin-detail-row">
                  <span>Đang hoạt động</span>
                  <strong className="admin-text-success">
                    {formatNumber(stats.services.active)}
                  </strong>
                </div>

                <div className="admin-detail-row">
                  <span>Ngừng hoạt động</span>
                  <strong className="admin-text-muted">
                    {formatNumber(stats.services.inactive)}
                  </strong>
                </div>

                <div className="admin-detail-footer">
                  Dữ liệu từ danh mục dịch vụ
                </div>
              </article>

              <article className="admin-detail-card">
                <h3>📋 Yêu cầu chờ xử lý</h3>

                <div className="admin-detail-row">
                  <span>Yêu cầu hủy lịch</span>
                  <strong className="admin-text-warning">
                    {formatNumber(stats.pendingRequests.cancellation)}
                  </strong>
                </div>

                <div className="admin-detail-row">
                  <span>Yêu cầu xin nghỉ / đổi ca</span>
                  <strong className="admin-text-warning">
                    {formatNumber(stats.pendingRequests.workSchedule)}
                  </strong>
                </div>

                <div className="admin-detail-footer">
                  Tổng cộng: {formatNumber(pendingRequestTotal)} yêu cầu
                </div>
              </article>
            </div>
          </section>

          {/* THỐNG KÊ TRẠNG THÁI LỊCH HẸN */}
          <section className="admin-appointment-stats-section">
            <div className="admin-section-heading">
              <div>
                <span className="admin-section-eyebrow">
                  PHÂN LOẠI LỊCH HẸN
                </span>

                <h2>Tình trạng lịch hẹn</h2>

                <p>
                  Phân loại lịch hẹn theo trạng thái hiện tại.
                </p>
              </div>
            </div>

            <div className="admin-appointment-stats">
              {appointmentStatusList.map((item) => (
                <div
                  className="admin-appointment-stat-item"
                  key={item.key}
                >
                  <div className="admin-appointment-stat-label">
                    <span className={`admin-status-dot ${item.className}`} />
                    <span>{item.label}</span>
                  </div>

                  <strong>
                    {formatNumber(stats.appointments[item.key])}
                  </strong>
                </div>
              ))}
            </div>
          </section>

          {/* LỊCH HẸN GẦN ĐÂY */}
          <section className="admin-recent-section">
            <div className="admin-section-heading">
              <div>
                <span className="admin-section-eyebrow">
                  HOẠT ĐỘNG MỚI
                </span>

                <h2>Lịch hẹn gần đây</h2>

                <p>
                  5 lịch hẹn được tạo gần đây nhất trong hệ thống.
                </p>
              </div>
            </div>

            {recentAppointments.length === 0 ? (
              <div className="admin-recent-empty">
                Chưa có lịch hẹn nào trong hệ thống.
              </div>
            ) : (
              <div className="admin-recent-table-wrapper">
                <table className="admin-recent-table">
                  <thead>
                    <tr>
                      <th>Bệnh nhân</th>
                      <th>Dịch vụ</th>
                      <th>Bác sĩ</th>
                      <th>Ngày khám</th>
                      <th>Giờ khám</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>

                  <tbody>
                    {recentAppointments.map((item) => (
                      <tr key={item.appointmentId}>
                        <td>
                          <strong>{item.patientName}</strong>
                          <small>{item.patientPhone}</small>
                        </td>

                        <td>{item.serviceName}</td>
                        <td>{item.doctorName}</td>
                        <td>{formatDate(item.appointmentDate)}</td>

                        <td>
                          {item.startTime || "--:--"} -{" "}
                          {item.endTime || "--:--"}
                        </td>

                        <td>
                          <span
                            className={`admin-recent-status ${
                              item.status?.toLowerCase() || "unknown"
                            }`}
                          >
                            {getAppointmentStatus(item.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* CÁC CHỨC NĂNG QUẢN TRỊ */}
      <section className="admin-content">
        <div className="admin-section-heading">
          <div>
            <span className="admin-section-eyebrow">
              TRUY CẬP NHANH
            </span>

            <h2>Chức năng quản trị</h2>

            <p>
              Chọn khu vực bên dưới để quản lý hoạt động tương ứng.
            </p>
          </div>
        </div>

        <div className="admin-feature-grid">
          {adminFeatures.map((item) => (
            <Link
              to={item.path}
              className="admin-feature-card"
              key={item.path}
            >
              <div className="admin-feature-card-top">
                <div className="admin-feature-icon">{item.icon}</div>
                <span aria-hidden="true">↗</span>
              </div>

              <h3>{item.title}</h3>
              <p>{item.description}</p>

              <span className="admin-feature-action">
                {item.action}
                <span aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <p className="admin-dashboard-note">
        * Tiền thanh toán là tổng giá trị các giao dịch có trạng thái thành
        công; chưa trừ các khoản hoàn tiền.
      </p>
    </main>
  );
}

export default AdminDashboard;
