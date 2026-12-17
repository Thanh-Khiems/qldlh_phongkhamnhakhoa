
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../services/api";
import "./Payment.css";

function formatPrice(price) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(price || 0));
}

function Payment() {
  const { appointmentId } = useParams();

  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [message, setMessage] = useState("");

  // Tạo giao dịch thanh toán
  const createPayment = async () => {
    setError("");
    setLoading(true);

    try {
      const response = await api.post(
        `/appointments/${appointmentId}/payments`
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể tạo giao dịch"
        );
      }

      // Backend có hai dạng trả về:
      // Giao dịch mới nằm trong response.data.payment
      // Giao dịch đang chờ nằm trực tiếp trong response.data
      const paymentData = response.data.payment || response.data;

      if (!paymentData.paymentId) {
        throw new Error("Không nhận được mã giao dịch");
      }

      setPayment({
        paymentId: paymentData.paymentId,
        amount: paymentData.amount,
        status: paymentData.status,
      });

      setMessage(response.data.message);
    } catch (error) {
      setError(
        error.response?.data?.message ||
        error.message ||
        "Không thể tạo giao dịch thanh toán"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    createPayment();
  }, [appointmentId]);

  // Gửi kết quả thanh toán mô phỏng
  const handlePaymentResult = async (status) => {
    if (!payment) return;

    setError("");
    setProcessing(true);

    try {
      const response = await api.post(
        `/payments/${payment.paymentId}/result`,
        { status }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể xử lý thanh toán"
        );
      }

      setResult(status);
      setMessage(response.data.message);

      setPayment((previous) => ({
        ...previous,
        status:
          response.data.paymentStatus || status,
      }));
    } catch (error) {
      setError(
        error.response?.data?.message ||
        error.message ||
        "Thanh toán không thành công"
      );
    } finally {
      setProcessing(false);
    }
  };

  // Tạo giao dịch mới sau khi giao dịch trước thất bại
  const handleRetry = async () => {
    setResult("");
    setPayment(null);
    await createPayment();
  };

  if (loading) {
    return (
      <main className="payment-page">
        <div className="payment-card">
          <p>Đang chuẩn bị giao dịch thanh toán...</p>
        </div>
      </main>
    );
  }

  if (result === "SUCCESS") {
    return (
      <main className="payment-page">
        <section className="payment-card">
          <div className="payment-success-icon">✓</div>

          <span className="eyebrow">THANH TOÁN THÀNH CÔNG</span>

          <h1>Lịch hẹn đã được xác nhận!</h1>

          <p className="payment-description">
            Giao dịch đã được xử lý thành công.
            Cảm ơn bạn đã sử dụng dịch vụ của NhaKhoa+.
          </p>

          <div className="payment-summary">
            <div>
              <span>Mã lịch hẹn</span>
              <strong>{appointmentId}</strong>
            </div>

            <div>
              <span>Mã giao dịch</span>
              <strong>{payment.paymentId}</strong>
            </div>

            <div>
              <span>Số tiền</span>
              <strong>{formatPrice(payment.amount)}</strong>
            </div>

            <div>
              <span>Trạng thái thanh toán</span>
              <strong className="payment-status-success">
                SUCCESS
              </strong>
            </div>
          </div>

          <Link to="/patient" className="payment-primary-button">
            Về khu vực bệnh nhân
          </Link>

          <Link to="/" className="payment-secondary-link">
            Trở về trang chủ
          </Link>
        </section>
      </main>
    );
  }

  if (error && !payment) {
    return (
      <main className="payment-page">
        <section className="payment-card">
          <h1>Không thể tạo giao dịch</h1>

          <p className="payment-error">{error}</p>

          <Link to="/booking" className="payment-primary-button">
            Quay lại đặt lịch
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="payment-page">
      <section className="payment-card">
        <span className="eyebrow">DENTAL CLINIC</span>

        <h1>Thanh toán tiền cọc</h1>

        <p className="payment-description">
          Vui lòng kiểm tra thông tin giao dịch trước khi xác nhận.
        </p>

        <div className="payment-summary">
          <div>
            <span>Mã lịch hẹn</span>
            <strong>{appointmentId}</strong>
          </div>

          <div>
            <span>Mã giao dịch</span>
            <strong>{payment?.paymentId}</strong>
          </div>

          <div>
            <span>Phương thức</span>
            <strong>Thanh toán mô phỏng</strong>
          </div>

          <div className="payment-total">
            <span>Số tiền cần thanh toán</span>
            <strong>{formatPrice(payment?.amount)}</strong>
          </div>
        </div>

        <div className="payment-notice">
          Đây là cổng thanh toán mô phỏng phục vụ kiểm thử đồ án.
          Không phát sinh giao dịch tiền thật.
        </div>

        {error && (
          <p className="payment-error" role="alert">
            {error}
          </p>
        )}

        {message && (
          <p className="payment-message">
            {message}
          </p>
        )}

        {result === "FAILED" ? (
          <>
            <p className="payment-failed-note">
              Giao dịch thất bại. Lịch hẹn vẫn đang chờ thanh toán.
            </p>

            <button
              className="payment-primary-button"
              onClick={handleRetry}
              disabled={loading}
            >
              Thử thanh toán lại
            </button>
          </>
        ) : (
          <div className="payment-actions">
            <button
              className="payment-primary-button"
              onClick={() => handlePaymentResult("SUCCESS")}
              disabled={processing || !payment}
            >
              {processing
                ? "Đang xử lý..."
                : "Xác nhận thanh toán"}
            </button>

            <button
              className="payment-fail-button"
              onClick={() => handlePaymentResult("FAILED")}
              disabled={processing || !payment}
            >
              Thanh toán thất bại
            </button>
          </div>
        )}

        {/* <Link to="/patient" className="payment-secondary-link">
          Về khu vực bệnh nhân
        </Link> */}
      </section>
    </main>
  );
}

export default Payment;
