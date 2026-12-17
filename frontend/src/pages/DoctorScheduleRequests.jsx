
import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./DoctorScheduleRequests.css";

const SHIFT_OPTIONS = [
  { value: "MORNING", label: "Ca sáng" },
  { value: "AFTERNOON", label: "Ca chiều" },
  { value: "EVENING", label: "Ca tối" },
];

const INITIAL_START_TIME = "08:00";
const INITIAL_END_TIME = "10:00";

// Lấy ngày hiện tại theo múi giờ Việt Nam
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

// Chuyển ngày từ MongoDB thành YYYY-MM-DD theo giờ Việt Nam
function getScheduleDateKey(date) {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(parsedDate);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  return `${year}-${month}-${day}`;
}

// Hiển thị ngày theo định dạng Việt Nam
function formatScheduleDate(date) {
  if (!date) return "Chưa xác định";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Chưa xác định";
  }

  return parsedDate.toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

// Hiển thị ca làm việc
function getShiftLabel(shift) {
  const found = SHIFT_OPTIONS.find(
    (item) => item.value === String(shift || "").toUpperCase()
  );

  return found?.label || shift || "Ca làm việc";
}

// Tạo danh sách mốc giờ theo chu kỳ 30 phút
function buildTimeOptions() {
  return Array.from({ length: 48 }, (_, index) => {
    const totalMinutes = index * 30;
    const hour = Math.floor(totalMinutes / 60);
    const minute = totalMinutes % 60;

    return (
      `${String(hour).padStart(2, "0")}:` +
      `${String(minute).padStart(2, "0")}`
    );
  });
}

const TIME_OPTIONS = buildTimeOptions();

// Đổi HH:mm thành tổng số phút
function timeToMinutes(time) {
  if (!time || !/^\d{2}:\d{2}$/.test(time)) return null;

  const [hour, minute] = time.split(":").map(Number);

  return hour * 60 + minute;
}

// Tạo các khung giờ liên tiếp dài 30 phút để xem trước
function buildProposedIntervals(startTime, endTime) {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);

  if (
    start === null ||
    end === null ||
    end <= start ||
    (end - start) % 30 !== 0
  ) {
    return [];
  }

  const intervals = [];

  for (let current = start; current < end; current += 30) {
    const next = current + 30;

    const formatTime = (minutes) => {
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;

      return (
        `${String(hour).padStart(2, "0")}:` +
        `${String(minute).padStart(2, "0")}`
      );
    };

    intervals.push({
      startTime: formatTime(current),
      endTime: formatTime(next),
    });
  }

  return intervals;
}

