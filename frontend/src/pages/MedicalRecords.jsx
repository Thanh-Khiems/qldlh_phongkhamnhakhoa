
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import "./MedicalRecords.css";

function formatDate(date) {
  if (!date) return "Chưa có thông tin";

  return new Date(date).toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function getMonthKey(date) {
  if (!date) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date(date));

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  return year && month ? `${year}-${month}` : "";
}

function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-");
  return `Tháng ${Number(month)}/${year}`;
}

function MedicalRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [reviewsByAppointment, setReviewsByAppointment] = useState({});

  const [selectedDetail, setSelectedDetail] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);

  const [selectedMonth, setSelectedMonth] = useState("all");

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSuccess, setReviewSuccess] = useState("");

  // Sắp xếp hồ sơ mới nhất lên trước
  const sortedRecords = useMemo(() => {
    return [...records].sort((a, b) => {
      const dateA = new Date(a.createdAt || a.appointmentDate || 0);
      const dateB = new Date(b.createdAt || b.appointmentDate || 0);

      return dateB - dateA;
    });
  }, [records]);

  // Lấy danh sách tháng có hồ sơ
  const availableMonths = useMemo(() => {
    return [
      ...new Set(
        records
          .map((record) => getMonthKey(record.appointmentDate))
          .filter(Boolean)
      ),
    ].sort((a, b) => b.localeCompare(a));
  }, [records]);

  // Lọc hồ sơ theo tháng khám
  const filteredRecords = useMemo(() => {
    if (selectedMonth === "all") return sortedRecords;

    return sortedRecords.filter(
      (record) => getMonthKey(record.appointmentDate) === selectedMonth
    );
  }, [sortedRecords, selectedMonth]);

  // Lấy hồ sơ khám và đánh giá đã gửi
  useEffect(() => {
    const fetchMedicalRecords = async () => {
      try {
        const [recordsResponse, reviewsResponse] = await Promise.all([
          api.get("/medical-records/my-records"),
          api.get("/reviews/my-reviews"),
        ]);

        if (
          !recordsResponse.data.success ||
          !reviewsResponse.data.success
        ) {
          throw new Error(
            "Không thể tải dữ liệu hồ sơ y tế hoặc đánh giá."
          );
        }

        setRecords(recordsResponse.data.medicalRecords || []);

        const reviewMap = {};

        (reviewsResponse.data.reviews || []).forEach((review) => {
          reviewMap[String(review.appointmentId)] = review;
        });

        setReviewsByAppointment(reviewMap);
      } catch (err) {
        console.error("Get medical records error:", err);

        setError(
          err.response?.data?.message ||
            err.message ||
            "Không thể tải hồ sơ y tế."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchMedicalRecords();
  }, []);

  // Đóng biểu mẫu đánh giá
  const handleCloseReview = () => {
    if (reviewLoading) return;

    setSelectedRecord(null);
    setReviewError("");
  };

  // Đóng cửa sổ chi tiết
  const handleCloseDetail = () => {
    setSelectedDetail(null);
  };

  // Khóa cuộn nền và hỗ trợ phím ESC khi mở cửa sổ
  useEffect(() => {
    if (!selectedDetail && !selectedRecord) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;

      if (selectedRecord) {
        if (!reviewLoading) {
          handleCloseReview();
        }
      } else if (selectedDetail) {
        handleCloseDetail();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedDetail, selectedRecord, reviewLoading]);

  // Mở biểu mẫu đánh giá
  const handleOpenReview = (record) => {
    setRating(5);
    setComment("");
    setReviewError("");
    setSelectedRecord(record);
  };

  // Gửi đánh giá đến Backend
  const handleSubmitReview = async (event) => {
    event.preventDefault();

    if (!selectedRecord) return;

    const ratingValue = Number(rating);

    if (
      !Number.isInteger(ratingValue) ||
      ratingValue < 1 ||
      ratingValue > 5
    ) {
      setReviewError("Vui lòng chọn số sao từ 1 đến 5.");
      return;
    }

    const reviewedRecord = selectedRecord;

    try {
      setReviewLoading(true);
      setReviewError("");

      const response = await api.post(
        `/reviews/${reviewedRecord.appointmentId}`,
        {
          rating: ratingValue,
          comment: comment.trim(),
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể gửi đánh giá."
        );
      }

      const savedReview = response.data.review;

      setReviewsByAppointment((previous) => ({
        ...previous,
        [String(reviewedRecord.appointmentId)]: {
          rating: ratingValue,
          comment: comment.trim(),
          createdAt: savedReview?.createdAt || new Date().toISOString(),
        },
      }));

      setReviewSuccess("Đánh giá của bạn đã được gửi thành công!");

      setSelectedRecord(null);
      setRating(5);
      setComment("");

      // Giữ cửa sổ chi tiết để bệnh nhân thấy trạng thái đã đánh giá
      setSelectedDetail(reviewedRecord);
    } catch (err) {
      setReviewError(
        err.response?.data?.message ||
          err.message ||
          "Không thể gửi đánh giá."
      );
    } finally {
      setReviewLoading(false);
    }
  };

  return (
    <main className="medical-records-page">
      <div className="medical-records-container">
        <header className="medical-records-heading">
          <div>
            <span className="medical-records-eyebrow">
              KHU VỰC BỆNH NHÂN
            </span>

            <h1>Hồ sơ y tế</h1>

            <p>
              Theo dõi kết quả khám và thông tin điều trị
              của những lần khám trước.
            </p>
          </div>

          {/* <Link to="/patient" className="medical-records-back-button">
            Khu vực của tôi
          </Link> */}
        </header>

        {reviewSuccess && (
          <div className="medical-review-success" role="status">
            {reviewSuccess}
          </div>
        )}

        <section className="medical-records-summary">
          <div>
            <span>Tổng số hồ sơ</span>
            <strong>{records.length}</strong>
          </div>
        </section>

        <section className="medical-records-content">
          <div className="medical-records-section-heading">
            <div>
              <h2>Lịch sử khám và điều trị</h2>
              <p>
                Chọn từng hồ sơ để xem thông tin khám chi tiết.
              </p>
            </div>

            <div className="medical-record-filter">
              <label htmlFor="medical-record-month">
                Lọc theo tháng
              </label>

              <select
                id="medical-record-month"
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

          {loading ? (
            <div className="medical-records-empty">
              Đang tải hồ sơ y tế...
            </div>
          ) : error ? (
            <div className="medical-records-error" role="alert">
              {error}
            </div>
          ) : records.length === 0 ? (
            <div className="medical-records-empty">
              <span className="medical-records-empty-icon">📋</span>

              <h3>Chưa có hồ sơ y tế</h3>

              <p>
                Hồ sơ sẽ xuất hiện tại đây sau khi bạn hoàn thành
                một lần khám tại phòng khám.
              </p>

              <Link to="/booking" className="medical-records-book-button">
                Đặt lịch khám
              </Link>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="medical-records-empty">
              <span className="medical-records-empty-icon">📅</span>

              <h3>Không có hồ sơ trong thời gian này</h3>

              <p>
                Bạn chưa có hồ sơ khám trong tháng đã chọn.
                Hãy chọn tháng khác hoặc xem tất cả thời gian.
              </p>
            </div>
          ) : (
            <div className="medical-records-grid">
              {filteredRecords.map((record) => {
                const savedReview =
                  reviewsByAppointment[String(record.appointmentId)];

                const savedRating = Math.min(
                  5,
                  Math.max(0, Number(savedReview?.rating) || 0)
                );

                return (
                  <article
                    className="medical-record-card"
                    key={record.medicalRecordId}
                  >
                    <div className="medical-record-card-top">
                      <span className="medical-record-card-icon">
                        📋
                      </span>

                      <span
                        className={`medical-record-status ${
                          savedReview ? "reviewed" : ""
                        }`}
                      >
                        {savedReview ? "Đã đánh giá" : "Đã khám"}
                      </span>
                    </div>

                    <div className="medical-record-card-main">
                      <span className="medical-record-label">
                        HỒ SƠ KHÁM
                      </span>

                      <h3>
                        {record.serviceName || "Dịch vụ nha khoa"}
                      </h3>

                      <p className="medical-record-date">
                        Ngày khám: {formatDate(record.appointmentDate)}
                      </p>
                    </div>

                    <div className="medical-record-card-info">
                      <div>
                        <span>Bác sĩ</span>
                        <strong>
                          {record.doctor?.fullName || "Chưa có thông tin"}
                        </strong>
                      </div>

                      <div>
                        <span>Chẩn đoán</span>
                        <p>
                          {record.diagnosis || "Chưa có thông tin"}
                        </p>
                      </div>
                    </div>

                    {savedReview && (
                      <div className="medical-record-card-rating">
                        <span>{"★".repeat(savedRating)}</span>
                        <strong>{savedRating}/5 sao</strong>
                      </div>
                    )}

                    <button
                      type="button"
                      className="medical-record-detail-button"
                      onClick={() => setSelectedDetail(record)}
                    >
                      Xem chi tiết
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* CỬA SỔ CHI TIẾT HỒ SƠ */}
      {selectedDetail && (
        <div
          className="medical-record-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseDetail();
            }
          }}
        >
          <section
            className="medical-record-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="medical-record-detail-title"
          >
            <div className="medical-record-modal-header">
              <div>
                <span className="medical-record-label">
                  CHI TIẾT HỒ SƠ KHÁM
                </span>

                <h2 id="medical-record-detail-title">
                  {selectedDetail.serviceName || "Dịch vụ nha khoa"}
                </h2>
              </div>

              <button
                type="button"
                className="medical-record-modal-close"
                onClick={handleCloseDetail}
                aria-label="Đóng cửa sổ chi tiết"
              >
                ×
              </button>
            </div>

            <div className="medical-record-modal-content">
              <div className="medical-record-modal-info">
                <div>
                  <span>Ngày khám</span>
                  <strong>
                    {formatDate(selectedDetail.appointmentDate)}
                  </strong>
                </div>

                <div>
                  <span>Giờ khám</span>
                  <strong>
                    {selectedDetail.time?.startTime &&
                    selectedDetail.time?.endTime
                      ? `${selectedDetail.time.startTime} - ${selectedDetail.time.endTime}`
                      : "Chưa có thông tin"}
                  </strong>
                </div>

                <div>
                  <span>Bác sĩ phụ trách</span>
                  <strong>
                    {selectedDetail.doctor?.fullName ||
                      "Chưa có thông tin"}
                  </strong>
                </div>

                <div>
                  <span>Chuyên môn</span>
                  <strong>
                    {selectedDetail.doctor?.specialization ||
                      "Chưa có thông tin"}
                  </strong>
                </div>

                <div>
                  <span>Ngày tạo hồ sơ</span>
                  <strong>{formatDate(selectedDetail.createdAt)}</strong>
                </div>
              </div>

              <div className="medical-record-detail-section">
                <span>CHẨN ĐOÁN</span>
                <p>
                  {selectedDetail.diagnosis || "Chưa có thông tin"}
                </p>
              </div>

              <div className="medical-record-detail-section">
                <span>PHƯƠNG PHÁP ĐIỀU TRỊ</span>
                <p>
                  {selectedDetail.treatment || "Chưa có thông tin"}
                </p>
              </div>

              <div className="medical-record-review-section">
                {reviewsByAppointment[
                  String(selectedDetail.appointmentId)
                ] ? (
                  <div className="medical-record-reviewed">
                    <span>✓ Bạn đã đánh giá dịch vụ này</span>

                    <strong>
                      {"★".repeat(
                        Number(
                          reviewsByAppointment[
                            String(selectedDetail.appointmentId)
                          ].rating
                        ) || 0
                      )}
                      {"☆".repeat(
                        5 -
                          (Number(
                            reviewsByAppointment[
                              String(selectedDetail.appointmentId)
                            ].rating
                          ) || 0)
                      )}
                    </strong>
                  </div>
                ) : (
                  <>
                    <div>
                      <h3>Chia sẻ trải nghiệm của bạn</h3>
                      <p>
                        Đánh giá giúp phòng khám cải thiện chất lượng
                        dịch vụ.
                      </p>
                    </div>

                    <button
                      type="button"
                      className="medical-record-review-button"
                      onClick={() => handleOpenReview(selectedDetail)}
                    >
                      ⭐ Đánh giá dịch vụ
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="medical-record-modal-footer">
              <button
                type="button"
                onClick={handleCloseDetail}
              >
                Đóng
              </button>
            </div>
          </section>
        </div>
      )}

      {/* BIỂU MẪU ĐÁNH GIÁ */}
      {selectedRecord && (
        <div
          className="medical-review-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseReview();
            }
          }}
        >
          <section
            className="medical-review-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="medical-review-title"
          >
            <div className="medical-review-header">
              <div>
                <h2 id="medical-review-title">Đánh giá dịch vụ</h2>

                <p>
                  {selectedRecord.serviceName || "Dịch vụ nha khoa"}
                </p>
              </div>

              <button
                type="button"
                className="medical-review-close"
                onClick={handleCloseReview}
                disabled={reviewLoading}
                aria-label="Đóng biểu mẫu"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitReview}>
              <div className="medical-review-rating">
                <label>Chất lượng dịch vụ</label>

                <div className="medical-review-stars">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={star <= rating ? "selected" : ""}
                      onClick={() => setRating(star)}
                      aria-label={`${star} sao`}
                      aria-pressed={rating === star}
                    >
                      ★
                    </button>
                  ))}
                </div>

                <span>{rating}/5 sao</span>
              </div>

              <div className="medical-review-comment">
                <label>Nhận xét của bạn (không bắt buộc)</label>

                <textarea
                  rows="4"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  placeholder="Chia sẻ trải nghiệm khám và điều trị của bạn..."
                />
              </div>

              {reviewError && (
                <div className="medical-review-error" role="alert">
                  {reviewError}
                </div>
              )}

              <div className="medical-review-actions">
                <button
                  type="button"
                  className="medical-review-cancel"
                  onClick={handleCloseReview}
                  disabled={reviewLoading}
                >
                  Hủy
                </button>

                <button
                  type="submit"
                  className="medical-review-submit"
                  disabled={reviewLoading}
                >
                  {reviewLoading ? "Đang gửi..." : "Gửi đánh giá"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default MedicalRecords;
