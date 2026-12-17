
import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./DoctorSchedules.css";

const WEEKDAYS = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
];

const SLOT_STATUS = {
  AVAILABLE: {
    label: "Còn trống",
    className: "available",
  },
  LOCKED: {
    label: "Đang giữ chỗ",
    className: "locked",
  },
  BOOKED: {
    label: "Đã đặt",
    className: "booked",
  },
  INACTIVE: {
    label: "Ngừng hoạt động",
    className: "inactive",
  },
};

const APPOINTMENT_STATUS = {
  PENDING_PAYMENT: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  COMPLETED: "Đã khám",
  NO_SHOW: "Bệnh nhân vắng mặt",
  REVIEWED: "Đã đánh giá",
};

// Lấy ngày hiện tại theo múi giờ Việt Nam: YYYY-MM-DD
function getVietnamTodayKey() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

// Chuyển Date thành chuỗi YYYY-MM-DD theo UTC để tính lịch ổn định
function toDateKey(date) {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Chuyển chuỗi YYYY-MM-DD thành Date UTC
function parseDateKey(dateKey) {
  return new Date(`${dateKey}T00:00:00.000Z`);
}

// Tăng hoặc giảm ngày
function addDays(dateKey, amount) {
  const date = parseDateKey(dateKey);
  date.setUTCDate(date.getUTCDate() + amount);

  return toDateKey(date);
}

// Tăng hoặc giảm tháng, có xử lý ngày cuối tháng
function addMonths(dateKey, amount) {
  const date = parseDateKey(dateKey);

  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();
  const day = date.getUTCDate();

  const targetMonthDate = new Date(Date.UTC(year, month + amount, 1));
  const targetYear = targetMonthDate.getUTCFullYear();
  const targetMonth = targetMonthDate.getUTCMonth();

  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0)
  ).getUTCDate();

  targetMonthDate.setUTCDate(Math.min(day, lastDay));

  return toDateKey(targetMonthDate);
}

// Lấy ngày thứ Hai đầu tuần
function getMonday(dateKey) {
  const date = parseDateKey(dateKey);
  const day = date.getUTCDay();
  const distanceFromMonday = (day + 6) % 7;

  date.setUTCDate(date.getUTCDate() - distanceFromMonday);

  return toDateKey(date);
}

// Tính khoảng ngày cần tải theo chế độ tuần/tháng
function getCalendarRange(dateKey, viewMode) {
  if (viewMode === "week") {
    const startDate = getMonday(dateKey);

    return {
      startDate,
      endDate: addDays(startDate, 6),
    };
  }

  const date = parseDateKey(dateKey);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();

  const firstDay = toDateKey(new Date(Date.UTC(year, month, 1)));
  const lastDay = toDateKey(new Date(Date.UTC(year, month + 1, 0)));

  const startDate = getMonday(firstDay);
  const endDate = addDays(
    getMonday(lastDay),
    6
  );

  return {
    startDate,
    endDate,
  };
}

// Lấy YYYY-MM-DD từ ngày API trả về
function getScheduleDateKey(date) {
  if (!date) return "";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

// Hiển thị ngày theo tiếng Việt
function formatDate(dateKey, options = {}) {
  if (!dateKey) return "Chưa xác định";

  return parseDateKey(dateKey).toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...options,
  });
}

// Hiển thị nhãn tháng/năm
function formatMonthHeading(dateKey) {
  return parseDateKey(dateKey).toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    month: "long",
    year: "numeric",
  });
}

// Hiển thị ngày trong tuần
function getWeekdayLabel(dateKey) {
  return parseDateKey(dateKey).toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
  });
}

// Chuyển mã ca thành nhãn tiếng Việt
function getShiftLabel(shift) {
  const labels = {
    MORNING: "Ca sáng",
    AFTERNOON: "Ca chiều",
    EVENING: "Ca tối",
  };

  return labels[shift] || shift || "Ca làm việc";
}

// Lấy thông tin trạng thái khung giờ
function getSlotStatus(status) {
  return (
    SLOT_STATUS[status] || {
      label: "Chưa xác định",
      className: "unknown",
    }
  );
}

