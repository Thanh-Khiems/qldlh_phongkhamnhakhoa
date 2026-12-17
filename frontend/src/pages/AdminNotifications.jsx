
import { useEffect, useState } from "react";
import api from "../services/api";
import "./AdminNotifications.css";

function AdminNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  // Lấy thông báo của tài khoản Admin
  const fetchNotifications = async () => {
    try {
      const response = await api.get("/notifications");

      if (response.data.success) {
        setNotifications(response.data.notifications || []);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Không thể tải danh sách thông báo"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  // Đếm thông báo chưa đọc
  const unreadCount = notifications.filter(
    (item) => item.isRead === false
  ).length;

  // Định dạng ngày giờ
  const formatDate = (date) => {
    if (!date) return "Chưa có thời gian";

    return new Date(date).toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Đánh dấu thông báo đã đọc
  const handleMarkAsRead = async (notificationId) => {
    try {
      setUpdatingId(notificationId);
      setActionError("");

      const response = await api.patch(
        `/notifications/${notificationId}/read`
      );

      if (response.data.success) {
        setNotifications((previous) =>
          previous.map((item) =>
            item._id === notificationId
              ? { ...item, isRead: true }
              : item
          )
        );
      }
    } catch (err) {
      setActionError(
        err.response?.data?.message || "Không thể cập nhật thông báo"
      );
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <div className="admin-notifications-page">
      <header className="admin-notifications-header">
        <div>
          <h2>Thông báo</h2>
          <p>Theo dõi các thông tin liên quan đến hoạt động quản trị.</p>
        </div>

        <div className="admin-notifications-count">
          <strong>{unreadCount}</strong>
          <span>Chưa đọc</span>
        </div>
      </header>

      {error && (
        <div className="admin-notifications-alert error">{error}</div>
      )}

      {actionError && (
        <div className="admin-notifications-alert error">{actionError}</div>
      )}

      {loading && (
        <p className="admin-notifications-feedback">
          Đang tải thông báo...
        </p>
      )}

      {!loading && !error && (
        <>
          {notifications.length === 0 ? (
            <div className="admin-notifications-empty">
              <span>🔔</span>
              <h3>Chưa có thông báo nào</h3>
              <p>
                Các thông báo dành cho tài khoản quản trị sẽ hiển thị tại đây.
              </p>
            </div>
          ) : (
            <div className="admin-notifications-list">
              {notifications.map((item) => (
                <article
                  className={`admin-notification-card ${
                    item.isRead ? "read" : "unread"
                  }`}
                  key={item._id}
                >
                  <div className="admin-notification-icon">🔔</div>

                  <div className="admin-notification-content">
                    <div className="admin-notification-title-row">
                      <h3>{item.title}</h3>

                      {!item.isRead && (
                        <span className="admin-notification-new">
                          Chưa đọc
                        </span>
                      )}
                    </div>

                    <p className="admin-notification-message">
                      {item.message}
                    </p>

                    <div className="admin-notification-meta">
                      <span>{formatDate(item.createdAt)}</span>
                      <span>{item.type}</span>
                    </div>

                    {!item.isRead ? (
                      <button
                        type="button"
                        className="admin-notification-read-button"
                        onClick={() => handleMarkAsRead(item._id)}
                        disabled={updatingId === item._id}
                      >
                        {updatingId === item._id
                          ? "Đang cập nhật..."
                          : "Đánh dấu đã đọc"}
                      </button>
                    ) : (
                      <span className="admin-notification-read-label">
                        ✓ Đã đọc
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default AdminNotifications;
