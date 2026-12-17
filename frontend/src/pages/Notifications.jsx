
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./Notifications.css";

const NOTIFICATION_TYPES = {
  CANCELLATION_APPROVED: {
    category: "Yêu cầu hủy lịch",
    icon: "✓",
    className: "approved",
  },
  CANCELLATION_REJECTED: {
    category: "Yêu cầu hủy lịch",
    icon: "↺",
    className: "rejected",
  },
};

const FILTER_OPTIONS = [
  { value: "all", label: "Tất cả" },
  { value: "unread", label: "Chưa đọc" },
  { value: "read", label: "Đã đọc" },
];

function getNotificationType(type) {
  return (
    NOTIFICATION_TYPES[type] || {
      category: "Thông báo hệ thống",
      icon: "🔔",
      className: "general",
    }
  );
}

// Định dạng thời gian theo múi giờ Việt Nam
function formatDate(date) {
  if (!date) return "Chưa có thời gian";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return "Chưa có thời gian";
  }

  return value.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Sắp xếp thông báo mới nhất trước
function sortNotifications(items) {
  return [...items].sort((a, b) => {
    return (
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime()
    );
  });
}

function Notifications() {
  const [notifications, setNotifications] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const [updatingId, setUpdatingId] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const [refreshCount, setRefreshCount] = useState(0);

  // Lấy danh sách thông báo của bệnh nhân
  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setActionError("");

      const response = await api.get("/notifications");

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể tải danh sách thông báo."
        );
      }

      setNotifications(response.data.notifications || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể tải danh sách thông báo."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications, refreshCount]);

  // Sắp xếp thông báo mới nhất trước
  const sortedNotifications = useMemo(() => {
    return sortNotifications(notifications);
  }, [notifications]);

  // Thống kê số thông báo
  const unreadCount = useMemo(() => {
    return notifications.filter((item) => !item.isRead).length;
  }, [notifications]);

  const readCount = notifications.length - unreadCount;

  const filterCounts = {
    all: notifications.length,
    unread: unreadCount,
    read: readCount,
  };

  // Lọc theo trạng thái và từ khóa
  const filteredNotifications = useMemo(() => {
    const keyword = searchTerm.trim().toLocaleLowerCase("vi");

    return sortedNotifications.filter((item) => {
      const matchesStatus =
        selectedFilter === "all" ||
        (selectedFilter === "unread" && !item.isRead) ||
        (selectedFilter === "read" && item.isRead);

      const type = getNotificationType(item.type);

      const searchableText = [
        item.title,
        item.message,
        type.category,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("vi");

      const matchesSearch =
        !keyword || searchableText.includes(keyword);

      return matchesStatus && matchesSearch;
    });
  }, [sortedNotifications, selectedFilter, searchTerm]);

  // Đánh dấu thông báo đã đọc
  const handleMarkAsRead = async (notificationId) => {
    if (!notificationId || updatingId) return;

    try {
      setUpdatingId(notificationId);
      setActionError("");

      const response = await api.patch(
        `/notifications/${notificationId}/read`
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể cập nhật thông báo."
        );
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item._id === notificationId
            ? { ...item, isRead: true }
            : item
        )
      );
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.message ||
          "Không thể cập nhật thông báo."
      );
    } finally {
      setUpdatingId("");
    }
  };

  // Chuyển bộ lọc
  const handleFilterChange = (filter) => {
    setSelectedFilter(filter);
    setActionError("");
  };

  // Xóa từ khóa tìm kiếm
  const handleClearSearch = () => {
    setSearchTerm("");
  };

  return (
    <main className="notifications-page">
      <div className="notifications-container">
        {/* TIÊU ĐỀ */}
        <header className="notifications-heading">
          <div>
            <span className="notifications-eyebrow">
              CẬP NHẬT TỪ PHÒNG KHÁM
            </span>

            <h1>Thông báo</h1>

            <p>
              Theo dõi thông tin liên quan đến lịch khám và các yêu cầu
              của bạn.
            </p>
          </div>

          <div className="notifications-heading-actions">
            <div className="notifications-count">
              <span className="notifications-count-icon">🔔</span>

              <div>
                <strong>{unreadCount}</strong>
                <span>Thông báo chưa đọc</span>
              </div>
            </div>

            <button
              type="button"
              className="notifications-refresh"
              onClick={() => setRefreshCount((value) => value + 1)}
              disabled={loading}
            >
              <span aria-hidden="true">↻</span>
              Làm mới
            </button>
          </div>
        </header>

        {/* THỐNG KÊ */}
        <section className="notifications-summary">
          <article>
            <span>Tổng số thông báo</span>
            <strong>{notifications.length}</strong>
          </article>

          <article className="unread">
            <span>Chưa đọc</span>
            <strong>{unreadCount}</strong>
          </article>

          <article className="read">
            <span>Đã đọc</span>
            <strong>{readCount}</strong>
          </article>
        </section>

        {/* DANH SÁCH */}
        <section className="notifications-content">
          <div className="notifications-section-heading">
            <div>
              <h2>Danh sách thông báo</h2>
              <p>Thông báo mới nhất được hiển thị ở đầu danh sách.</p>
            </div>

            <div className="notifications-search">
              <span aria-hidden="true">⌕</span>

              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Tìm thông báo..."
                aria-label="Tìm kiếm thông báo"
              />

              {searchTerm && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Xóa nội dung tìm kiếm"
                >
                  ×
                </button>
              )}
            </div>
          </div>

          {/* BỘ LỌC */}
          <div className="notifications-filter">
            {FILTER_OPTIONS.map((item) => (
              <button
                type="button"
                key={item.value}
                className={
                  selectedFilter === item.value ? "active" : ""
                }
                onClick={() => handleFilterChange(item.value)}
              >
                {item.label}
                <span>{filterCounts[item.value]}</span>
              </button>
            ))}
          </div>

          {/* LỖI TẢI DỮ LIỆU */}
          {error && (
            <div className="notifications-feedback error" role="alert">
              <span>{error}</span>

              <button
                type="button"
                onClick={() => setRefreshCount((value) => value + 1)}
              >
                Thử lại
              </button>
            </div>
          )}

          {/* LỖI CẬP NHẬT */}
          {actionError && (
            <div className="notifications-feedback error" role="alert">
              {actionError}
            </div>
          )}

          {/* ĐANG TẢI */}
          {loading ? (
            <div className="notifications-loading">
              <span>◷</span>
              <p>Đang tải danh sách thông báo...</p>
            </div>
          ) : !error ? (
            notifications.length === 0 ? (
              <div className="notifications-empty">
                <div className="notifications-empty-icon">🔔</div>

                <h3>Bạn chưa có thông báo nào</h3>

                <p>
                  Các thông báo về lịch khám và tài khoản sẽ được
                  hiển thị tại đây khi có cập nhật.
                </p>

                <button
                  type="button"
                  onClick={() => setRefreshCount((value) => value + 1)}
                >
                  Kiểm tra lại
                </button>
              </div>
            ) : filteredNotifications.length === 0 ? (
              <div className="notifications-empty filtered">
                <div className="notifications-empty-icon">⌕</div>

                <h3>Không tìm thấy thông báo phù hợp</h3>

                <p>
                  Hãy thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem
                  các thông báo khác.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedFilter("all");
                    setSearchTerm("");
                  }}
                >
                  Xem tất cả thông báo
                </button>
              </div>
            ) : (
              <>
                <div className="notifications-result-count">
                  Hiển thị{" "}
                  <strong>{filteredNotifications.length}</strong> trên{" "}
                  <strong>{notifications.length}</strong> thông báo
                </div>

                <div className="notifications-list">
                  {filteredNotifications.map((item) => {
                    const type = getNotificationType(item.type);
                    const isUpdating = updatingId === item._id;

                    return (
                      <article
                        className={`notification-card ${
                          item.isRead ? "read" : "unread"
                        }`}
                        key={item._id}
                      >
                        <div
                          className={`notification-icon ${type.className}`}
                          aria-hidden="true"
                        >
                          {type.icon}
                        </div>

                        <div className="notification-content">
                          <div className="notification-title-row">
                            <h3>{item.title}</h3>

                            {!item.isRead && (
                              <span className="notification-new">
                                Chưa đọc
                              </span>
                            )}
                          </div>

                          <p className="notification-message-content">
                            {item.message}
                          </p>

                          <div className="notification-meta">
                            <span>
                              <i aria-hidden="true">◷</i>
                              {formatDate(item.createdAt)}
                            </span>

                            <span className="notification-category">
                              {type.category}
                            </span>
                          </div>

                          <div className="notification-footer">
                            {!item.isRead ? (
                              <button
                                type="button"
                                className="notification-read-button"
                                onClick={() => handleMarkAsRead(item._id)}
                                disabled={Boolean(updatingId)}
                              >
                                {isUpdating
                                  ? "Đang cập nhật..."
                                  : "Đánh dấu đã đọc"}
                              </button>
                            ) : (
                              <span className="notification-read-label">
                                ✓ Đã đọc
                              </span>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )
          ) : null}
        </section>
      </div>
    </main>
  );
}

export default Notifications;