function DoctorScheduleRequests() {
  const todayKey = getVietnamTodayKey();

  const [schedules, setSchedules] = useState([]);
  const [doctor, setDoctor] = useState(null);

  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState("");
  const [refreshCount, setRefreshCount] = useState(0);

  const [requestType, setRequestType] = useState("LEAVE");
  const [selectedScheduleId, setSelectedScheduleId] = useState("");

  const [newShift, setNewShift] = useState("AFTERNOON");
  const [startTime, setStartTime] = useState(INITIAL_START_TIME);
  const [endTime, setEndTime] = useState(INITIAL_END_TIME);
  const [reason, setReason] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Tải danh sách lịch làm việc đã được phân công
  useEffect(() => {
    let isMounted = true;

    const fetchSchedules = async () => {
      try {
        setScheduleLoading(true);
        setScheduleError("");

        const response = await api.get(
          "/doctor-schedules/my-schedules"
        );

        if (!response.data.success) {
          throw new Error(
            response.data.message ||
              "Không thể tải lịch làm việc của bác sĩ."
          );
        }

        if (isMounted) {
          setSchedules(response.data.schedules || []);
          setDoctor(response.data.doctor || null);
        }
      } catch (err) {
        if (isMounted) {
          setScheduleError(
            err.response?.data?.message ||
              err.message ||
              "Không thể tải lịch làm việc."
          );
        }
      } finally {
        if (isMounted) {
          setScheduleLoading(false);
        }
      }
    };

    fetchSchedules();

    return () => {
      isMounted = false;
    };
  }, [refreshCount]);

  // Lọc lịch còn hoạt động và chưa qua ngày làm việc
  const upcomingSchedules = useMemo(() => {
    return schedules
      .filter((schedule) => {
        const dateKey = getScheduleDateKey(schedule.workDate);

        return (
          schedule.status === true &&
          dateKey &&
          dateKey >= todayKey
        );
      })
      .sort((a, b) => {
        const dateA = getScheduleDateKey(a.workDate);
        const dateB = getScheduleDateKey(b.workDate);

        if (dateA !== dateB) {
          return dateA.localeCompare(dateB);
        }

        return String(a.startTime || "").localeCompare(
          String(b.startTime || "")
        );
      });
  }, [schedules, todayKey]);

  // Đếm số lịch hoạt động trong từng ngày
  const schedulesPerDay = useMemo(() => {
    return upcomingSchedules.reduce((result, schedule) => {
      const dateKey = getScheduleDateKey(schedule.workDate);

      result[dateKey] = (result[dateKey] || 0) + 1;

      return result;
    }, {});
  }, [upcomingSchedules]);

  // Với đổi ca, chỉ cho chọn ngày có đúng một lịch hoạt động
  const selectableSchedules = useMemo(() => {
    if (requestType === "LEAVE") {
      return upcomingSchedules;
    }

    return upcomingSchedules.filter((schedule) => {
      const dateKey = getScheduleDateKey(schedule.workDate);

      return schedulesPerDay[dateKey] === 1;
    });
  }, [requestType, upcomingSchedules, schedulesPerDay]);

  // Lịch đang được chọn
  const selectedSchedule = useMemo(() => {
    return selectableSchedules.find(
      (schedule) =>
        String(schedule.scheduleId) === String(selectedScheduleId)
    ) || null;
  }, [selectableSchedules, selectedScheduleId]);

  // Tự động chọn lịch hợp lệ đầu tiên khi đổi loại yêu cầu
  useEffect(() => {
    if (selectableSchedules.length === 0) {
      setSelectedScheduleId("");
      return;
    }

    const currentSelectionExists = selectableSchedules.some(
      (schedule) =>
        String(schedule.scheduleId) === String(selectedScheduleId)
    );

    if (!currentSelectionExists) {
      setSelectedScheduleId(
        String(selectableSchedules[0].scheduleId)
      );
    }
  }, [selectableSchedules, selectedScheduleId]);

  // Khi đổi lịch, gợi ý một ca khác với ca hiện tại
  useEffect(() => {
    if (!selectedSchedule) return;

    const alternativeShift = SHIFT_OPTIONS.find(
      (item) => item.value !== selectedSchedule.shift
    );

    setNewShift(alternativeShift?.value || "MORNING");
  }, [selectedSchedule?.scheduleId, selectedSchedule?.shift]);

  // Các giờ kết thúc phải lớn hơn giờ bắt đầu
  const endTimeOptions = useMemo(() => {
    return TIME_OPTIONS.filter((time) => time > startTime);
  }, [startTime]);

  // Xem trước các khung giờ 30 phút được đề xuất
  const proposedIntervals = useMemo(() => {
    if (requestType !== "SHIFT_CHANGE") return [];

    return buildProposedIntervals(startTime, endTime);
  }, [requestType, startTime, endTime]);

  // Các ngày có nhiều ca hoạt động không hỗ trợ đổi ca theo quy trình hiện tại
  const hasMultipleSchedulesOnSomeDay = useMemo(() => {
    return Object.values(schedulesPerDay).some((count) => count > 1);
  }, [schedulesPerDay]);

  // Thay đổi loại yêu cầu
  const handleRequestTypeChange = (event) => {
    setRequestType(event.target.value);
    setError("");
    setSuccess("");
  };

  // Thay đổi lịch được chọn
  const handleScheduleChange = (event) => {
    setSelectedScheduleId(event.target.value);
    setError("");
    setSuccess("");
  };

  // Thay đổi giờ bắt đầu
  const handleStartTimeChange = (event) => {
    const value = event.target.value;

    setStartTime(value);

    // Nếu giờ kết thúc không còn hợp lệ, tự chuyển sang mốc tiếp theo
    if (endTime <= value) {
      const nextEndTime = TIME_OPTIONS.find((time) => time > value);

      setEndTime(nextEndTime || "");
    }

    setError("");
    setSuccess("");
  };

  // Thay đổi các trường thông tin
  const handleFieldChange = (setter) => (event) => {
    setter(event.target.value);
    setError("");
    setSuccess("");
  };

  // Gửi yêu cầu
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedSchedule) {
      setError("Vui lòng chọn lịch làm việc cần gửi yêu cầu.");
      return;
    }

    if (!reason.trim()) {
      setError("Vui lòng nhập lý do gửi yêu cầu.");
      return;
    }

    const workDate = getScheduleDateKey(selectedSchedule.workDate);

    if (!workDate) {
      setError("Ngày làm việc được chọn không hợp lệ.");
      return;
    }

    const requestData = {
      requestType,
      workDate,
      reason: reason.trim(),
      shift:
        requestType === "LEAVE"
          ? selectedSchedule.shift
          : newShift,
    };

    if (requestType === "SHIFT_CHANGE") {
      if (!newShift) {
        setError("Vui lòng chọn ca làm việc mới.");
        return;
      }

      if (newShift === selectedSchedule.shift) {
        setError("Ca mới phải khác ca đang được phân công.");
        return;
      }

      const start = timeToMinutes(startTime);
      const end = timeToMinutes(endTime);

      if (
        start === null ||
        end === null ||
        end <= start ||
        end - start < 30 ||
        (end - start) % 30 !== 0
      ) {
        setError(
          "Khoảng thời gian mới phải hợp lệ và chia hết cho khung 30 phút."
        );
        return;
      }

      requestData.startTime = startTime;
      requestData.endTime = endTime;
    }

    setSubmitting(true);

    try {
      const response = await api.post(
        "/doctor-schedules/requests",
        requestData
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể gửi yêu cầu."
        );
      }

      setSuccess(
        response.data.message ||
          "Đã gửi yêu cầu, vui lòng chờ Admin xử lý."
      );

      setReason("");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể gửi yêu cầu. Vui lòng thử lại."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const getScheduleOptionLabel = (schedule) => {
    const date = formatScheduleDate(schedule.workDate);
    const shift = getShiftLabel(schedule.shift);

    return `${date} · ${shift} · ${schedule.startTime} – ${schedule.endTime}`;
  };

  const noSchedules = upcomingSchedules.length === 0;
  const noSelectableSchedule = selectableSchedules.length === 0;

  return (
    <main className="doctor-request-page">
      {/* TIÊU ĐỀ */}
      <header className="doctor-request-page-header">
        <div>
          <span className="doctor-request-eyebrow">
            ĐIỀU CHỈNH LỊCH LÀM VIỆC
          </span>

          <h2>Yêu cầu đổi ca / xin nghỉ</h2>

          <p>
            Chọn lịch được phân công, gửi yêu cầu và theo dõi quá trình
            Admin xử lý.
          </p>
        </div>

        <button
          type="button"
          className="doctor-request-refresh"
          onClick={() => setRefreshCount((value) => value + 1)}
          disabled={scheduleLoading}
        >
          <span aria-hidden="true">↻</span>
          Làm mới lịch
        </button>
      </header>

      {/* THÔNG TIN BÁC SĨ */}
      {/* {doctor && (
        <section className="doctor-request-doctor">
          <div className="doctor-request-doctor-avatar">
            {doctor.fullName?.trim()?.charAt(0).toUpperCase() || "B"}
          </div>

          <div>
            <strong>{doctor.fullName || "Bác sĩ"}</strong>
            <span>{doctor.specialization || "Bác sĩ nha khoa"}</span>
          </div>

          <span className="doctor-request-doctor-label">
            Tài khoản bác sĩ
          </span>
        </section>
      )} */}

      {/* QUY TRÌNH XỬ LÝ */}
      <section className="doctor-request-process">
        <div className="doctor-request-process-heading">
          <span className="doctor-request-process-icon">ⓘ</span>

          <div>
            <strong>Quy trình xử lý yêu cầu</strong>
            <p>
              Lịch làm việc chỉ được thay đổi sau khi Admin phê duyệt.
            </p>
          </div>
        </div>

        <div className="doctor-request-process-steps">
          <div>
            <span>1</span>
            <p>Bác sĩ gửi yêu cầu</p>
          </div>

          <i aria-hidden="true">→</i>

          <div>
            <span>2</span>
            <p>Admin kiểm tra</p>
          </div>

          <i aria-hidden="true">→</i>

          <div>
            <span>3</span>
            <p>Thông báo kết quả</p>
          </div>
        </div>
      </section>

      {/* BIỂU MẪU */}
      <section className="doctor-request-section">
        <div className="doctor-request-heading">
          <div>
            <span>GỬI YÊU CẦU MỚI</span>
            <h3>Thông tin yêu cầu</h3>
            <p>
              Chọn lịch làm việc hiện có trước khi gửi yêu cầu điều chỉnh.
            </p>
          </div>
        </div>

        {scheduleLoading ? (
          <div className="doctor-request-loading">
            <span>◷</span>
            <p>Đang tải lịch làm việc của bạn...</p>
          </div>
        ) : scheduleError ? (
          <div className="doctor-request-alert error" role="alert">
            <span>{scheduleError}</span>

            <button
              type="button"
              onClick={() => setRefreshCount((value) => value + 1)}
            >
              Thử tải lại
            </button>
          </div>
        ) : noSchedules ? (
          <div className="doctor-request-empty">
            <span>📅</span>
            <h4>Chưa có lịch làm việc phù hợp</h4>
            <p>
              Hiện tại bạn không có lịch làm việc đang hoạt động trong
              hôm nay hoặc các ngày tiếp theo.
            </p>
            <button
              type="button"
              onClick={() => setRefreshCount((value) => value + 1)}
            >
              Làm mới lịch
            </button>
          </div>
        ) : (
          <>
            {error && (
              <div className="doctor-request-alert error" role="alert">
                {error}
              </div>
            )}

            {success && (
              <div className="doctor-request-alert success" role="status">
                <span>✓</span>
                {success}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="doctor-request-form"
            >
              {/* LOẠI YÊU CẦU */}
              <div className="doctor-form-group">
                <label htmlFor="requestType">
                  Loại yêu cầu <span>*</span>
                </label>

                <div className="doctor-request-type-options">
                  <label
                    className={
                      requestType === "LEAVE" ? "selected" : ""
                    }
                  >
                    <input
                      type="radio"
                      name="requestType"
                      value="LEAVE"
                      checked={requestType === "LEAVE"}
                      onChange={handleRequestTypeChange}
                    />

                    <span className="doctor-request-type-icon">🌿</span>

                    <span>
                      <strong>Xin nghỉ</strong>
                      <small>Xin nghỉ một ca đã được phân công</small>
                    </span>
                  </label>

                  <label
                    className={
                      requestType === "SHIFT_CHANGE" ? "selected" : ""
                    }
                  >
                    <input
                      type="radio"
                      name="requestType"
                      value="SHIFT_CHANGE"
                      checked={requestType === "SHIFT_CHANGE"}
                      onChange={handleRequestTypeChange}
                    />

                    <span className="doctor-request-type-icon">↔</span>

                    <span>
                      <strong>Đổi ca</strong>
                      <small>Đề xuất ca và giờ làm việc mới</small>
                    </span>
                  </label>
                </div>
              </div>

              {/* CHỌN LỊCH ĐƯỢC PHÂN CÔNG */}
              <div className="doctor-form-group">
                <label htmlFor="selectedSchedule">
                  {requestType === "LEAVE"
                    ? "Ca làm việc muốn xin nghỉ"
                    : "Lịch làm việc muốn đổi"}
                  <span> *</span>
                </label>

                {noSelectableSchedule ? (
                  <div className="doctor-request-inline-warning">
                    {requestType === "SHIFT_CHANGE" &&
                    hasMultipleSchedulesOnSomeDay
                      ? "Có ngày bạn được phân công nhiều ca. Theo quy trình hiện tại, yêu cầu đổi ca chỉ hỗ trợ ngày có đúng một lịch đang hoạt động."
                      : "Không có lịch làm việc phù hợp để gửi yêu cầu."}
                  </div>
                ) : (
                  <>
                    <select
                      id="selectedSchedule"
                      value={selectedScheduleId}
                      onChange={handleScheduleChange}
                      required
                    >
                      <option value="" disabled>
                        Chọn lịch làm việc
                      </option>

                      {selectableSchedules.map((schedule) => (
                        <option
                          key={schedule.scheduleId}
                          value={String(schedule.scheduleId)}
                        >
                          {getScheduleOptionLabel(schedule)}
                        </option>
                      ))}
                    </select>

                    <small>
                      Chỉ hiển thị các lịch đang hoạt động từ hôm nay trở đi.
                    </small>
                  </>
                )}
              </div>

              {/* THÔNG TIN LỊCH HIỆN TẠI */}
              {selectedSchedule && (
                <div className="doctor-request-current-schedule">
                  <div className="doctor-request-current-heading">
                    <span>THÔNG TIN LỊCH ĐƯỢC PHÂN CÔNG</span>
                    <span className="doctor-request-current-status">
                      Đang hoạt động
                    </span>
                  </div>

                  <div className="doctor-request-current-grid">
                    <div>
                      <span>Ngày làm việc</span>
                      <strong>
                        {formatScheduleDate(selectedSchedule.workDate)}
                      </strong>
                    </div>

                    <div>
                      <span>Ca hiện tại</span>
                      <strong>
                        {getShiftLabel(selectedSchedule.shift)}
                      </strong>
                    </div>

                    <div>
                      <span>Giờ bắt đầu</span>
                      <strong>{selectedSchedule.startTime}</strong>
                    </div>

                    <div>
                      <span>Giờ kết thúc</span>
                      <strong>{selectedSchedule.endTime}</strong>
                    </div>
                  </div>
                </div>
              )}

              {/* KHU VỰC ĐỔI CA */}
              {requestType === "SHIFT_CHANGE" && selectedSchedule && (
                <div className="doctor-request-change-panel">
                  <div className="doctor-request-subheading">
                    <span>↔</span>
                    <div>
                      <h4>Đề xuất lịch làm việc mới</h4>
                      <p>
                        Chọn ca mới và khoảng thời gian mong muốn.
                      </p>
                    </div>
                  </div>

                  <div className="doctor-request-change-grid">
                    <div className="doctor-form-group">
                      <label htmlFor="newShift">
                        Ca làm việc mới <span>*</span>
                      </label>

                      <select
                        id="newShift"
                        value={newShift}
                        onChange={(event) => {
                          setNewShift(event.target.value);
                          setError("");
                          setSuccess("");
                        }}
                        required
                      >
                        {SHIFT_OPTIONS.filter(
                          (item) => item.value !== selectedSchedule.shift
                        ).map((item) => (
                          <option key={item.value} value={item.value}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="doctor-form-group">
                      <label>Khoảng thời gian mới</label>
                      <div className="doctor-request-time-range">
                        <div>
                          <label htmlFor="startTime">Bắt đầu</label>
                          <select
                            id="startTime"
                            value={startTime}
                            onChange={handleStartTimeChange}
                            required
                          >
                            {TIME_OPTIONS.slice(0, -1).map((time) => (
                              <option key={time} value={time}>
                                {time}
                              </option>
                            ))}
                          </select>
                        </div>

                        <span aria-hidden="true">–</span>

                        <div>
                          <label htmlFor="endTime">Kết thúc</label>
                          <select
                            id="endTime"
                            value={endTime}
                            onChange={handleFieldChange(setEndTime)}
                            required
                          >
                            {endTimeOptions.map((time) => (
                              <option key={time} value={time}>
                                {time}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="doctor-request-time-preview">
                    <div className="doctor-request-time-preview-heading">
                      <strong>Khung 30 phút được đề xuất</strong>
                      <span>
                        {proposedIntervals.length} khung giờ
                      </span>
                    </div>

                    {proposedIntervals.length > 0 ? (
                      <div className="doctor-request-interval-list">
                        {proposedIntervals.map((interval, index) => (
                          <span key={`${interval.startTime}-${index}`}>
                            {interval.startTime} – {interval.endTime}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="doctor-request-preview-empty">
                        Hãy chọn thời gian kết thúc lớn hơn thời gian bắt đầu.
                      </p>
                    )}
                  </div>

                  <div className="doctor-request-information-note">
                    <span>ⓘ</span>
                    <p>
                      Đây là khoảng thời gian bác sĩ đề xuất, chưa phải
                      lịch trống đã được xác nhận. Admin sẽ kiểm tra điều
                      kiện trước khi phê duyệt. Thời lượng phải chia hết
                      cho khung 30 phút.
                    </p>
                  </div>
                </div>
              )}

              {/* THÔNG TIN XIN NGHỈ */}
              {requestType === "LEAVE" && selectedSchedule && (
                <div className="doctor-request-leave-note">
                  <span>ⓘ</span>
                  <p>
                    Yêu cầu xin nghỉ sẽ áp dụng cho toàn bộ ca làm việc
                    đã chọn ở trên. Bạn không cần nhập lại giờ làm việc.
                  </p>
                </div>
              )}

              {/* LÝ DO */}
              <div className="doctor-form-group">
                <label htmlFor="reason">
                  Lý do gửi yêu cầu <span>*</span>
                </label>

                <textarea
                  id="reason"
                  name="reason"
                  value={reason}
                  onChange={handleFieldChange(setReason)}
                  rows={4}
                  placeholder={
                    requestType === "LEAVE"
                      ? "Nhập lý do xin nghỉ..."
                      : "Nhập lý do cần thay đổi ca làm việc..."
                  }
                  required
                />
              </div>

              {/* NÚT GỬI */}
              <div className="doctor-request-form-footer">
                <p>
                  Vui lòng kiểm tra thông tin trước khi gửi. Yêu cầu sẽ
                  được chuyển đến Admin để xem xét.
                </p>

                <button
                  type="submit"
                  className="doctor-request-submit"
                  disabled={
                    submitting ||
                    scheduleLoading ||
                    noSelectableSchedule
                  }
                >
                  {submitting
                    ? "Đang gửi yêu cầu..."
                    : requestType === "LEAVE"
                      ? "Gửi yêu cầu xin nghỉ"
                      : "Gửi yêu cầu đổi ca"}
                  {!submitting && <span aria-hidden="true">→</span>}
                </button>
              </div>
            </form>
          </>
        )}
      </section>
    </main>
  );
}

export default DoctorScheduleRequests;
