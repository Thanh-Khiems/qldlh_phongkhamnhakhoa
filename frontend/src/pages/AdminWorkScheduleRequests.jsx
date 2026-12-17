
import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./AdminWorkScheduleRequests.css";

const getTodayKey = () => {
  // Lấy ngày hiện tại theo múi giờ Việt Nam.
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const getValue = (type) =>
    parts.find((item) => item.type === type)?.value || "";

  return `${getValue("year")}-${getValue("month")}-${getValue("day")}`;
};

const toDateKey = (value) => {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
};

const formatDate = (value) => {
  const dateKey = toDateKey(value);
  if (!dateKey) return "Chưa xác định";

  return new Date(`${dateKey}T00:00:00+07:00`).toLocaleDateString(
    "vi-VN",
    {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }
  );
};

const formatDateTime = (value) => {
  if (!value) return "Chưa xác định";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa xác định";

  return date.toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getDaysUntil = (workDate, todayKey) => {
  const dateKey = toDateKey(workDate);
  if (!dateKey) return null;

  const target = Date.parse(`${dateKey}T00:00:00Z`);
  const today = Date.parse(`${todayKey}T00:00:00Z`);

  if (Number.isNaN(target) || Number.isNaN(today)) return null;

  return Math.round((target - today) / 86400000);
};

const getRequestDays = (request, todayKey) => {
  // Ưu tiên số ngày được Backend trả về.
  if (
    request.daysUntilWorkDate !== undefined &&
    request.daysUntilWorkDate !== null &&
    Number.isFinite(Number(request.daysUntilWorkDate))
  ) {
    return Number(request.daysUntilWorkDate);
  }

  // Nếu Backend chưa trả trường này thì tự tính theo ngày Việt Nam.
  return getDaysUntil(request.workDate, todayKey);
};

const isRequestOverdue = (request, todayKey) => {
  const days = getRequestDays(request, todayKey);

  return request.isOverdue === true || (days !== null && days < 0);
};

const getDueLabel = (request, todayKey) => {
  const days = getRequestDays(request, todayKey);

  if (days === null) return "Chưa xác định thời hạn";
  if (days < 0) return `Quá hạn ${Math.abs(days)} ngày`;
  if (days === 0) return "Đến hạn hôm nay";

  return `Còn ${days} ngày`;
};

const getRequestType = (type) => {
  if (type === "LEAVE") return "Xin nghỉ";
  if (type === "SHIFT_CHANGE") return "Đổi ca làm việc";

  return "Không xác định";
};

const getShiftName = (shift) => {
  const names = {
    MORNING: "Ca sáng",
    AFTERNOON: "Ca chiều",
    EVENING: "Ca tối",
  };

  return names[shift] || shift || "Chưa xác định";
};

const normalizeText = (value) => {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
};

const getRequestId = (request) => {
  return request.requestId || request._id;
};

function AdminWorkScheduleRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [processingId, setProcessingId] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [deadlineFilter, setDeadlineFilter] = useState("ALL");

  const todayKey = getTodayKey();

  // Tải danh sách yêu cầu từ Backend.
  const fetchRequests = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      const response = await api.get("/admin/work-schedule-requests");

      if (response.data.success) {
        setRequests(response.data.requests || []);
      } else {
        throw new Error(
          response.data.message || "Không thể tải danh sách yêu cầu."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể tải danh sách yêu cầu lịch làm việc."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRequests();

    // Chỉ tải danh sách khi trang được mở lần đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tính số lượng yêu cầu theo thời hạn.
  const stats = useMemo(() => {
    const overdueCount = requests.filter((item) =>
      isRequestOverdue(item, todayKey)
    ).length;

    return {
      total: requests.length,
      overdue: overdueCount,
      upcoming: requests.length - overdueCount,
    };
  }, [requests, todayKey]);

  // Tìm kiếm, lọc và sắp xếp danh sách.
  const filteredRequests = useMemo(() => {
    let result = [...requests];

    const keyword = normalizeText(search);

    if (keyword) {
      result = result.filter((item) => {
        const searchableText = normalizeText(
          [
            item.doctor?.fullName,
            item.doctor?.specialization,
            item.reason,
            getRequestType(item.requestType),
            getShiftName(item.shift),
          ].join(" ")
        );

        return searchableText.includes(keyword);
      });
    }

    if (typeFilter !== "ALL") {
      result = result.filter(
        (item) => item.requestType === typeFilter
      );
    }

    if (deadlineFilter === "UPCOMING") {
      result = result.filter(
        (item) => !isRequestOverdue(item, todayKey)
      );
    }

    if (deadlineFilter === "OVERDUE") {
      result = result.filter(
        (item) => isRequestOverdue(item, todayKey)
      );
    }

    // Ưu tiên yêu cầu chưa quá hạn, ngày làm việc gần nhất lên trước.
    result.sort((a, b) => {
      const aOverdue = isRequestOverdue(a, todayKey);
      const bOverdue = isRequestOverdue(b, todayKey);

      if (aOverdue !== bOverdue) {
        return aOverdue ? 1 : -1;
      }

      const dateCompare = toDateKey(a.workDate).localeCompare(
        toDateKey(b.workDate)
      );

      if (dateCompare !== 0) return dateCompare;

      return (
        new Date(a.createdAt || 0).getTime() -
        new Date(b.createdAt || 0).getTime()
      );
    });

    return result;
  }, [requests, search, typeFilter, deadlineFilter, todayKey]);

  const hasActiveFilters =
    search.trim() !== "" ||
    typeFilter !== "ALL" ||
    deadlineFilter !== "ALL";

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("ALL");
    setDeadlineFilter("ALL");
  };

  // Duyệt hoặc từ chối yêu cầu.
  const handleDecision = async (request, decision) => {
    const requestId = getRequestId(request);
    const overdue = isRequestOverdue(request, todayKey);
    const isApprove = decision === "approve";

    // Không cho phép duyệt yêu cầu đã quá ngày làm việc.
    if (isApprove && overdue) {
      setError(
        "Yêu cầu đã quá ngày làm việc. Không thể duyệt hồi tố."
      );
      return;
    }

    const doctorName =
      request.doctor?.fullName || "bác sĩ";

    const confirmMessage = isApprove
      ? `Bạn có chắc chắn muốn duyệt yêu cầu ${getRequestType(
          request.requestType
        ).toLowerCase()} của ${doctorName} vào ngày ${formatDate(
          request.workDate
        )}?\n\nHệ thống sẽ kiểm tra các khung giờ đang được giữ hoặc đã đặt trước khi cập nhật lịch.`
      : `Bạn có chắc chắn muốn từ chối yêu cầu của ${doctorName}?`;

    if (!window.confirm(confirmMessage)) return;

    try {
      setProcessingId(String(requestId));
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/admin/work-schedule-requests/${requestId}/${decision}`
      );

      if (response.data.success) {
        setRequests((previous) =>
          previous.filter(
            (item) => String(getRequestId(item)) !== String(requestId)
          )
        );

        setSuccess(
          response.data.message || "Đã xử lý yêu cầu thành công."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể xử lý yêu cầu lịch làm việc."
      );
    } finally {
      setProcessingId("");
    }
  };

  return (
    <div className="admin-work-requests-page">
      <header className="admin-work-requests-header">
        <div className="admin-work-requests-heading">
          <span className="admin-work-requests-eyebrow">
            QUẢN LÝ LỊCH BÁC SĨ
          </span>
          <h2>Quản lý yêu cầu lịch làm việc</h2>
          <p>
            Theo dõi, xem xét và xử lý yêu cầu xin nghỉ hoặc đổi ca
            từ bác sĩ.
          </p>
        </div>

        <button
          type="button"
          className="admin-work-refresh"
          onClick={() => fetchRequests(true)}
          disabled={loading || refreshing}
        >
          {refreshing ? "Đang tải..." : "↻ Làm mới"}
        </button>
      </header>

      {error && (
        <div className="admin-work-alert error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            Đóng
          </button>
        </div>
      )}

      {success && (
        <div className="admin-work-alert success" role="status">
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess("")}>
            Đóng
          </button>
        </div>
      )}

      <section className="admin-work-stats">
        <article className="admin-work-stat-card">
          <div>
            <span>Tổng yêu cầu chờ xử lý</span>
            <strong>{stats.total}</strong>
            <small>Tất cả yêu cầu đang chờ Admin</small>
          </div>
          <span className="admin-work-stat-icon">▤</span>
        </article>

        <article className="admin-work-stat-card">
          <div>
            <span>Chưa quá hạn</span>
            <strong>{stats.upcoming}</strong>
            <small>Có thể xem xét và duyệt</small>
          </div>
          <span className="admin-work-stat-icon upcoming">◷</span>
        </article>

        <article className="admin-work-stat-card">
          <div>
            <span>Đã quá hạn</span>
            <strong>{stats.overdue}</strong>
            <small>Chỉ có thể từ chối</small>
          </div>
          <span className="admin-work-stat-icon overdue">!</span>
        </article>
      </section>

      {stats.overdue > 0 && (
        <div className="admin-work-overdue-notice">
          <span className="admin-work-notice-icon">!</span>
          <div>
            <strong>Có {stats.overdue} yêu cầu đã quá hạn</strong>
            <p>
              Các yêu cầu này không thể được duyệt hồi tố. Admin
              vẫn có thể xem thông tin và từ chối yêu cầu.
            </p>
          </div>
        </div>
      )}

      <section className="admin-work-section">
        <div className="admin-work-section-heading">
          <div>
            <h3>Danh sách yêu cầu</h3>
            <p>
              Hiển thị {filteredRequests.length} / {requests.length} yêu cầu
              đang chờ xử lý.
            </p>
          </div>
        </div>

        <div className="admin-work-filters">
          <label className="admin-work-search">
            <span>Tìm kiếm</span>
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tên bác sĩ, chuyên môn hoặc lý do..."
            />
          </label>

          <label>
            <span>Loại yêu cầu</span>
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
            >
              <option value="ALL">Tất cả yêu cầu</option>
              <option value="LEAVE">Xin nghỉ</option>
              <option value="SHIFT_CHANGE">Đổi ca làm việc</option>
            </select>
          </label>

          <label>
            <span>Thời hạn</span>
            <select
              value={deadlineFilter}
              onChange={(event) =>
                setDeadlineFilter(event.target.value)
              }
            >
              <option value="ALL">Tất cả thời hạn</option>
              <option value="UPCOMING">Chưa quá hạn</option>
              <option value="OVERDUE">Đã quá hạn</option>
            </select>
          </label>

          {hasActiveFilters && (
            <button
              type="button"
              className="admin-work-clear-filter"
              onClick={clearFilters}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>

        {loading ? (
          <div className="admin-work-feedback">
            <span className="admin-work-loading-dot" />
            Đang tải danh sách yêu cầu...
          </div>
        ) : requests.length === 0 ? (
          <div className="admin-work-empty">
            <span className="admin-work-empty-icon">✓</span>
            <h3>Không có yêu cầu đang chờ</h3>
            <p>
              Khi bác sĩ gửi yêu cầu xin nghỉ hoặc đổi ca, thông tin sẽ
              xuất hiện tại đây.
            </p>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="admin-work-empty">
            <span className="admin-work-empty-icon">⌕</span>
            <h3>Không tìm thấy yêu cầu phù hợp</h3>
            <p>Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc.</p>
            <button
              type="button"
              onClick={clearFilters}
              className="admin-work-empty-button"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="admin-work-list">
            {filteredRequests.map((item) => {
              const requestId = String(getRequestId(item));
              const overdue = isRequestOverdue(item, todayKey);
              const isProcessing = processingId === requestId;

              return (
                <article
                  className={`admin-work-card ${
                    overdue ? "is-overdue" : ""
                  }`}
                  key={requestId}
                >
                  <div className="admin-work-card-header">
                    <div className="admin-work-doctor">
                      <div className="admin-work-doctor-avatar">
                        {(item.doctor?.fullName || "BS")
                          .trim()
                          .charAt(0)
                          .toUpperCase()}
                      </div>

                      <div>
                        <h3>
                          {item.doctor?.fullName ||
                            "Chưa có tên bác sĩ"}
                        </h3>
                        <span>
                          {item.doctor?.specialization ||
                            "Chưa cập nhật chuyên môn"}
                        </span>
                      </div>
                    </div>

                    <div className="admin-work-card-badges">
                      <span className="admin-work-pending">
                        Chờ xử lý
                      </span>

                      <span
                        className={`admin-work-deadline ${
                          overdue ? "overdue" : "upcoming"
                        }`}
                      >
                        {getDueLabel(item, todayKey)}
                      </span>
                    </div>
                  </div>

                  <div className="admin-work-details">
                    <div>
                      <span>Loại yêu cầu</span>
                      <strong
                        className={`admin-work-type ${
                          item.requestType === "LEAVE"
                            ? "leave"
                            : "shift"
                        }`}
                      >
                        {getRequestType(item.requestType)}
                      </strong>
                    </div>

                    <div>
                      <span>Ngày làm việc</span>
                      <strong>{formatDate(item.workDate)}</strong>
                    </div>

                    <div>
                      <span>Ca làm việc</span>
                      <strong>{getShiftName(item.shift)}</strong>
                    </div>

                    <div>
                      <span>Giờ đề xuất</span>
                      <strong>
                        {item.startTime || "--:--"} –{" "}
                        {item.endTime || "--:--"}
                      </strong>
                    </div>
                  </div>

                  <div className="admin-work-reason">
                    <span>Lý do của bác sĩ</span>
                    <p>{item.reason || "Bác sĩ không cung cấp lý do."}</p>
                  </div>

                  <div className="admin-work-card-footer">
                    <small>
                      Gửi lúc: {formatDateTime(item.createdAt)}
                    </small>

                    <div className="admin-work-actions">
                      <button
                        type="button"
                        className="admin-work-approve"
                        onClick={() =>
                          handleDecision(item, "approve")
                        }
                        disabled={isProcessing || overdue}
                        title={
                          overdue
                            ? "Không thể duyệt yêu cầu đã quá ngày làm việc."
                            : "Duyệt yêu cầu"
                        }
                      >
                        {isProcessing
                          ? "Đang xử lý..."
                          : overdue
                          ? "Không thể duyệt"
                          : "Duyệt yêu cầu"}
                      </button>

                      <button
                        type="button"
                        className="admin-work-reject"
                        onClick={() =>
                          handleDecision(item, "reject")
                        }
                        disabled={isProcessing}
                      >
                        Từ chối
                      </button>
                    </div>
                  </div>

                  {overdue && (
                    <div className="admin-work-card-warning">
                      Yêu cầu đã quá ngày làm việc dự kiến. Hệ thống
                      không cho phép duyệt hồi tố.
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminWorkScheduleRequests;
