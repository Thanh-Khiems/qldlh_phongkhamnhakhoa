
import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./DoctorAppointments.css";

// Nhãn trạng thái lịch hẹn
const APPOINTMENT_STATUS = {
  CONFIRMED: "Chờ khám",
  COMPLETED: "Đã khám",
  NO_SHOW: "Bệnh nhân vắng mặt",
  REVIEWED: "Đã đánh giá",
};

// Định dạng ngày theo múi giờ Việt Nam
function formatDate(date) {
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
}

// Lấy khóa tháng theo múi giờ Việt Nam
function getMonthKey(date) {
  if (!date) return "";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(value);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;

  return year && month ? `${year}-${month}` : "";
}

// Hiển thị tên tháng
function formatMonthLabel(monthKey) {
  const [year, month] = monthKey.split("-");

  return `Tháng ${Number(month)}/${year}`;
}

// Định dạng thời gian tạo hồ sơ
function formatDateTime(date) {
  if (!date) return "Chưa có thông tin";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return "Chưa có thông tin";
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

// Hiển thị trạng thái
function getStatusLabel(status) {
  return APPOINTMENT_STATUS[status] || status || "Chưa xác định";
}

// Hiển thị ca làm việc
function getShiftLabel(shift) {
  const labels = {
    MORNING: "Ca sáng",
    AFTERNOON: "Ca chiều",
    EVENING: "Ca tối",
  };

  return labels[shift] || shift || "Chưa xác định";
}

// Hiển thị giới tính
function getGenderLabel(gender) {
  if (!gender) return "Chưa cập nhật";

  const normalized = String(gender).trim().toUpperCase();

  const labels = {
    MALE: "Nam",
    FEMALE: "Nữ",
    OTHER: "Khác",
  };

  return labels[normalized] || gender;
}

function DoctorAppointments() {
  const [appointments, setAppointments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedAppointment, setSelectedAppointment] = useState(null);
  const [editingAppointment, setEditingAppointment] = useState(null);

  const [selectedMonth, setSelectedMonth] = useState("all");
  const [refreshCount, setRefreshCount] = useState(0);

  const [form, setForm] = useState({
    diagnosis: "",
    treatment: "",
  });

  // Lấy danh sách lịch khám được phân công cho bác sĩ
  useEffect(() => {
    let isMounted = true;

    const fetchAppointments = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(
          "/appointments/doctor/my-appointments"
        );

        if (!response.data.success) {
          throw new Error(
            response.data.message ||
              "Không thể tải danh sách hồ sơ bệnh án."
          );
        }

        if (isMounted) {
          setAppointments(response.data.appointments || []);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Không thể tải danh sách hồ sơ bệnh án."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchAppointments();

    return () => {
      isMounted = false;
    };
  }, [refreshCount]);

  // Sắp xếp lịch khám mới nhất lên trước
  const sortedAppointments = useMemo(() => {
    return [...appointments].sort((a, b) => {
      const dateDifference =
        new Date(b.appointmentDate || 0) -
        new Date(a.appointmentDate || 0);

      if (dateDifference !== 0) {
        return dateDifference;
      }

      const timeA = a.time?.startTime || "";
      const timeB = b.time?.startTime || "";

      return timeB.localeCompare(timeA);
    });
  }, [appointments]);

  // Tạo danh sách tháng có lịch khám
  const availableMonths = useMemo(() => {
    return [
      ...new Set(
        appointments
          .map((item) => getMonthKey(item.appointmentDate))
          .filter(Boolean)
      ),
    ].sort((a, b) => b.localeCompare(a));
  }, [appointments]);

  // Lọc lịch khám theo tháng
  const filteredAppointments = useMemo(() => {
    if (selectedMonth === "all") {
      return sortedAppointments;
    }

    return sortedAppointments.filter(
      (item) => getMonthKey(item.appointmentDate) === selectedMonth
    );
  }, [sortedAppointments, selectedMonth]);

  // Thống kê
  const confirmedCount = appointments.filter(
    (item) => item.status === "CONFIRMED"
  ).length;

  const completedCount = appointments.filter(
    (item) => ["COMPLETED", "REVIEWED"].includes(item.status)
  ).length;

  // Khóa cuộn nền và hỗ trợ phím ESC khi mở modal
  useEffect(() => {
    const modalIsOpen = Boolean(
      selectedAppointment || editingAppointment
    );

    if (!modalIsOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedAppointment(null);

        if (!saving) {
          setEditingAppointment(null);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedAppointment, editingAppointment, saving]);

  // Mở cửa sổ chi tiết hồ sơ
  const handleOpenDetails = (appointment) => {
    setSelectedAppointment(appointment);
    setError("");
    setSuccess("");
  };

  // Đóng cửa sổ chi tiết
  const handleCloseDetails = () => {
    setSelectedAppointment(null);
  };

  // Mở biểu mẫu cập nhật kết quả khám
  const handleOpenForm = (appointment) => {
    setEditingAppointment(appointment);

    setForm({
      diagnosis: "",
      treatment: "",
    });

    setError("");
    setSuccess("");
  };

  // Đóng biểu mẫu cập nhật kết quả
  const handleCloseForm = () => {
    if (saving) return;

    setEditingAppointment(null);

    setForm({
      diagnosis: "",
      treatment: "",
    });

    setError("");
  };

  // Cập nhật nội dung biểu mẫu
  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Cập nhật một lịch hẹn trong danh sách
  const updateAppointmentInList = (appointmentId, updates) => {
    setAppointments((previous) =>
      previous.map((item) =>
        String(item.appointmentId) === String(appointmentId)
          ? { ...item, ...updates }
          : item
      )
    );

    setSelectedAppointment((previous) => {
      if (
        previous &&
        String(previous.appointmentId) === String(appointmentId)
      ) {
        return { ...previous, ...updates };
      }

      return previous;
    });
  };

  // Lưu kết quả khám và tạo hồ sơ bệnh án
  const handleSubmitResult = async (event) => {
    event.preventDefault();

    if (!editingAppointment) return;

    if (!form.diagnosis.trim() || !form.treatment.trim()) {
      setError("Vui lòng nhập đầy đủ chẩn đoán và phương pháp điều trị.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/medical-records/appointments/${editingAppointment.appointmentId}/exam-result`,
        {
          status: "COMPLETED",
          diagnosis: form.diagnosis.trim(),
          treatment: form.treatment.trim(),
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể cập nhật kết quả khám."
        );
      }

      const createdRecord = response.data.medicalRecord
        ? {
            ...response.data.medicalRecord,
            createdAt: new Date().toISOString(),
          }
        : null;

      updateAppointmentInList(editingAppointment.appointmentId, {
        status: "COMPLETED",
        medicalRecord: createdRecord,
      });

      setSuccess(
        response.data.message ||
          "Đã cập nhật kết quả khám và tạo hồ sơ bệnh án."
      );

      setEditingAppointment(null);
      setForm({
        diagnosis: "",
        treatment: "",
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể cập nhật kết quả khám."
      );
    } finally {
      setSaving(false);
    }
  };

  // Đánh dấu bệnh nhân vắng mặt
  const handleMarkNoShow = async (appointment) => {
    const confirmed = window.confirm(
      "Bạn có chắc chắn muốn đánh dấu bệnh nhân này vắng mặt không?"
    );

    if (!confirmed) return;

    try {
      setActionLoadingId(appointment.appointmentId);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/medical-records/appointments/${appointment.appointmentId}/exam-result`,
        {
          status: "NO_SHOW",
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message ||
            "Không thể cập nhật trạng thái lịch khám."
        );
      }

      updateAppointmentInList(appointment.appointmentId, {
        status: "NO_SHOW",
      });

      setSuccess("Đã cập nhật trạng thái bệnh nhân vắng mặt.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể cập nhật trạng thái lịch khám."
      );
    } finally {
      setActionLoadingId("");
    }
  };

  return (
    <main className="doctor-appointments-page">
      {/* TIÊU ĐỀ */}
      <header className="doctor-appointments-header">
        <div>
          <span className="doctor-appointments-eyebrow">
            QUẢN LÝ KHÁM CHỮA BỆNH
          </span>

          <h2>Hồ sơ bệnh án</h2>

          <p>
            Theo dõi lịch khám, thông tin bệnh nhân và kết quả điều trị.
          </p>
        </div>

        <button
          type="button"
          className="doctor-appointments-refresh"
          onClick={() => setRefreshCount((value) => value + 1)}
          disabled={loading}
        >
          <span aria-hidden="true">↻</span>
          Làm mới
        </button>
      </header>

      {/* THỐNG KÊ */}
      <section className="doctor-appointment-stats">
        <article className="doctor-appointment-stat">
          <span>Tổng lịch khám</span>
          <strong>{appointments.length}</strong>
        </article>

        <article className="doctor-appointment-stat waiting">
          <span>Chờ khám</span>
          <strong>{confirmedCount}</strong>
        </article>

        <article className="doctor-appointment-stat completed">
          <span>Đã khám</span>
          <strong>{completedCount}</strong>
        </article>
      </section>

      {/* THÔNG BÁO */}
      {error && (
        <div className="doctor-appointment-alert error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="doctor-appointment-alert success" role="status">
          {success}
        </div>
      )}

      {/* DANH SÁCH */}
      <section className="doctor-appointment-section">
        <div className="doctor-appointment-section-heading">
          <div>
            <h3>Danh sách bệnh nhân</h3>
            <p>
              Các lịch khám được phân công cho bạn, sắp xếp mới nhất trước.
            </p>
          </div>

          {!loading && appointments.length > 0 && (
            <div className="doctor-appointment-filter">
              <label htmlFor="doctor-appointment-month">
                Lọc theo tháng
              </label>

              <select
                id="doctor-appointment-month"
                value={selectedMonth}
                onChange={(event) => setSelectedMonth(event.target.value)}
              >
                <option value="all">Tất cả thời gian</option>

                {availableMonths.map((month) => (
                  <option key={month} value={month}>
                    {formatMonthLabel(month)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {loading && (
          <div className="doctor-appointment-feedback">
            <span>◷</span>
            Đang tải danh sách hồ sơ bệnh án...
          </div>
        )}

        {!loading && !error && appointments.length === 0 && (
          <div className="doctor-appointment-empty">
            <span>📋</span>
            <h3>Chưa có lịch khám</h3>
            <p>
              Các lịch khám được xác nhận và phân công sẽ hiển thị tại đây.
            </p>
          </div>
        )}

        {!loading && appointments.length > 0 && filteredAppointments.length === 0 && (
          <div className="doctor-appointment-empty">
            <span>📅</span>
            <h3>Không có lịch khám trong thời gian này</h3>
            <p>
              Bạn chưa có lịch khám trong tháng đã chọn. Hãy chọn tháng khác
              hoặc xem tất cả thời gian.
            </p>
          </div>
        )}

        {!loading && filteredAppointments.length > 0 && (
          <>
            <div className="doctor-appointment-result-count">
              Hiển thị <strong>{filteredAppointments.length}</strong> trên{" "}
              <strong>{appointments.length}</strong> lịch khám
            </div>

            <div className="doctor-appointment-grid">
              {filteredAppointments.map((item) => (
                <article
                  className="doctor-appointment-card"
                  key={item.appointmentId}
                >
                  <div className="doctor-appointment-card-header">
                    <div className="doctor-appointment-patient">
                      <div className="doctor-appointment-patient-avatar">
                        {item.patient?.fullName
                          ?.trim()
                          ?.charAt(0)
                          .toUpperCase() || "B"}
                      </div>

                      <div>
                        <h3>
                          {item.patient?.fullName ||
                            "Chưa có thông tin bệnh nhân"}
                        </h3>

                        <span className="doctor-patient-phone">
                          {item.patient?.phone || "Chưa có số điện thoại"}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`doctor-appointment-status ${item.status?.toLowerCase()}`}
                    >
                      {getStatusLabel(item.status)}
                    </span>
                  </div>

                  <div className="doctor-appointment-card-service">
                    <span className="doctor-appointment-service-icon">
                      ✚
                    </span>

                    <div>
                      <span>Dịch vụ khám</span>
                      <strong>
                        {item.service?.serviceName || "Chưa xác định"}
                      </strong>
                    </div>
                  </div>

                  <div className="doctor-appointment-card-details">
                    <div>
                      <span>Ngày khám</span>
                      <strong>{formatDate(item.appointmentDate)}</strong>
                    </div>

                    <div>
                      <span>Thời gian</span>
                      <strong>
                        {item.time
                          ? `${item.time.startTime} – ${item.time.endTime}`
                          : "Chưa xác định"}
                      </strong>
                    </div>

                    <div>
                      <span>Ca làm việc</span>
                      <strong>{getShiftLabel(item.shift)}</strong>
                    </div>

                    <div>
                      <span>Hồ sơ bệnh án</span>
                      <strong>
                        {item.medicalRecord
                          ? "Đã có kết quả"
                          : item.status === "CONFIRMED"
                            ? "Chưa cập nhật"
                            : item.status === "NO_SHOW"
                              ? "Không phát sinh"
                              : "Chưa có dữ liệu"}
                      </strong>
                    </div>
                  </div>

                  {item.note?.trim() && (
                    <div className="doctor-appointment-card-note">
                      <span>Ghi chú bệnh nhân</span>
                      <p>{item.note}</p>
                    </div>
                  )}

                  <div className="doctor-appointment-actions">
                    <button
                      type="button"
                      className="doctor-appointment-detail-button"
                      onClick={() => handleOpenDetails(item)}
                    >
                      Xem chi tiết
                    </button>

                    {item.status === "CONFIRMED" && (
                      <>
                        <button
                          type="button"
                          className="doctor-result-button"
                          onClick={() => handleOpenForm(item)}
                        >
                          Cập nhật kết quả
                        </button>

                        <button
                          type="button"
                          className="doctor-noshow-button"
                          onClick={() => handleMarkNoShow(item)}
                          disabled={actionLoadingId === item.appointmentId}
                        >
                          {actionLoadingId === item.appointmentId
                            ? "Đang cập nhật..."
                            : "Bệnh nhân vắng mặt"}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {/* MODAL CHI TIẾT HỒ SƠ */}
      {selectedAppointment && (
        <div
          className="doctor-appointment-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseDetails();
            }
          }}
        >
          <section
            className="doctor-appointment-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="doctor-appointment-detail-title"
          >
            <div className="doctor-appointment-modal-header">
              <div>
                <span>CHI TIẾT HỒ SƠ KHÁM</span>

                <h3 id="doctor-appointment-detail-title">
                  {selectedAppointment.patient?.fullName ||
                    "Thông tin bệnh nhân"}
                </h3>
              </div>

              <button
                type="button"
                className="doctor-appointment-modal-close"
                onClick={handleCloseDetails}
                aria-label="Đóng cửa sổ chi tiết"
              >
                ×
              </button>
            </div>

            <div className="doctor-appointment-modal-content">
              {/* TRẠNG THÁI */}
              <div className="doctor-appointment-modal-status-row">
                <span>Trạng thái lịch khám</span>

                <span
                  className={`doctor-appointment-status ${selectedAppointment.status?.toLowerCase()}`}
                >
                  {getStatusLabel(selectedAppointment.status)}
                </span>
              </div>

              {/* THÔNG TIN BỆNH NHÂN */}
              <section className="doctor-appointment-modal-section">
                <h4>Thông tin bệnh nhân</h4>

                <div className="doctor-appointment-modal-info-grid">
                  <div>
                    <span>Họ và tên</span>
                    <strong>
                      {selectedAppointment.patient?.fullName ||
                        "Chưa có thông tin"}
                    </strong>
                  </div>

                  <div>
                    <span>Số điện thoại</span>
                    <strong>
                      {selectedAppointment.patient?.phone ||
                        "Chưa có thông tin"}
                    </strong>
                  </div>

                  <div>
                    <span>Ngày sinh</span>
                    <strong>
                      {selectedAppointment.patient?.dateOfBirth
                        ? formatDate(
                            selectedAppointment.patient.dateOfBirth
                          )
                        : "Chưa cập nhật"}
                    </strong>
                  </div>

                  <div>
                    <span>Giới tính</span>
                    <strong>
                      {getGenderLabel(selectedAppointment.patient?.gender)}
                    </strong>
                  </div>
                </div>
              </section>

              {/* THÔNG TIN LỊCH KHÁM */}
              <section className="doctor-appointment-modal-section">
                <h4>Thông tin lịch khám</h4>

                <div className="doctor-appointment-modal-info-grid">
                  <div>
                    <span>Dịch vụ</span>
                    <strong>
                      {selectedAppointment.service?.serviceName ||
                        "Chưa xác định"}
                    </strong>
                  </div>

                  <div>
                    <span>Thời lượng dịch vụ</span>
                    <strong>
                      {selectedAppointment.service?.duration
                        ? `${selectedAppointment.service.duration} phút`
                        : "Chưa xác định"}
                    </strong>
                  </div>

                  <div>
                    <span>Ngày khám</span>
                    <strong>
                      {formatDate(selectedAppointment.appointmentDate)}
                    </strong>
                  </div>

                  <div>
                    <span>Thời gian</span>
                    <strong>
                      {selectedAppointment.time
                        ? `${selectedAppointment.time.startTime} – ${selectedAppointment.time.endTime}`
                        : "Chưa xác định"}
                    </strong>
                  </div>

                  <div>
                    <span>Ca làm việc</span>
                    <strong>
                      {getShiftLabel(selectedAppointment.shift)}
                    </strong>
                  </div>
                </div>
              </section>

              {/* GHI CHÚ BAN ĐẦU */}
              <section className="doctor-appointment-modal-section">
                <h4>Ghi chú ban đầu của bệnh nhân</h4>

                <div className="doctor-appointment-modal-text">
                  {selectedAppointment.note?.trim()
                    ? selectedAppointment.note
                    : "Bệnh nhân không để lại ghi chú."}
                </div>
              </section>

              {/* KẾT QUẢ KHÁM */}
              <section className="doctor-appointment-modal-section">
                <h4>Kết quả khám và điều trị</h4>

                {selectedAppointment.medicalRecord ? (
                  <>
                    <div className="doctor-appointment-record-meta">
                      Hồ sơ được tạo:{" "}
                      {formatDateTime(
                        selectedAppointment.medicalRecord.createdAt
                      )}
                    </div>

                    <div className="doctor-appointment-medical-field">
                      <span>CHẨN ĐOÁN</span>
                      <p>
                        {selectedAppointment.medicalRecord.diagnosis ||
                          "Chưa có thông tin"}
                      </p>
                    </div>

                    <div className="doctor-appointment-medical-field">
                      <span>PHƯƠNG PHÁP ĐIỀU TRỊ</span>
                      <p>
                        {selectedAppointment.medicalRecord.treatment ||
                          "Chưa có thông tin"}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="doctor-appointment-no-record">
                    {selectedAppointment.status === "CONFIRMED"
                      ? "Chưa có kết quả khám. Bác sĩ có thể cập nhật sau khi hoàn thành buổi khám."
                      : selectedAppointment.status === "NO_SHOW"
                        ? "Không có hồ sơ điều trị do bệnh nhân vắng mặt."
                        : "Chưa tìm thấy hồ sơ bệnh án liên quan đến lịch khám này."}
                  </div>
                )}
              </section>
            </div>

            <div className="doctor-appointment-modal-footer">
              {selectedAppointment.status === "CONFIRMED" && (
                <button
                  type="button"
                  className="doctor-result-button"
                  onClick={() => {
                    const appointment = selectedAppointment;
                    handleCloseDetails();
                    handleOpenForm(appointment);
                  }}
                >
                  Cập nhật kết quả khám
                </button>
              )}

              <button
                type="button"
                className="doctor-appointment-modal-close-button"
                onClick={handleCloseDetails}
              >
                Đóng
              </button>
            </div>
          </section>
        </div>
      )}

      {/* MODAL CẬP NHẬT KẾT QUẢ KHÁM */}
      {editingAppointment && (
        <div
          className="doctor-result-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !saving
            ) {
              handleCloseForm();
            }
          }}
        >
          <section
            className="doctor-result-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="doctor-result-title"
          >
            <div className="doctor-result-modal-header">
              <div>
                <span>KẾT QUẢ KHÁM</span>

                <h3 id="doctor-result-title">
                  Cập nhật kết quả khám
                </h3>

                <p>
                  Bệnh nhân:{" "}
                  {editingAppointment.patient?.fullName ||
                    "Chưa xác định"}
                </p>
              </div>

              <button
                type="button"
                className="doctor-result-close"
                onClick={handleCloseForm}
                disabled={saving}
                aria-label="Đóng biểu mẫu"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSubmitResult}>
              <div className="doctor-result-field">
                <label htmlFor="diagnosis">
                  Chẩn đoán <span>*</span>
                </label>

                <textarea
                  id="diagnosis"
                  name="diagnosis"
                  rows="4"
                  value={form.diagnosis}
                  onChange={handleChange}
                  placeholder="Nhập kết quả chẩn đoán..."
                  required
                />
              </div>

              <div className="doctor-result-field">
                <label htmlFor="treatment">
                  Phương pháp điều trị <span>*</span>
                </label>

                <textarea
                  id="treatment"
                  name="treatment"
                  rows="4"
                  value={form.treatment}
                  onChange={handleChange}
                  placeholder="Nhập phương pháp điều trị..."
                  required
                />
              </div>

              {error && (
                <div className="doctor-appointment-alert error">
                  {error}
                </div>
              )}

              <div className="doctor-result-actions">
                <button
                  type="button"
                  className="doctor-result-cancel"
                  onClick={handleCloseForm}
                  disabled={saving}
                >
                  Đóng
                </button>

                <button
                  type="submit"
                  className="doctor-result-save"
                  disabled={saving}
                >
                  {saving ? "Đang lưu..." : "Lưu kết quả khám"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default DoctorAppointments;
