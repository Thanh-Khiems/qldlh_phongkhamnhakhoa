
import { useEffect, useState } from "react";
import api from "../services/api";
import "./AdminCancellationRequests.css";

function AdminCancellationRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [processingId, setProcessingId] = useState("");

  // Lấy danh sách yêu cầu hủy lịch đang chờ xử lý
  const fetchRequests = async () => {
    try {
      const response = await api.get("/admin/cancellation-requests");

      if (response.data.success) {
        setRequests(response.data.requests || []);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Không thể tải yêu cầu hủy lịch"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  // Định dạng ngày giờ
  const formatDate = (date) => {
    if (!date) return "Chưa xác định";

    return new Date(date).toLocaleDateString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  // Định dạng tiền Việt Nam
  const formatCurrency = (amount) => {
    return Number(amount || 0).toLocaleString("vi-VN") + " đ";
  };

  // Duyệt hoặc từ chối yêu cầu
  const handleDecision = async (request, decision) => {
    const isApprove = decision === "approve";

    const confirmed = window.confirm(
      isApprove
        ? "Bạn có chắc chắn muốn duyệt yêu cầu hủy lịch này? Khung giờ sẽ được giải phóng."
        : "Bạn có chắc chắn muốn từ chối yêu cầu hủy lịch này?"
    );

    if (!confirmed) return;

    try {
      setProcessingId(request.appointmentId);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/admin/appointments/${request.appointmentId}/cancellation/${decision}`
      );

      if (response.data.success) {
        setRequests((previous) =>
          previous.filter(
            (item) => item.appointmentId !== request.appointmentId
          )
        );

        setSuccess(response.data.message || "Đã xử lý yêu cầu thành công.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Không thể xử lý yêu cầu hủy lịch"
      );
    } finally {
      setProcessingId("");
    }
  };

  return (
    <div className="admin-management-page">
      <header className="admin-management-header">
        <div>
          <h2>Yêu cầu hủy lịch</h2>
          <p>Xem xét và xử lý yêu cầu hủy lịch khám của bệnh nhân.</p>
        </div>

        <div className="admin-pending-count">
          <strong>{requests.length}</strong>
          <span>Đang chờ xử lý</span>
        </div>
      </header>

      {error && (
        <div className="admin-management-alert error">{error}</div>
      )}

      {success && (
        <div className="admin-management-alert success">{success}</div>
      )}

      <section className="admin-management-section">
        <div className="admin-management-section-heading">
          <div>
            <h3>Danh sách yêu cầu</h3>
            <p>Các yêu cầu đang chờ quản trị viên xử lý.</p>
          </div>
        </div>

        {loading && (
          <p className="admin-management-feedback">
            Đang tải danh sách yêu cầu...
          </p>
        )}

        {!loading && requests.length === 0 && !error && (
          <div className="admin-management-empty">
            <span>📋</span>
            <h3>Không có yêu cầu hủy lịch</h3>
            <p>Các yêu cầu mới sẽ xuất hiện tại đây.</p>
          </div>
        )}

        {!loading && requests.length > 0 && (
          <div className="admin-request-list">
            {requests.map((item) => (
              <article
                className="admin-request-card"
                key={item.appointmentId}
              >
                <div className="admin-request-card-header">
                  <div>
                    <h3>{item.patient?.fullName || "Chưa có tên bệnh nhân"}</h3>
                    <span>
                      {item.patient?.phone || "Chưa có số điện thoại"}
                    </span>
                  </div>

                  <span className="admin-request-status">
                    Chờ xử lý
                  </span>
                </div>

                <div className="admin-request-details">
                  <div>
                    <span>Dịch vụ</span>
                    <strong>
                      {item.service?.serviceName || "Chưa xác định"}
                    </strong>
                  </div>

                  <div>
                    <span>Bác sĩ</span>
                    <strong>
                      {item.doctor?.fullName || "Chưa xác định"}
                    </strong>
                  </div>

                  <div>
                    <span>Ngày khám</span>
                    <strong>{formatDate(item.appointmentDate)}</strong>
                  </div>

                  <div>
                    <span>Giờ khám</span>
                    <strong>
                      {item.startTime || "--:--"} - {item.endTime || "--:--"}
                    </strong>
                  </div>

                  <div>
                    <span>Tiền cọc</span>
                    <strong>{formatCurrency(item.depositAmount)}</strong>
                  </div>

                  <div>
                    <span>Trạng thái hoàn tiền</span>
                    <strong>{item.refundStatus || "Chưa xác định"}</strong>
                  </div>
                </div>

                <div className="admin-request-reason">
                  <span>Lý do hủy lịch</span>
                  <p>{item.cancellationReason || "Không có lý do."}</p>
                </div>

                <div className="admin-request-actions">
                  <button
                    type="button"
                    className="admin-approve-button"
                    onClick={() => handleDecision(item, "approve")}
                    disabled={processingId === item.appointmentId}
                  >
                    {processingId === item.appointmentId
                      ? "Đang xử lý..."
                      : "Duyệt yêu cầu"}
                  </button>

                  <button
                    type="button"
                    className="admin-reject-button"
                    onClick={() => handleDecision(item, "reject")}
                    disabled={processingId === item.appointmentId}
                  >
                    Từ chối
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default AdminCancellationRequests;
