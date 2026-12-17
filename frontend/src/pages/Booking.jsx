
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";
import "./Booking.css";

// Lấy ngày hiện tại theo múi giờ Việt Nam
function getToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const getValue = (type) =>
    parts.find((item) => item.type === type).value;

  return `${getValue("year")}-${getValue("month")}-${getValue("day")}`;
}

// Chuyển chuỗi YYYY-MM-DD thành Date theo UTC
function parseDate(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

// Chuyển Date thành chuỗi YYYY-MM-DD
function toDateString(date) {
  return date.toISOString().slice(0, 10);
}

// Cộng hoặc trừ ngày
function addDays(dateString, amount) {
  const date = parseDate(dateString);
  date.setUTCDate(date.getUTCDate() + amount);
  return toDateString(date);
}

// Lấy ngày thứ Hai đầu tuần
function getMonday(dateString) {
  const date = parseDate(dateString);
  const day = date.getUTCDay();
  const difference = day === 0 ? -6 : 1 - day;

  date.setUTCDate(date.getUTCDate() + difference);

  return toDateString(date);
}

// Lấy khoảng ngày cần tải theo chế độ tuần hoặc tháng
function getCalendarRange(anchorDate, viewMode) {
  if (viewMode === "week") {
    const startDate = getMonday(anchorDate);

    return {
      startDate,
      endDate: addDays(startDate, 6),
    };
  }

  const anchor = parseDate(anchorDate);
  const year = anchor.getUTCFullYear();
  const month = anchor.getUTCMonth();

  const firstDay = toDateString(
    new Date(Date.UTC(year, month, 1))
  );

  const lastDay = toDateString(
    new Date(Date.UTC(year, month + 1, 0))
  );

  const startDate = getMonday(firstDay);
  const lastDate = parseDate(lastDay);
  const lastWeekday = lastDate.getUTCDay();
  const daysUntilSunday = lastWeekday === 0 ? 0 : 7 - lastWeekday;
  const endDate = addDays(lastDay, daysUntilSunday);

  return {
    startDate,
    endDate,
  };
}

// Tạo danh sách ngày trong khoảng
function getDateList(startDate, endDate) {
  const dates = [];
  let currentDate = startDate;

  while (currentDate <= endDate) {
    dates.push(currentDate);
    currentDate = addDays(currentDate, 1);
  }

  return dates;
}

// Định dạng ngày tháng
function formatDate(dateString) {
  return parseDate(dateString).toLocaleDateString("vi-VN", {
    timeZone: "UTC",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatShortDate(dateString) {
  return parseDate(dateString).toLocaleDateString("vi-VN", {
    timeZone: "UTC",
    day: "2-digit",
    month: "2-digit",
  });
}

function formatMonthYear(dateString) {
  return parseDate(dateString).toLocaleDateString("vi-VN", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
}

// Định dạng giá tiền
function formatPrice(price) {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(price || 0));
}

// Định dạng đồng hồ đếm ngược
function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds
  ).padStart(2, "0")}`;
}

function Booking() {
  const today = getToday();

  const [services, setServices] = useState([]);
  const [doctors, setDoctors] = useState([]);

  const [serviceId, setServiceId] = useState("");
  const [doctorId, setDoctorId] = useState("");

  // Tuần là chế độ hiển thị mặc định
  const [viewMode, setViewMode] = useState("week");
  const [anchorDate, setAnchorDate] = useState(today);
  const [selectedMonthDate, setSelectedMonthDate] = useState(today);

  const [calendarSchedules, setCalendarSchedules] = useState([]);
  const [calendarLoading, setCalendarLoading] = useState(true);
  const [calendarError, setCalendarError] = useState("");

  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState("");

  const [selectedSlot, setSelectedSlot] = useState(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [holdingSlotId, setHoldingSlotId] = useState("");
  const [creating, setCreating] = useState(false);

  const [appointmentResult, setAppointmentResult] = useState(null);

  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Xác định khoảng ngày cần hiển thị
  const calendarRange = getCalendarRange(anchorDate, viewMode);

  const weekDates =
    viewMode === "week"
      ? getDateList(
          calendarRange.startDate,
          calendarRange.endDate
        )
      : [];

  const monthDates =
    viewMode === "month"
      ? getDateList(
          calendarRange.startDate,
          calendarRange.endDate
        )
      : [];

  // Lấy danh sách ngày có lịch
  const schedulesForDate = (date) =>
    calendarSchedules.filter((schedule) => schedule.date === date);

  // Tải dịch vụ và bác sĩ
  useEffect(() => {
    const fetchOptions = async () => {
      try {
        setOptionsError("");

        const [serviceResponse, doctorResponse] = await Promise.all([
          api.get("/services"),
          api.get("/doctors"),
        ]);

        setServices(serviceResponse.data.services || []);
        setDoctors(doctorResponse.data.doctors || []);
      } catch (err) {
        setOptionsError(
          err.response?.data?.message ||
            "Không thể tải danh sách dịch vụ và bác sĩ."
        );
      } finally {
        setOptionsLoading(false);
      }
    };

    fetchOptions();
  }, []);

  // Tự động tải lịch khi đổi tuần, tháng hoặc bác sĩ
  useEffect(() => {
    let isMounted = true;

    const fetchCalendar = async () => {
      try {
        setCalendarLoading(true);
        setCalendarError("");

        const params = {
          startDate: calendarRange.startDate,
          endDate: calendarRange.endDate,
        };

        if (doctorId) {
          params.doctorId = doctorId;
        }

        const response = await api.get("/availability/calendar", {
          params,
        });

        if (!response.data.success) {
          throw new Error(
            response.data.message || "Không thể tải lịch khám."
          );
        }

        if (isMounted) {
          setCalendarSchedules(response.data.schedules || []);
        }
      } catch (err) {
        if (isMounted) {
          setCalendarSchedules([]);
          setCalendarError(
            err.response?.data?.message ||
              err.message ||
              "Không thể tải lịch làm việc của bác sĩ."
          );
        }
      } finally {
        if (isMounted) {
          setCalendarLoading(false);
        }
      }
    };

    fetchCalendar();

    return () => {
      isMounted = false;
    };
  }, [
    calendarRange.startDate,
    calendarRange.endDate,
    doctorId,
  ]);

  // Đếm ngược thời gian giữ chỗ
  useEffect(() => {
    if (!holdExpiresAt || appointmentResult) return;

    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil((holdExpiresAt - Date.now()) / 1000)
      );

      setSecondsLeft(remaining);

      if (remaining === 0) {
        setHoldExpiresAt(null);
        setSelectedSlot(null);
        setMessage("");

        setError(
          "Thời gian giữ chỗ đã hết. Vui lòng chọn khung giờ khác."
        );
      }
    };

    updateCountdown();

    const timer = setInterval(updateCountdown, 1000);

    return () => clearInterval(timer);
  }, [holdExpiresAt, appointmentResult]);

  // Chuyển tuần hoặc tháng trước/sau
  const handlePeriodChange = (direction) => {
    if (selectedSlot) return;

    const date = parseDate(anchorDate);

    if (viewMode === "week") {
      date.setUTCDate(date.getUTCDate() + direction * 7);
    } else {
      date.setUTCDate(1);
      date.setUTCMonth(date.getUTCMonth() + direction);
    }

    const nextDate = toDateString(date);

    setAnchorDate(nextDate);
    setSelectedMonthDate(nextDate);
    setError("");
    setMessage("");
  };

  // Quay về tuần hoặc tháng hiện tại
  const handleToday = () => {
    if (selectedSlot) return;

    setAnchorDate(today);
    setSelectedMonthDate(today);
    setError("");
    setMessage("");
  };

  // Chuyển chế độ tuần/tháng
  const handleViewModeChange = (mode) => {
    if (selectedSlot) return;

    setViewMode(mode);
    setSelectedMonthDate(anchorDate);
    setError("");
  };

  // Đếm số khung giờ còn có thể đặt trong ngày
  const getAvailableCount = (date) => {
    return schedulesForDate(date).reduce(
      (total, schedule) =>
        total +
        schedule.slots.filter((slot) => slot.canBook).length,
      0
    );
  };

  // Giữ chỗ khung giờ trong 5 phút
  const handleHoldSlot = async (slot, schedule) => {
    // Có thể xem lịch trước, nhưng phải chọn dịch vụ trước khi giữ chỗ
    if (!serviceId) {
      setError("Vui lòng chọn dịch vụ khám trước khi chọn khung giờ.");
      setMessage("");
      return;
    }

    if (selectedSlot) {
      setError("Bạn đang giữ một khung giờ. Vui lòng hoàn tất đặt lịch trước.");
      return;
    }

    setError("");
    setMessage("");
    setHoldingSlotId(slot.slotId);

    try {
      const response = await api.post(
        `/time-slots/${slot.slotId}/hold`
      );

      if (!response.data.success || !response.data.lockedUntil) {
        throw new Error(
          response.data.message || "Không thể giữ khung giờ."
        );
      }

      setSelectedSlot({
        ...slot,
        date: schedule.date,
        shift: schedule.shift,
        doctorId: schedule.doctor.doctorId,
        doctorName: schedule.doctor.fullName,
      });

      setHoldExpiresAt(
        new Date(response.data.lockedUntil).getTime()
      );

      setMessage(
        response.data.message || "Giữ chỗ thành công."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể giữ khung giờ."
      );
    } finally {
      setHoldingSlotId("");
    }
  };

  // Tạo lịch hẹn sau khi giữ chỗ thành công
  const handleCreateAppointment = async () => {
    if (!selectedSlot || !serviceId) {
      setError("Vui lòng chọn dịch vụ và giữ một khung giờ trước.");
      return;
    }

    setError("");
    setCreating(true);

    try {
      const response = await api.post("/appointments", {
        serviceId,
        timeSlotId: selectedSlot.slotId,
        note: note.trim(),
      });

      if (!response.data.success || !response.data.appointment) {
        throw new Error(
          response.data.message || "Không thể tạo lịch hẹn."
        );
      }

      setAppointmentResult({
        ...response.data.appointment,
        doctorName: selectedSlot.doctorName,
        appointmentDate:
          response.data.appointment.appointmentDate ||
          selectedSlot.date,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
      });

      setHoldExpiresAt(null);
      setMessage(response.data.message || "Tạo lịch hẹn thành công.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể tạo lịch hẹn."
      );
    } finally {
      setCreating(false);
    }
  };

  // Thông tin dịch vụ đang chọn
  const selectedService = services.find(
    (service) => service.id === serviceId
  );

  // Hiển thị các lịch làm việc của một ngày
  const renderScheduleCards = (schedules) => {
    if (schedules.length === 0) {
      return (
        <div className="booking-no-schedule">
          Không có lịch làm việc trong ngày này.
        </div>
      );
    }

    return (
      <div className="booking-schedule-list">
        {schedules.map((schedule) => (
          <article
            className="booking-doctor-card"
            key={schedule.scheduleId}
          >
            <div className="booking-doctor-info">
              <div>
                <h3>{schedule.doctor?.fullName || "Bác sĩ"}</h3>

                <p>
                  {schedule.doctor?.specialization ||
                    "Chuyên môn đang cập nhật"}
                </p>

                <span>
                  {schedule.doctor?.experienceYears > 0
                    ? `${schedule.doctor.experienceYears} năm kinh nghiệm`
                    : "Kinh nghiệm đang cập nhật"}
                </span>
              </div>

              <div className="booking-shift">
                {schedule.shift === "MORNING"
                  ? "Ca sáng"
                  : schedule.shift === "AFTERNOON"
                    ? "Ca chiều"
                    : schedule.shift}
                <small>
                  {schedule.startTime} - {schedule.endTime}
                </small>
              </div>
            </div>

            <div className="booking-slot-list">
              {schedule.slots.map((slot) => {
                const isSelected =
                  selectedSlot?.slotId === slot.slotId;

                let statusLabel = "";

                if (slot.status === "BOOKED") {
                  statusLabel = "Đã đặt";
                } else if (slot.status === "LOCKED") {
                  statusLabel = "Đang giữ";
                } else if (!slot.canBook) {
                  statusLabel = "Đã qua";
                }

                return (
                  <button
                    key={slot.slotId}
                    type="button"
                    title={
                      slot.canBook
                        ? "Chọn khung giờ này"
                        : slot.unavailableReason ||
                          "Khung giờ hiện không thể đặt"
                    }
                    className={[
                      "booking-slot",
                      slot.canBook ? "available" : "unavailable",
                      isSelected ? "selected" : "",
                    ].join(" ")}
                    disabled={
                      !slot.canBook ||
                      Boolean(selectedSlot) ||
                      Boolean(holdingSlotId)
                    }
                    onClick={() => handleHoldSlot(slot, schedule)}
                  >
                    <span>
                      {slot.startTime} - {slot.endTime}
                    </span>

                    {statusLabel && (
                      <small>{statusLabel}</small>
                    )}

                    {holdingSlotId === slot.slotId && (
                      <small>Đang giữ...</small>
                    )}
                  </button>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    );
  };

  // Màn hình kết quả sau khi tạo lịch hẹn
  if (appointmentResult) {
    return (
      <main className="booking-page">
        <section className="booking-result">
          <div className="booking-result-icon">✓</div>

          <span className="eyebrow">ĐẶT LỊCH THÀNH CÔNG</span>

          <h1>Lịch hẹn đã được tạo!</h1>

          <p>
            Vui lòng tiếp tục thanh toán tiền cọc để xác nhận lịch hẹn.
          </p>

          <div className="booking-result-details">
            <div>
              <span>Mã lịch hẹn</span>
              <strong>{appointmentResult.appointmentId}</strong>
            </div>

            <div>
              <span>Dịch vụ</span>
              <strong>{selectedService?.serviceName}</strong>
            </div>

            <div>
              <span>Bác sĩ</span>
              <strong>{appointmentResult.doctorName}</strong>
            </div>

            <div>
              <span>Ngày khám</span>
              <strong>
                {new Date(
                  appointmentResult.appointmentDate
                ).toLocaleDateString("vi-VN", {
                  timeZone: "Asia/Ho_Chi_Minh",
                })}
              </strong>
            </div>

            <div>
              <span>Khung giờ</span>
              <strong>
                {appointmentResult.startTime} - {appointmentResult.endTime}
              </strong>
            </div>

            <div>
              <span>Tiền cọc cần thanh toán</span>
              <strong className="deposit-price">
                {formatPrice(appointmentResult.depositAmount)}
              </strong>
            </div>
          </div>

          <p className="booking-pending-note">
            Trạng thái: Chờ thanh toán
          </p>

          <Link
            to={`/payment/${appointmentResult.appointmentId}`}
            className="booking-back-button"
          >
            Tiến hành thanh toán
          </Link>

          <div className="booking-result-footer">
            <Link to="/patient" className="booking-footer-link">
              Về khu vực bệnh nhân
            </Link>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="booking-page">
      <div className="booking-container">
        {/* Tiêu đề */}
        <div className="booking-heading">
          <span className="eyebrow">NHAKHOA+</span>
          <h1>Đặt lịch khám nha khoa</h1>
          <p>
            Theo dõi lịch làm việc của bác sĩ và lựa chọn thời gian phù hợp.
          </p>
        </div>

        {/* Chọn dịch vụ và bác sĩ */}
        <section className="booking-panel">
          <div className="booking-panel-heading">
            <div>
              <h2>Thông tin khám</h2>
              <p>
                Bạn có thể xem lịch trước và chọn dịch vụ khi muốn đặt hẹn.
              </p>
            </div>
          </div>

          {optionsLoading ? (
            <p className="booking-feedback">
              Đang tải danh sách dịch vụ và bác sĩ...
            </p>
          ) : (
            <div className="booking-form-grid">
              <div className="booking-field">
                <label htmlFor="serviceId">
                  Dịch vụ khám <span>*</span>
                </label>

                <select
                  id="serviceId"
                  value={serviceId}
                  onChange={(event) => {
                    setServiceId(event.target.value);
                    setError("");
                    setMessage("");
                  }}
                  disabled={Boolean(selectedSlot)}
                >
                  <option value="">Chọn dịch vụ muốn khám</option>

                  {services.map((service) => (
                    <option key={service.id} value={service.id}>
                      {service.serviceName} - {formatPrice(service.price)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="booking-field">
                <label htmlFor="doctorId">Bác sĩ</label>

                <select
                  id="doctorId"
                  value={doctorId}
                  onChange={(event) => {
                    setDoctorId(event.target.value);
                    setError("");
                  }}
                  disabled={Boolean(selectedSlot)}
                >
                  <option value="">Tất cả bác sĩ</option>

                  {doctors.map((doctor) => (
                    <option key={doctor.id} value={doctor.id}>
                      {doctor.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {optionsError && (
            <p className="booking-error" role="alert">
              {optionsError}
            </p>
          )}
        </section>

        {/* Lịch tuần / tháng */}
        <section className="booking-panel booking-calendar-panel">
          <div className="booking-calendar-heading">
            <div>
              <h2>Lịch làm việc của bác sĩ</h2>
              <p>
                Chọn khung giờ còn trống để tiến hành đặt lịch.
              </p>
            </div>

            <div className="booking-view-switch">
              <button
                type="button"
                className={viewMode === "week" ? "active" : ""}
                onClick={() => handleViewModeChange("week")}
                disabled={Boolean(selectedSlot)}
              >
                Tuần
              </button>

              <button
                type="button"
                className={viewMode === "month" ? "active" : ""}
                onClick={() => handleViewModeChange("month")}
                disabled={Boolean(selectedSlot)}
              >
                Tháng
              </button>
            </div>
          </div>

          {/* Điều khiển thời gian */}
          <div className="booking-calendar-toolbar">
            <button
              type="button"
              className="booking-period-arrow"
              onClick={() => handlePeriodChange(-1)}
              disabled={Boolean(selectedSlot)}
              aria-label="Khoảng thời gian trước"
            >
              ‹
            </button>

            <strong>
              {viewMode === "week"
                ? `${formatShortDate(calendarRange.startDate)} - ${formatDate(
                    calendarRange.endDate
                  )}`
                : formatMonthYear(anchorDate)}
            </strong>

            <button
              type="button"
              className="booking-period-arrow"
              onClick={() => handlePeriodChange(1)}
              disabled={Boolean(selectedSlot)}
              aria-label="Khoảng thời gian tiếp theo"
            >
              ›
            </button>

            <button
              type="button"
              className="booking-today-button"
              onClick={handleToday}
              disabled={Boolean(selectedSlot)}
            >
              Hôm nay
            </button>
          </div>

          {/* Chú thích trạng thái */}
          <div className="booking-legend">
            <span>
              <i className="available-dot" />
              Còn trống
            </span>

            <span>
              <i className="booked-dot" />
              Đã đặt
            </span>

            <span>
              <i className="locked-dot" />
              Đang giữ chỗ
            </span>
          </div>

          {calendarLoading && (
            <div className="booking-feedback">
              Đang tải lịch làm việc...
            </div>
          )}

          {calendarError && !calendarLoading && (
            <div className="booking-error" role="alert">
              {calendarError}
            </div>
          )}

          {!calendarLoading && !calendarError && (
            <>
              {/* Chế độ tuần */}
              {viewMode === "week" && (
                <div className="booking-week-view">
                  {weekDates.map((date) => {
                    const daySchedules = schedulesForDate(date);

                    return (
                      <section
                        className="booking-day-section"
                        key={date}
                      >
                        <div className="booking-day-heading">
                          <h3>{formatDate(date)}</h3>
                          <span>
                            {daySchedules.length} lịch làm việc
                          </span>
                        </div>

                        {renderScheduleCards(daySchedules)}
                      </section>
                    );
                  })}
                </div>
              )}

              {/* Chế độ tháng */}
              {viewMode === "month" && (
                <div className="booking-month-view">
                  <div className="booking-month-weekdays">
                    {[
                      "Thứ 2",
                      "Thứ 3",
                      "Thứ 4",
                      "Thứ 5",
                      "Thứ 6",
                      "Thứ 7",
                      "Chủ nhật",
                    ].map((day) => (
                      <div key={day}>{day}</div>
                    ))}
                  </div>

                  <div className="booking-month-grid">
                    {monthDates.map((date) => {
                      const isCurrentMonth =
                        date.slice(0, 7) === anchorDate.slice(0, 7);

                      const availableCount = getAvailableCount(date);
                      const daySchedules = schedulesForDate(date);

                      return (
                        <button
                          type="button"
                          key={date}
                          className={[
                            "booking-month-day",
                            isCurrentMonth ? "" : "outside-month",
                            selectedMonthDate === date ? "selected" : "",
                          ].join(" ")}
                          disabled={
                            !isCurrentMonth || Boolean(selectedSlot)
                          }
                          onClick={() => setSelectedMonthDate(date)}
                        >
                          <strong>
                            {parseDate(date).getUTCDate()}
                          </strong>

                          {daySchedules.length === 0 ? (
                            <small>Không có lịch</small>
                          ) : availableCount > 0 ? (
                            <small className="has-slots">
                              {availableCount} giờ trống
                            </small>
                          ) : (
                            <small className="no-slots">
                              Hết chỗ
                            </small>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Chi tiết ngày được chọn */}
                  <div className="booking-month-details">
                    <div className="booking-day-heading">
                      <h3>{formatDate(selectedMonthDate)}</h3>
                      <span>
                        {getAvailableCount(selectedMonthDate)} khung giờ trống
                      </span>
                    </div>

                    {renderScheduleCards(
                      schedulesForDate(selectedMonthDate)
                    )}
                  </div>
                </div>
              )}

              {calendarSchedules.length === 0 && (
                <div className="booking-no-schedule">
                  Chưa có lịch làm việc trong khoảng thời gian này.
                </div>
              )}
            </>
          )}

          {calendarSchedules.length > 0 && (
            <p className="booking-calendar-note">
              Khung giờ đã đặt, đang được giữ hoặc đã qua vẫn có thể
              xem nhưng không thể lựa chọn.
            </p>
          )}
        </section>

        {/* Xác nhận khung giờ đã giữ */}
        {selectedSlot && (
          <section className="booking-panel">
            <h2>Xác nhận thông tin đặt lịch</h2>

            <div className="selected-slot-info">
              <p>
                <strong>Dịch vụ:</strong>{" "}
                {selectedService?.serviceName}
              </p>

              <p>
                <strong>Bác sĩ:</strong> {selectedSlot.doctorName}
              </p>

              <p>
                <strong>Ngày khám:</strong>{" "}
                {formatDate(selectedSlot.date)}
              </p>

              <p>
                <strong>Khung giờ:</strong>{" "}
                {selectedSlot.startTime} - {selectedSlot.endTime}
              </p>

              <p className="booking-countdown">
                Thời gian giữ chỗ còn lại:{" "}
                <strong>{formatCountdown(secondsLeft)}</strong>
              </p>
            </div>

            <div className="booking-field booking-note-field">
              <label htmlFor="bookingNote">
                Ghi chú triệu chứng (không bắt buộc)
              </label>

              <textarea
                id="bookingNote"
                rows="3"
                placeholder="Nhập ghi chú nếu có..."
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>

            <div className="booking-total">
              <span>Tiền cọc cần thanh toán (20%)</span>
              <strong>
                {formatPrice((selectedService?.price || 0) * 0.2)}
              </strong>
            </div>

            <button
              type="button"
              className="booking-search-button"
              onClick={handleCreateAppointment}
              disabled={creating || secondsLeft <= 0}
            >
              {creating
                ? "Đang tạo lịch hẹn..."
                : "Xác nhận đặt lịch"}
            </button>
          </section>
        )}

        {message && !appointmentResult && (
          <p className="booking-message">{message}</p>
        )}

        {error && (
          <p className="booking-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}

export default Booking;
