
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./DoctorNotifications.css";

const NOTIFICATION_TYPES = {
  WORK_SCHEDULE_APPROVED: {
    label: "Yêu cầu lịch làm việc được chấp thuận",
    category: "Lịch làm việc",
    icon: "✓",
    className: "approved",
  },
  WORK_SCHEDULE_REJECTED: {
    label: "Yêu cầu lịch làm việc bị từ chối",
    category: "Lịch làm việc",
    icon: "↺",
    className: "rejected",
  },
};

const FILTER_OPTIONS = [
  { value: "all", label: "Tất cả" },
  { value: "unread", label: "Chưa đọc" },
  { value: "read", label: "Đã đọc" },
];

// Lấy thông tin loại thông báo
function getNotificationType(type) {
  return (
    NOTIFICATION_TYPES[type] || {
      label: "Thông báo hệ thống",
      category: "Hệ thống",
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

// Sắp xếp mới nhất trước
function sortNotifications(items) {
  return [...items].sort((a, b) => {
    return (
      new Date(b.createdAt || 0).getTime() -
      new Date(a.createdAt || 0).getTime()
    );
  });
}

function DoctorNotifications() {
  const [notifications, setNotifications] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");

  const [updatingId, setUpdatingId] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");

  const [refreshCount, setRefreshCount] = useState(0);

  // Tải thông báo từ hệ thống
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

  // Đếm số thông báo chưa đọc
  const unreadCount = useMemo(() => {
    return notifications.filter((item) => !item.isRead).length;
  }, [notifications]);

  const readCount = notifications.length - unreadCount;

  // Lọc thông báo theo trạng thái và từ khóa
  const filteredNotifications = useMemo(() => {
    const keyword = searchTerm.trim().toLocaleLowerCase("vi");

    return sortedNotifications.filter((item) => {
      const matchesStatus =
        selectedFilter === "all" ||
        (selectedFilter === "unread" && !item.isRead) ||
        (selectedFilter === "read" && item.isRead);

      const searchableText = [
        item.title,
        item.message,
        getNotificationType(item.type).category,
        getNotificationType(item.type).label,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase("vi");

      const matchesSearch =
        !keyword || searchableText.includes(keyword);

      return matchesStatus && matchesSearch;
    });
  }, [sortedNotifications, selectedFilter, searchTerm]);

  // Đếm theo từng bộ lọc
  const filterCounts = {
    all: notifications.length,
    unread: unreadCount,
    read: readCount,
  };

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

  // Xóa nội dung tìm kiếm
  const handleClearSearch = () => {
    setSearchTerm("");
  };

  return (
    <main className="doctor-notifications-page">
      {/* TIÊU ĐỀ */}
      <header className="doctor-notifications-header">
        <div>
          <span className="doctor-notifications-eyebrow">
            CẬP NHẬT TỪ HỆ THỐNG
          </span>

          <h2>Thông báo</h2>

          <p>
            Theo dõi kết quả xử lý yêu cầu và các thông tin dành cho bác sĩ.
          </p>
        </div>

        <div className="doctor-notifications-header-actions">
          <div className="doctor-notifications-count">
            <span className="doctor-notifications-count-icon">
              🔔
            </span>

            <div>
              <strong>{unreadCount}</strong>
              <span>Thông báo chưa đọc</span>
            </div>
          </div>

          <button
            type="button"
            className="doctor-notifications-refresh"
            onClick={() => setRefreshCount((value) => value + 1)}
            disabled={loading}
          >
            <span aria-hidden="true">↻</span>
            Làm mới
          </button>
        </div>
      </header>

      {/* THỐNG KÊ */}
      <section className="doctor-notifications-summary">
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

      {/* DANH SÁCH THÔNG BÁO */}
      <section className="doctor-notifications-section">
        <div className="doctor-notifications-section-heading">
          <div>
            <h3>Danh sách thông báo</h3>
            <p>Thông báo mới nhất được hiển thị ở đầu danh sách.</p>
          </div>

          <div className="doctor-notifications-search">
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
        <div className="doctor-notifications-filter">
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
          <div className="doctor-notifications-feedback error" role="alert">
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
          <div className="doctor-notifications-feedback error" role="alert">
            {actionError}
          </div>
        )}

        {/* ĐANG TẢI */}
        {loading ? (
          <div className="doctor-notifications-loading">
            <span>◷</span>
            <p>Đang tải danh sách thông báo...</p>
          </div>
        ) : !error ? (
          notifications.length === 0 ? (
            <div className="doctor-notifications-empty">
              <div className="doctor-notifications-empty-icon">🔔</div>

              <h3>Bạn chưa có thông báo nào</h3>

              <p>
                Các thông báo từ hệ thống sẽ được hiển thị tại đây
                khi có cập nhật.
              </p>

              <button
                type="button"
                onClick={() => setRefreshCount((value) => value + 1)}
              >
                Kiểm tra lại
              </button>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="doctor-notifications-empty filtered">
              <div className="doctor-notifications-empty-icon">⌕</div>

              <h3>Không tìm thấy thông báo phù hợp</h3>

              <p>
                Hãy thay đổi bộ lọc hoặc từ khóa tìm kiếm để xem các
                thông báo khác.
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
              <div className="doctor-notifications-result-count">
                Hiển thị{" "}
                <strong>{filteredNotifications.length}</strong> trên{" "}
                <strong>{notifications.length}</strong> thông báo
              </div>

              <div className="doctor-notifications-list">
                {filteredNotifications.map((item) => {
                  const type = getNotificationType(item.type);
                  const isUpdating = updatingId === item._id;

                  return (
                    <article
                      className={`doctor-notification-card ${
                        item.isRead ? "read" : "unread"
                      }`}
                      key={item._id}
                    >
                      <div
                        className={`doctor-notification-icon ${type.className}`}
                        aria-hidden="true"
                      >
                        {type.icon}
                      </div>

                      <div className="doctor-notification-content">
                        <div className="doctor-notification-title-row">
                          <h4>{item.title || type.label}</h4>

                          {!item.isRead && (
                            <span className="doctor-notification-new">
                              Chưa đọc
                            </span>
                          )}
                        </div>

                        <p className="doctor-notification-message">
                          {item.message || "Không có nội dung thông báo."}
                        </p>

                        <div className="doctor-notification-meta">
                          <span>
                            <i aria-hidden="true">◷</i>
                            {formatDate(item.createdAt)}
                          </span>

                          <span className="doctor-notification-category">
                            {type.category}
                          </span>
                        </div>

                        <div className="doctor-notification-footer">
                          {!item.isRead ? (
                            <button
                              type="button"
                              className="doctor-notification-read-button"
                              onClick={() => handleMarkAsRead(item._id)}
                              disabled={Boolean(updatingId)}
                            >
                              {isUpdating
                                ? "Đang cập nhật..."
                                : "Đánh dấu đã đọc"}
                            </button>
                          ) : (
                            <span className="doctor-notification-read-label">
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
    </main>
  );
}

export default DoctorNotifications;