// Tạo danh sách ngày hiển thị trên lịch
function buildCalendarDays(startDate, endDate) {
  const days = [];
  let currentDate = startDate;

  while (currentDate <= endDate) {
    days.push(currentDate);
    currentDate = addDays(currentDate, 1);
  }

  return days;
}

// Đếm số lượng khung giờ theo trạng thái
function countSlots(slots = []) {
  return slots.reduce(
    (result, slot) => {
      const status = slot.status;

      if (status === "AVAILABLE") result.available += 1;
      if (status === "LOCKED") result.locked += 1;
      if (status === "BOOKED") result.booked += 1;
      if (status === "INACTIVE") result.inactive += 1;

      result.total += 1;

      return result;
    },
    {
      available: 0,
      locked: 0,
      booked: 0,
      inactive: 0,
      total: 0,
    }
  );
}

// Định dạng thời gian giữ chỗ
function formatLockedUntil(date) {
  if (!date) return "Đang được giữ chỗ";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) {
    return "Đang được giữ chỗ";
  }

  return `Giữ chỗ đến ${value.toLocaleTimeString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
  })}`;
}

// Định dạng trạng thái lịch hẹn
function getAppointmentStatusLabel(status) {
  return APPOINTMENT_STATUS[status] || status || "Chưa xác định";
}

