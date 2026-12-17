
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import "./MyAppointments.css";

// Định dạng tiền Việt Nam
function formatPrice(price) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(price || 0));
}

// Định dạng ngày khám
function formatDate(date) {
  if (!date) return "Chưa có thông tin";

  return new Date(date).toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// Định dạng thời điểm tạo lịch
function formatDateTime(date) {
  if (!date) return "Chưa có thông tin";

  return new Date(date).toLocaleString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Chuyển trạng thái lịch hẹn sang tiếng Việt
function getStatusInfo(status) {
  const statuses = {
    PENDING_PAYMENT: {
      label: "Chờ thanh toán",
      className: "appointment-pending",
    },
    CONFIRMED: {
      label: "Đã xác nhận",
      className: "appointment-confirmed",
    },
    EXPIRED: {
      label: "Đã hết hạn",
      className: "appointment-expired",
    },
    CANCELLED: {
      label: "Đã hủy",
      className: "appointment-cancelled",
    },
    COMPLETED: {
      label: "Đã khám",
      className: "appointment-completed",
    },
    NO_SHOW: {
      label: "Không đến khám",
      className: "appointment-expired",
    },
    REVIEWED: {
      label: "Đã đánh giá",
      className: "appointment-completed",
    },
  };

  return (
    statuses[status] || {
      label: status || "Chưa xác định",
      className: "appointment-expired",
    }
  );
}

// Chuyển trạng thái hoàn tiền sang tiếng Việt
function getRefundStatus(status) {
  const statuses = {
    NONE: "Chưa có yêu cầu hoàn tiền",
    PENDING: "Đang chờ xử lý",
    APPROVED: "Đã chấp thuận",
    REJECTED: "Đã từ chối",
  };

  return statuses[status] || "Chưa xác định";
}

function MyAppointments() {
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("ALL");

  // Lịch hẹn đang được mở chi tiết
  const [selectedAppointmentId, setSelectedAppointmentId] = useState("");

  // Trạng thái yêu cầu hủy lịch
  const [cancellationTarget, setCancellationTarget] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");
  const [submittingCancellation, setSubmittingCancellation] =
    useState(false);

  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");

  // Tìm lịch hẹn đang được chọn
  const selectedAppointment = appointments.find(
    (item) => item.appointmentId === selectedAppointmentId
  );

  // Lấy danh sách lịch hẹn
  const fetchAppointments = async () => {
    try {
      setError("");

      const response = await api.get("/appointments/my-appointments");

      if (!response.data.success) {
        throw new Error("Không thể tải danh sách lịch hẹn");
      }

      // Lịch mới tạo được hiển thị trước
      const sortedAppointments = [
        ...(response.data.appointments || []),
      ].sort(
        (a, b) =>
          new Date(b.createdAt || b.appointmentDate || 0) -
          new Date(a.createdAt || a.appointmentDate || 0)
      );

      setAppointments(sortedAppointments);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể kết nối máy chủ"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  // Khóa cuộn nền và hỗ trợ đóng cửa sổ bằng phím Escape
  useEffect(() => {
    if (!selectedAppointmentId) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    const handleEscape = (event) => {
      if (event.key === "Escape" && !submittingCancellation) {
        setSelectedAppointmentId("");
        setCancellationTarget("");
        setCancellationReason("");
        setActionError("");
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleEscape);
    };
  }, [selectedAppointmentId, submittingCancellation]);

  // Đóng cửa sổ chi tiết
  const handleCloseDetails = () => {
    if (submittingCancellation) return;

    setSelectedAppointmentId("");
    setCancellationTarget("");
    setCancellationReason("");
    setActionError("");
  };

  // Gửi yêu cầu hủy lịch
  const handleCancellationRequest = async (appointmentId) => {
    if (!cancellationReason.trim()) {
      setActionError("Vui lòng nhập lý do hủy lịch.");
      return;
    }

    setActionError("");
    setActionMessage("");
    setSubmittingCancellation(true);

    try {
      const response = await api.post(
        `/appointments/${appointmentId}/cancel-request`,
        {
          cancellationReason: cancellationReason.trim(),
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể gửi yêu cầu"
        );
      }

      // Cập nhật trạng thái hiển thị
      setAppointments((previous) =>
        previous.map((item) =>
          item.appointmentId === appointmentId
            ? {
                ...item,
                refundStatus: "PENDING",
                cancellationReason: cancellationReason.trim(),
              }
            : item
        )
      );

      setCancellationTarget("");
      setCancellationReason("");

      setActionMessage(
        response.data.message || "Đã gửi yêu cầu hủy lịch thành công."
      );
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          err.message ||
          "Không thể gửi yêu cầu hủy lịch"
      );
    } finally {
      setSubmittingCancellation(false);
    }
  };

  // Lọc và sắp xếp lịch hẹn
  const filteredAppointments = appointments
    .filter(
      (item) =>
        filter === "ALL" || item.status === filter
    )
    .sort(
      (a, b) =>
        new Date(b.createdAt || b.appointmentDate || 0) -
        new Date(a.createdAt || a.appointmentDate || 0)
    );

  // Đếm lịch theo trạng thái
  const confirmedCount = appointments.filter(
    (item) => item.status === "CONFIRMED"
  ).length;

  const pendingCount = appointments.filter(
    (item) => item.status === "PENDING_PAYMENT"
  ).length;

  return (
    <main className="my-appointments-page">
      <div className="my-appointments-container">
        {/* TIÊU ĐỀ */}
        <header className="my-appointments-heading">
          <div>
            <span className="eyebrow">KHU VỰC BỆNH NHÂN</span>
            <h1>Lịch hẹn của tôi</h1>
            <p>
              Theo dõi các lịch khám và thông tin đặt hẹn của bạn.
            </p>
          </div>

          <Link to="/booking" className="appointment-book-button">
            + Đặt lịch mới
          </Link>
        </header>

        {/* THỐNG KÊ NHANH */}
        <div className="appointment-summary">
          <div>
            <span>Tổng số lịch hẹn</span>
            <strong>{appointments.length}</strong>
          </div>

          <div>
            <span>Đã xác nhận</span>
            <strong>{confirmedCount}</strong>
          </div>

          <div>
            <span>Chờ thanh toán</span>
            <strong>{pendingCount}</strong>
          </div>
        </div>

        {/* DANH SÁCH LỊCH HẸN */}
        <section className="appointment-list-section">
          <div className="appointment-list-heading">
            <div>
              <h2>Danh sách lịch hẹn</h2>
              <p>
                Lịch hẹn mới nhất được hiển thị trước.
              </p>
            </div>

            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              aria-label="Lọc lịch hẹn theo trạng thái"
            >
              <option value="ALL">Tất cả lịch hẹn</option>
              <option value="PENDING_PAYMENT">Chờ thanh toán</option>
              <option value="CONFIRMED">Đã xác nhận</option>
              <option value="COMPLETED">Đã khám</option>
              <option value="REVIEWED">Đã đánh giá</option>
              <option value="CANCELLED">Đã hủy</option>
              <option value="EXPIRED">Đã hết hạn</option>
              <option value="NO_SHOW">Không đến khám</option>
            </select>
          </div>

          {/* THÔNG BÁO THAO TÁC */}
          {actionMessage && (
            <p className="appointment-message" role="status">
              {actionMessage}
            </p>
          )}

          {error && (
            <div className="appointment-error" role="alert">
              {error}

              <button
                type="button"
                onClick={fetchAppointments}
              >
                Thử lại
              </button>
            </div>
          )}

          {loading ? (
            <div className="appointment-empty">
              Đang tải danh sách lịch hẹn...
            </div>
          ) : !error && filteredAppointments.length === 0 ? (
            <div className="appointment-empty">
              <span className="appointment-empty-icon">📅</span>
              <h3>
                {appointments.length === 0
                  ? "Bạn chưa có lịch hẹn"
                  : "Không tìm thấy lịch hẹn phù hợp"}
              </h3>
              <p>
                Các lịch hẹn của bạn sẽ được hiển thị tại đây.
              </p>

              <Link
                to="/booking"
                className="appointment-book-button"
              >
                Đặt lịch khám
              </Link>
            </div>
          ) : (
            <div className="appointment-card-grid">
              {filteredAppointments.map((item) => {
                const statusInfo = getStatusInfo(item.status);

                return (
                  <article
                    className="my-appointment-card"
                    key={item.appointmentId}
                  >
                    {/* ĐẦU THẺ */}
                    <div className="appointment-card-top">
                      <div className="appointment-service-icon">
                        🦷
                      </div>

                      <span
                        className={`appointment-status ${statusInfo.className}`}
                      >
                        {statusInfo.label}
                      </span>
                    </div>

                    {/* THÔNG TIN TÓM TẮT */}
                    <div className="appointment-card-body">
                      <span className="appointment-label">
                        DỊCH VỤ
                      </span>

                      <h3 className="appointment-service-name">
                        {item.service?.serviceName ||
                          "Chưa có thông tin"}
                      </h3>

                      <div className="appointment-summary-info">
                        <div>
                          <span>Bác sĩ</span>
                          <strong>
                            {item.doctor?.fullName ||
                              "Chưa có thông tin"}
                          </strong>
                        </div>

                        <div>
                          <span>Ngày khám</span>
                          <strong>
                            {formatDate(item.appointmentDate)}
                          </strong>
                        </div>

                        <div>
                          <span>Giờ khám</span>
                          <strong>
                            {item.startTime && item.endTime
                              ? `${item.startTime} - ${item.endTime}`
                              : "Chưa có thông tin"}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* CUỐI THẺ */}
                    <div className="appointment-card-bottom">
                      <div className="appointment-card-deposit">
                        <span>Tiền đặt cọc</span>
                        <strong>
                          {formatPrice(item.depositAmount)}
                        </strong>
                      </div>

                      <button
                        type="button"
                        className="appointment-detail-button"
                        onClick={() => {
                          setSelectedAppointmentId(item.appointmentId);
                          setCancellationTarget("");
                          setCancellationReason("");
                          setActionError("");
                        }}
                      >
                        Xem chi tiết
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* =====================================
          CỬA SỔ CHI TIẾT LỊCH HẸN
      ===================================== */}
      {selectedAppointment && (
        <div
          className="appointment-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseDetails();
            }
          }}
        >
          <section
            className="appointment-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="appointment-modal-title"
          >
            {/* ĐẦU CỬA SỔ */}
            <div className="appointment-modal-header">
              <div>
                <span className="appointment-label">
                  CHI TIẾT LỊCH HẸN
                </span>

                <h2 id="appointment-modal-title">
                  Thông tin lịch khám
                </h2>
              </div>

              <button
                type="button"
                className="appointment-modal-close"
                onClick={handleCloseDetails}
                disabled={submittingCancellation}
                aria-label="Đóng chi tiết"
              >
                ×
              </button>
            </div>

            {/* TRẠNG THÁI */}
            <div className="appointment-modal-status">
              <span
                className={`appointment-status ${
                  getStatusInfo(selectedAppointment.status).className
                }`}
              >
                {getStatusInfo(selectedAppointment.status).label}
              </span>

              <span className="appointment-modal-created">
                Ngày đặt:{" "}
                {formatDateTime(selectedAppointment.createdAt)}
              </span>
            </div>

            {/* THÔNG TIN DỊCH VỤ */}
            <div className="appointment-detail-section">
              <h3>Thông tin dịch vụ</h3>

              <div className="appointment-detail-grid">
                <div>
                  <span>Dịch vụ</span>
                  <strong>
                    {selectedAppointment.service?.serviceName ||
                      "Chưa có thông tin"}
                  </strong>
                </div>

                <div>
                  <span>Giá dịch vụ</span>
                  <strong>
                    {formatPrice(
                      selectedAppointment.service?.price
                    )}
                  </strong>
                </div>

                <div>
                  <span>Thời lượng dự kiến</span>
                  <strong>
                    {selectedAppointment.service?.duration
                      ? `${selectedAppointment.service.duration} phút`
                      : "Chưa có thông tin"}
                  </strong>
                </div>
              </div>
            </div>

            {/* THÔNG TIN BÁC SĨ VÀ LỊCH KHÁM */}
            <div className="appointment-detail-section">
              <h3>Thông tin lịch khám</h3>

              <div className="appointment-detail-grid">
                <div>
                  <span>Bác sĩ phụ trách</span>
                  <strong>
                    {selectedAppointment.doctor?.fullName ||
                      "Chưa có thông tin"}
                  </strong>
                  <small>
                    {selectedAppointment.doctor?.specialization || ""}
                  </small>
                </div>

                <div>
                  <span>Ngày khám</span>
                  <strong>
                    {formatDate(
                      selectedAppointment.appointmentDate
                    )}
                  </strong>
                </div>

                <div>
                  <span>Khung giờ</span>
                  <strong>
                    {selectedAppointment.startTime &&
                    selectedAppointment.endTime
                      ? `${selectedAppointment.startTime} - ${selectedAppointment.endTime}`
                      : "Chưa có thông tin"}
                  </strong>
                </div>

                <div>
                  <span>Mã lịch hẹn</span>
                  <strong className="appointment-detail-id">
                    {selectedAppointment.appointmentId}
                  </strong>
                </div>
              </div>
            </div>

            {/* THÔNG TIN THANH TOÁN */}
            <div className="appointment-detail-section">
              <h3>Thông tin thanh toán</h3>

              <div className="appointment-detail-grid">
                <div>
                  <span>Tiền đặt cọc</span>
                  <strong className="appointment-detail-price">
                    {formatPrice(selectedAppointment.depositAmount)}
                  </strong>
                </div>

                <div>
                  <span>Trạng thái hoàn tiền</span>
                  <strong>
                    {getRefundStatus(
                      selectedAppointment.refundStatus
                    )}
                  </strong>
                </div>
              </div>
            </div>

            {/* GHI CHÚ */}
            {selectedAppointment.note && (
              <div className="appointment-detail-section">
                <h3>Ghi chú khi đặt lịch</h3>

                <p className="appointment-detail-note">
                  {selectedAppointment.note}
                </p>
              </div>
            )}

            {/* THÔNG TIN YÊU CẦU HỦY */}
            {selectedAppointment.cancellationReason && (
              <div className="appointment-detail-section">
                <h3>Lý do yêu cầu hủy lịch</h3>

                <p className="appointment-detail-note">
                  {selectedAppointment.cancellationReason}
                </p>
              </div>
            )}

            {/* THÔNG BÁO THAO TÁC */}
            {actionError && (
              <p className="appointment-error" role="alert">
                {actionError}
              </p>
            )}

            {/* BIỂU MẪU YÊU CẦU HỦY */}
            {cancellationTarget ===
            selectedAppointment.appointmentId ? (
              <div className="cancellation-form">
                <h3>Yêu cầu hủy lịch hẹn</h3>

                <p>
                  Yêu cầu hủy lịch cần được gửi trước giờ khám
                  ít nhất 12 tiếng.
                </p>

                <textarea
                  rows="3"
                  placeholder="Nhập lý do bạn muốn hủy lịch..."
                  value={cancellationReason}
                  onChange={(event) =>
                    setCancellationReason(event.target.value)
                  }
                  disabled={submittingCancellation}
                />

                <div className="cancellation-form-actions">
                  <button
                    type="button"
                    className="cancellation-submit"
                    disabled={submittingCancellation}
                    onClick={() =>
                      handleCancellationRequest(
                        selectedAppointment.appointmentId
                      )
                    }
                  >
                    {submittingCancellation
                      ? "Đang gửi..."
                      : "Gửi yêu cầu"}
                  </button>

                  <button
                    type="button"
                    className="cancellation-close"
                    disabled={submittingCancellation}
                    onClick={() => {
                      setCancellationTarget("");
                      setCancellationReason("");
                      setActionError("");
                    }}
                  >
                    Quay lại
                  </button>
                </div>
              </div>
            ) : (
              <div className="appointment-modal-actions">
                {selectedAppointment.status === "PENDING_PAYMENT" && (
                  <Link
                    to={`/payment/${selectedAppointment.appointmentId}`}
                    className="appointment-pay-button"
                  >
                    Thanh toán ngay
                  </Link>
                )}

                {selectedAppointment.status === "CONFIRMED" &&
                  !selectedAppointment.cancellationReason &&
                  selectedAppointment.refundStatus === "NONE" && (
                    <button
                      type="button"
                      className="appointment-cancel-button"
                      onClick={() => {
                        setCancellationTarget(
                          selectedAppointment.appointmentId
                        );
                        setCancellationReason("");
                        setActionError("");
                        setActionMessage("");
                      }}
                    >
                      Yêu cầu hủy lịch
                    </button>
                  )}

                {selectedAppointment.refundStatus === "PENDING" && (
                  <span className="cancellation-pending">
                    Yêu cầu hủy lịch đang chờ Admin xử lý.
                  </span>
                )}

                {selectedAppointment.refundStatus === "REJECTED" && (
                  <span className="cancellation-rejected">
                    Yêu cầu hủy lịch đã bị từ chối.
                  </span>
                )}

                <button
                  type="button"
                  className="appointment-modal-done"
                  onClick={handleCloseDetails}
                >
                  Đóng
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default MyAppointments;
