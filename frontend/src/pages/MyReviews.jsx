
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import "./MyReviews.css";

function formatDate(date) {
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

// Lấy khóa tháng theo múi giờ Việt Nam: YYYY-MM
function getMonthKey(date) {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(parsedDate);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  return year && month ? `${year}-${month}` : "";
}

// Hiển thị nhãn tháng, ví dụ: Tháng 12/2026
function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-");

  return `Tháng ${Number(month)}/${year}`;
}

function ReviewStars({ rating }) {
  const value = Math.min(5, Math.max(0, Number(rating) || 0));

  return (
    <div className="review-rating">
      <div className="review-stars" aria-label={`${value} trên 5 sao`}>
        {Array.from({ length: 5 }, (_, index) => (
          <span
            key={index}
            className={index < value ? "review-star active" : "review-star"}
          >
            ★
          </span>
        ))}
      </div>

      <strong>{value}/5 sao</strong>
    </div>
  );
}

function MyReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedReview, setSelectedReview] = useState(null);

  // Bộ lọc theo tháng, mặc định hiển thị tất cả
  const [selectedMonth, setSelectedMonth] = useState("all");

  // Sắp xếp đánh giá mới nhất lên trước
  const sortedReviews = useMemo(() => {
    return [...reviews].sort((a, b) => {
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });
  }, [reviews]);

  // Tạo danh sách tháng có đánh giá
  const availableMonths = useMemo(() => {
    return [
      ...new Set(
        reviews
          .map((review) => getMonthKey(review.createdAt))
          .filter(Boolean)
      ),
    ].sort((a, b) => b.localeCompare(a));
  }, [reviews]);

  // Lọc đánh giá theo tháng được chọn
  const filteredReviews = useMemo(() => {
    if (selectedMonth === "all") {
      return sortedReviews;
    }

    return sortedReviews.filter(
      (review) => getMonthKey(review.createdAt) === selectedMonth
    );
  }, [sortedReviews, selectedMonth]);

  // Lấy danh sách đánh giá
  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const response = await api.get("/reviews/my-reviews");

        if (!response.data.success) {
          throw new Error(
            response.data.message || "Không thể tải danh sách đánh giá."
          );
        }

        setReviews(response.data.reviews || []);
      } catch (err) {
        setError(
          err.response?.data?.message ||
            err.message ||
            "Không thể tải danh sách đánh giá."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchReviews();
  }, []);

  // Khóa cuộn nền và hỗ trợ phím ESC
  useEffect(() => {
    if (!selectedReview) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedReview(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedReview]);

  return (
    <main className="my-reviews-page">
      <div className="my-reviews-container">
        <header className="reviews-heading">
          <div>
            <span className="reviews-eyebrow">KHU VỰC BỆNH NHÂN</span>

            <h1>Đánh giá của tôi</h1>

            <p>
              Theo dõi những đánh giá dịch vụ bạn đã gửi đến phòng khám.
            </p>
          </div>

          {/* <Link to="/patient" className="reviews-back-button">
            Khu vực của tôi
          </Link> */}
        </header>

        {loading ? (
          <div className="reviews-message">
            Đang tải danh sách đánh giá...
          </div>
        ) : error ? (
          <div className="reviews-error" role="alert">
            {error}
          </div>
        ) : (
          <>
            <div className="reviews-summary">
              <span>Tổng số đánh giá</span>
              <strong>{reviews.length}</strong>
            </div>

            {sortedReviews.length === 0 ? (
              <div className="reviews-empty">
                <div className="reviews-empty-icon">☆</div>

                <h3>Bạn chưa có đánh giá nào</h3>

                <p>
                  Những đánh giá sau khi hoàn thành lịch khám
                  sẽ được hiển thị tại đây.
                </p>

                <Link to="/patient/appointments">
                  Xem lịch hẹn của tôi
                </Link>
              </div>
            ) : (
              <section className="reviews-content">
                <div className="reviews-section-heading">
                  <div>
                    <h2>Lịch sử đánh giá</h2>
                    <p>
                      Đánh giá mới nhất được hiển thị ở đầu danh sách.
                    </p>
                  </div>

                  <div className="review-filter">
                    <label htmlFor="review-month">
                      Lọc theo tháng
                    </label>

                    <select
                      id="review-month"
                      value={selectedMonth}
                      onChange={(event) =>
                        setSelectedMonth(event.target.value)
                      }
                    >
                      <option value="all">Tất cả thời gian</option>

                      {availableMonths.map((month) => (
                        <option key={month} value={month}>
                          {formatMonthLabel(month)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {filteredReviews.length === 0 ? (
                  <div className="reviews-empty">
                    <div className="reviews-empty-icon">📅</div>

                    <h3>Không có đánh giá trong thời gian này</h3>

                    <p>
                      Bạn chưa gửi đánh giá trong tháng đã chọn.
                      Hãy chọn tháng khác hoặc xem tất cả thời gian.
                    </p>
                  </div>
                ) : (
                  <div className="reviews-grid">
                    {filteredReviews.map((review) => (
                      <article
                        className="review-card"
                        key={review.reviewId}
                      >
                        <div className="review-card-top">
                          <span className="review-card-icon">⭐</span>

                          <span className="review-card-label">
                            ĐÃ GỬI ĐÁNH GIÁ
                          </span>
                        </div>

                        <h3>
                          {review.serviceName || "Dịch vụ nha khoa"}
                        </h3>

                        <span className="review-date">
                          {formatDate(review.createdAt)}
                        </span>

                        <ReviewStars rating={review.rating} />

                        <p className="review-preview">
                          {review.comment?.trim()
                            ? review.comment
                            : "Bạn chưa để lại nhận xét cho dịch vụ này."}
                        </p>

                        <button
                          type="button"
                          className="review-detail-button"
                          onClick={() => setSelectedReview(review)}
                        >
                          Xem chi tiết
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {/* CỬA SỔ CHI TIẾT ĐÁNH GIÁ */}
      {selectedReview && (
        <div
          className="review-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedReview(null);
            }
          }}
        >
          <section
            className="review-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-detail-title"
          >
            <div className="review-modal-header">
              <div>
                <span className="reviews-eyebrow">
                  CHI TIẾT ĐÁNH GIÁ
                </span>

                <h2 id="review-detail-title">
                  {selectedReview.serviceName || "Dịch vụ nha khoa"}
                </h2>
              </div>

              <button
                type="button"
                className="review-modal-close"
                onClick={() => setSelectedReview(null)}
                aria-label="Đóng cửa sổ chi tiết"
              >
                ×
              </button>
            </div>

            <div className="review-modal-content">
              <div className="review-modal-date">
                <span>Thời gian gửi đánh giá</span>
                <strong>{formatDate(selectedReview.createdAt)}</strong>
              </div>

              <div className="review-modal-rating">
                <span>Mức độ hài lòng</span>
                <ReviewStars rating={selectedReview.rating} />
              </div>

              <div className="review-modal-comment">
                <span>NHẬN XÉT CỦA BẠN</span>

                <p>
                  {selectedReview.comment?.trim()
                    ? selectedReview.comment
                    : "Bạn chưa để lại nhận xét cho dịch vụ này."}
                </p>
              </div>
            </div>

            <div className="review-modal-footer">
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
              >
                Đóng
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default MyReviews;