function DoctorSchedules() {
  const todayKey = getVietnamTodayKey();

  const [viewMode, setViewMode] = useState("month");
  const [referenceDate, setReferenceDate] = useState(todayKey);
  const [selectedDate, setSelectedDate] = useState(todayKey);

  const [schedules, setSchedules] = useState([]);
  const [doctor, setDoctor] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);

  const [selectedAppointment, setSelectedAppointment] = useState(null);

  // Tính khoảng ngày cần gọi API
  const calendarRange = useMemo(() => {
    return getCalendarRange(referenceDate, viewMode);
  }, [referenceDate, viewMode]);

  // Tải lịch làm việc theo tuần/tháng
  useEffect(() => {
    let isMounted = true;

    const fetchSchedules = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(
          "/doctor-schedules/my-schedules/calendar",
          {
            params: {
              startDate: calendarRange.startDate,
              endDate: calendarRange.endDate,
            },
          }
        );

        if (!response.data.success) {
          throw new Error(
            response.data.message || "Không thể tải lịch làm việc."
          );
        }

        if (isMounted) {
          setSchedules(response.data.schedules || []);
          setDoctor(response.data.doctor || null);
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err.response?.data?.message ||
              err.message ||
              "Không thể tải lịch làm việc."
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchSchedules();

    return () => {
      isMounted = false;
    };
  }, [calendarRange, refreshCount]);

  // Nhóm lịch làm việc theo ngày
  const schedulesByDate = useMemo(() => {
    const result = {};

    schedules.forEach((schedule) => {
      const dateKey = getScheduleDateKey(schedule.workDate);

      if (!dateKey) return;

      if (!result[dateKey]) {
        result[dateKey] = [];
      }

      result[dateKey].push(schedule);
    });

    Object.values(result).forEach((items) => {
      items.sort((a, b) =>
        String(a.startTime || "").localeCompare(
          String(b.startTime || "")
        )
      );
    });

    return result;
  }, [schedules]);

  // Danh sách ngày trong lịch tuần/tháng
  const calendarDays = useMemo(() => {
    return buildCalendarDays(
      calendarRange.startDate,
      calendarRange.endDate
    );
  }, [calendarRange]);

  // Các ca trong ngày đang được chọn
  const selectedDaySchedules = schedulesByDate[selectedDate] || [];

  // Thống kê số lượng khung giờ trong khoảng đang xem
  const statistics = useMemo(() => {
    const allSlots = schedules.flatMap((schedule) => schedule.slots || []);
    const counts = countSlots(allSlots);

    return {
      totalSchedules: schedules.length,
      ...counts,
    };
  }, [schedules]);

  // Lùi hoặc tiến tuần/tháng
  const handleNavigate = (direction) => {
    const nextDate =
      viewMode === "week"
        ? addDays(referenceDate, direction * 7)
        : addMonths(referenceDate, direction);

    setReferenceDate(nextDate);
    setSelectedDate(nextDate);
  };

  // Quay về ngày hiện tại
  const handleToday = () => {
    setReferenceDate(todayKey);
    setSelectedDate(todayKey);
  };

  // Chuyển chế độ xem
  const handleViewChange = (mode) => {
    setViewMode(mode);
    setReferenceDate(selectedDate);
  };

  // Chọn ngày trên lịch
  const handleSelectDate = (dateKey) => {
    setSelectedDate(dateKey);

    // Nếu chọn ngày nằm ngoài tháng hiện tại, chuyển sang tháng đó
    if (viewMode === "month") {
      const selectedMonth = dateKey.slice(0, 7);
      const referenceMonth = referenceDate.slice(0, 7);

      if (selectedMonth !== referenceMonth) {
        setReferenceDate(dateKey);
      }
    }
  };

  // Mở chi tiết lịch hẹn
  const handleOpenAppointment = (slot, schedule) => {
    if (slot.status !== "BOOKED" && !slot.appointment) return;

    setSelectedAppointment({
      slot,
      schedule,
      appointment: slot.appointment || null,
    });
  };

  // Đóng cửa sổ chi tiết
  const handleCloseAppointment = () => {
    setSelectedAppointment(null);
  };

  // Khóa cuộn nền và hỗ trợ phím ESC khi mở cửa sổ chi tiết
  useEffect(() => {
    if (!selectedAppointment) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedAppointment(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedAppointment]);

  const currentMonth = referenceDate.slice(0, 7);

  const calendarHeading =
    viewMode === "month"
      ? formatMonthHeading(referenceDate)
      : `Tuần ${formatDate(calendarRange.startDate)} – ${formatDate(
          calendarRange.endDate
        )}`;

  return (
    <main className="doctor-schedules-page">
      {/* TIÊU ĐỀ */}
      <header className="doctor-schedules-header">
        <div>
          <span className="doctor-schedules-eyebrow">
            QUẢN LÝ THỜI GIAN
          </span>

          <h2>Lịch làm việc</h2>

          <p>
            Theo dõi ca làm việc, khung giờ khám và lịch hẹn được phân công.
          </p>
        </div>

        <button
          type="button"
          className="doctor-schedules-refresh"
          onClick={() => setRefreshCount((value) => value + 1)}
          disabled={loading}
        >
          ↻
          <span>{loading ? "Đang tải..." : "Làm mới"}</span>
        </button>
      </header>

      {/* THÔNG TIN BÁC SĨ */}
      {doctor && (
        <section className="doctor-schedule-doctor-strip">
          <div className="doctor-schedule-doctor-avatar">
            {doctor.fullName?.trim()?.charAt(0).toUpperCase() || "B"}
          </div>

          <div>
            <strong>{doctor.fullName || "Bác sĩ"}</strong>
            <span>{doctor.specialization || "Chưa cập nhật chuyên môn"}</span>
          </div>

          <span className="doctor-schedule-strip-label">
            Lịch cá nhân
          </span>
        </section>
      )}

      {/* THỐNG KÊ */}
      <section className="doctor-schedule-stat-grid">
        <article className="doctor-schedule-stat-card">
          <span className="doctor-schedule-stat-icon">📅</span>
          <div>
            <p>Số ca được phân công</p>
            <strong>{statistics.totalSchedules}</strong>
          </div>
        </article>

        <article className="doctor-schedule-stat-card available">
          <span className="doctor-schedule-stat-icon">○</span>
          <div>
            <p>Khung giờ còn trống</p>
            <strong>{statistics.available}</strong>
          </div>
        </article>

        <article className="doctor-schedule-stat-card locked">
          <span className="doctor-schedule-stat-icon">◷</span>
          <div>
            <p>Đang được giữ chỗ</p>
            <strong>{statistics.locked}</strong>
          </div>
        </article>

        <article className="doctor-schedule-stat-card booked">
          <span className="doctor-schedule-stat-icon">✓</span>
          <div>
            <p>Khung giờ đã đặt</p>
            <strong>{statistics.booked}</strong>
          </div>
        </article>
      </section>

      {/* LỊCH TUẦN / THÁNG */}
      <section className="doctor-calendar-section">
        <div className="doctor-calendar-toolbar">
          <div className="doctor-calendar-period">
            <h3>{calendarHeading}</h3>
            <p>
              {viewMode === "month"
                ? "Chọn ngày để xem các ca và khung giờ trong tháng."
                : "Chọn ngày trong tuần để xem chi tiết ca làm việc."}
            </p>
          </div>

          <div className="doctor-calendar-controls">
            <div className="doctor-calendar-view-switch">
              <button
                type="button"
                className={viewMode === "week" ? "active" : ""}
                onClick={() => handleViewChange("week")}
              >
                Tuần
              </button>

              <button
                type="button"
                className={viewMode === "month" ? "active" : ""}
                onClick={() => handleViewChange("month")}
              >
                Tháng
              </button>
            </div>

            <div className="doctor-calendar-navigation">
              <button
                type="button"
                onClick={() => handleNavigate(-1)}
                aria-label="Khoảng thời gian trước"
              >
                ‹
              </button>

              <button
                type="button"
                className="doctor-calendar-today"
                onClick={handleToday}
              >
                Hôm nay
              </button>

              <button
                type="button"
                onClick={() => handleNavigate(1)}
                aria-label="Khoảng thời gian tiếp theo"
              >
                ›
              </button>
            </div>
          </div>
        </div>

        {/* CHÚ THÍCH */}
        <div className="doctor-calendar-legend">
          {Object.entries(SLOT_STATUS).map(([status, item]) => (
            <span className="doctor-calendar-legend-item" key={status}>
              <i className={`doctor-legend-dot ${item.className}`} />
              {item.label}
            </span>
          ))}
        </div>

        {error && (
          <div className="doctor-schedule-error" role="alert">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setRefreshCount((value) => value + 1)}
            >
              Thử lại
            </button>
          </div>
        )}

        {loading ? (
          <div className="doctor-calendar-feedback">
            <span className="doctor-calendar-loading-icon">◷</span>
            <p>Đang tải lịch làm việc...</p>
          </div>
        ) : !error ? (
          <div className="doctor-calendar-scroll">
            <div
              className={`doctor-calendar-grid ${
                viewMode === "week" ? "week-view" : "month-view"
              }`}
            >
              {WEEKDAYS.map((day) => (
                <div className="doctor-calendar-weekday" key={day}>
                  {day}
                </div>
              ))}

              {calendarDays.map((dateKey) => {
                const daySchedules = schedulesByDate[dateKey] || [];
                const daySlots = daySchedules.flatMap(
                  (schedule) => schedule.slots || []
                );
                const counts = countSlots(daySlots);

                const isSelected = selectedDate === dateKey;
                const isToday = dateKey === todayKey;
                const isCurrentMonth = dateKey.slice(0, 7) === currentMonth;

                return (
                  <button
                    type="button"
                    key={dateKey}
                    className={[
                      "doctor-calendar-day",
                      isSelected ? "selected" : "",
                      isToday ? "today" : "",
                      !isCurrentMonth && viewMode === "month"
                        ? "outside-month"
                        : "",
                      daySchedules.length === 0 ? "no-schedule" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => handleSelectDate(dateKey)}
                    aria-pressed={isSelected}
                  >
                    <div className="doctor-calendar-day-top">
                      <span className="doctor-calendar-day-number">
                        {parseDateKey(dateKey).getUTCDate()}
                      </span>

                      {isToday && (
                        <span className="doctor-calendar-today-label">
                          Hôm nay
                        </span>
                      )}
                    </div>

                    {daySchedules.length > 0 ? (
                      <>
                        <div className="doctor-calendar-shifts">
                          {daySchedules.slice(0, 2).map((schedule) => (
                            <div
                              className="doctor-calendar-shift"
                              key={schedule.scheduleId}
                            >
                              <strong>{getShiftLabel(schedule.shift)}</strong>
                              <span>
                                {schedule.startTime} – {schedule.endTime}
                              </span>
                            </div>
                          ))}

                          {daySchedules.length > 2 && (
                            <span className="doctor-calendar-more">
                              +{daySchedules.length - 2} ca khác
                            </span>
                          )}
                        </div>

                        <div className="doctor-calendar-day-counts">
                          {counts.available > 0 && (
                            <span className="mini-count available">
                              {counts.available} trống
                            </span>
                          )}

                          {counts.booked > 0 && (
                            <span className="mini-count booked">
                              {counts.booked} đặt
                            </span>
                          )}

                          {counts.locked > 0 && (
                            <span className="mini-count locked">
                              {counts.locked} giữ
                            </span>
                          )}

                          {counts.inactive > 0 && (
                            <span className="mini-count inactive">
                              {counts.inactive} ngừng
                            </span>
                          )}
                        </div>

                        <span className="doctor-calendar-total">
                          {counts.total} khung giờ
                        </span>
                      </>
                    ) : (
                      <span className="doctor-calendar-no-shift">
                        Không có ca
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* CHI TIẾT NGÀY ĐƯỢC CHỌN */}
        {!loading && !error && (
          <section className="doctor-calendar-day-detail">
            <div className="doctor-calendar-detail-heading">
              <div>
                <span>CHI TIẾT LỊCH LÀM VIỆC</span>
                <h3>
                  {getWeekdayLabel(selectedDate)}, ngày{" "}
                  {formatDate(selectedDate)}
                </h3>
              </div>

              <span className="doctor-calendar-detail-count">
                {selectedDaySchedules.length} ca làm việc
              </span>
            </div>

            {selectedDaySchedules.length === 0 ? (
              <div className="doctor-calendar-empty-day">
                <span>📅</span>
                <h4>Không có lịch làm việc</h4>
                <p>
                  Bác sĩ không có ca được phân công trong ngày này.
                </p>
              </div>
            ) : (
              <div className="doctor-calendar-schedule-list">
                {selectedDaySchedules.map((schedule) => {
                  const slots = schedule.slots || [];
                  const counts = countSlots(slots);

                  return (
                    <article
                      className="doctor-calendar-schedule-card"
                      key={schedule.scheduleId}
                    >
                      <div className="doctor-calendar-schedule-header">
                        <div>
                          <span className="doctor-calendar-schedule-shift">
                            {getShiftLabel(schedule.shift)}
                          </span>

                          <h4>
                            {schedule.startTime} – {schedule.endTime}
                          </h4>
                        </div>

                        <span
                          className={`doctor-calendar-schedule-status ${
                            schedule.status ? "active" : "inactive"
                          }`}
                        >
                          {schedule.status
                            ? "Đang hoạt động"
                            : "Ngừng hoạt động"}
                        </span>
                      </div>

                      <div className="doctor-calendar-schedule-summary">
                        <span>{counts.total} khung giờ</span>
                        <span>{counts.available} còn trống</span>
                        <span>{counts.locked} đang giữ</span>
                        <span>{counts.booked} đã đặt</span>
                      </div>

                      {slots.length === 0 ? (
                        <p className="doctor-calendar-no-slots">
                          Ca làm việc này chưa có khung giờ.
                        </p>
                      ) : (
                        <div className="doctor-calendar-slot-grid">
                          {slots.map((slot) => {
                            const status = getSlotStatus(slot.status);
                            const isBooked =
                              slot.status === "BOOKED" || !!slot.appointment;

                            return (
                              <button
                                type="button"
                                key={slot.slotId}
                                className={`doctor-calendar-slot ${status.className}`}
                                disabled={!isBooked}
                                onClick={() =>
                                  handleOpenAppointment(slot, schedule)
                                }
                                title={
                                  isBooked
                                    ? "Nhấn để xem chi tiết lịch hẹn"
                                    : slot.status === "LOCKED"
                                      ? formatLockedUntil(slot.lockedUntil)
                                      : status.label
                                }
                              >
                                <strong>
                                  {slot.startTime} – {slot.endTime}
                                </strong>

                                <span>{status.label}</span>

                                {slot.status === "LOCKED" && (
                                  <small>
                                    {formatLockedUntil(slot.lockedUntil)}
                                  </small>
                                )}

                                {isBooked && (
                                  <small className="doctor-slot-view-hint">
                                    Xem lịch hẹn
                                  </small>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </section>

      {/* MODAL CHI TIẾT LỊCH HẸN */}
      {selectedAppointment && (
        <div
          className="doctor-schedule-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCloseAppointment();
            }
          }}
        >
          <section
            className="doctor-schedule-appointment-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="doctor-schedule-modal-title"
          >
            <div className="doctor-schedule-modal-header">
              <div>
                <span>THÔNG TIN KHÁM</span>
                <h3 id="doctor-schedule-modal-title">
                  Chi tiết lịch hẹn
                </h3>
              </div>

              <button
                type="button"
                className="doctor-schedule-modal-close"
                onClick={handleCloseAppointment}
                aria-label="Đóng cửa sổ"
              >
                ×
              </button>
            </div>

            <div className="doctor-schedule-modal-content">
              <div className="doctor-schedule-modal-time">
                <div>
                  <span>Ngày khám</span>
                  <strong>
                    {formatDate(
                      getScheduleDateKey(
                        selectedAppointment.schedule.workDate
                      )
                    )}
                  </strong>
                </div>

                <div>
                  <span>Thời gian</span>
                  <strong>
                    {selectedAppointment.slot.startTime} –{" "}
                    {selectedAppointment.slot.endTime}
                  </strong>
                </div>
              </div>

              {selectedAppointment.appointment ? (
                <>
                  <div className="doctor-schedule-modal-section">
                    <h4>Thông tin bệnh nhân</h4>

                    <div className="doctor-schedule-modal-info">
                      <div>
                        <span>Họ và tên</span>
                        <strong>
                          {selectedAppointment.appointment.patient
                            ?.fullName || "Chưa có thông tin"}
                        </strong>
                      </div>

                      <div>
                        <span>Số điện thoại</span>
                        <strong>
                          {selectedAppointment.appointment.patient?.phone ||
                            "Chưa có thông tin"}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="doctor-schedule-modal-section">
                    <h4>Thông tin dịch vụ</h4>

                    <div className="doctor-schedule-modal-info">
                      <div>
                        <span>Dịch vụ</span>
                        <strong>
                          {selectedAppointment.appointment.service
                            ?.serviceName || "Chưa có thông tin"}
                        </strong>
                      </div>

                      <div>
                        <span>Thời lượng</span>
                        <strong>
                          {selectedAppointment.appointment.service?.duration
                            ? `${selectedAppointment.appointment.service.duration} phút`
                            : "Chưa có thông tin"}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="doctor-schedule-modal-section">
                    <h4>Trạng thái lịch hẹn</h4>

                    <span className="doctor-schedule-appointment-status">
                      {getAppointmentStatusLabel(
                        selectedAppointment.appointment.status
                      )}
                    </span>
                  </div>

                  <div className="doctor-schedule-modal-note">
                    <span>GHI CHÚ CỦA BỆNH NHÂN</span>
                    <p>
                      {selectedAppointment.appointment.note?.trim()
                        ? selectedAppointment.appointment.note
                        : "Bệnh nhân không để lại ghi chú."}
                    </p>
                  </div>
                </>
              ) : (
                <div className="doctor-schedule-missing-appointment">
                  Khung giờ này đang ở trạng thái đã đặt nhưng chưa có thông
                  tin chi tiết lịch hẹn.
                </div>
              )}
            </div>

            <div className="doctor-schedule-modal-footer">
              <button type="button" onClick={handleCloseAppointment}>
                Đóng
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

export default DoctorSchedules;
