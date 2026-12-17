import { useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./AdminDoctorSchedules.css";

const WEEKDAYS = [
  "Thứ 2",
  "Thứ 3",
  "Thứ 4",
  "Thứ 5",
  "Thứ 6",
  "Thứ 7",
  "Chủ nhật",
];

const INITIAL_FORM = {
  doctorId: "",
  workDate: "",
  shift: "MORNING",
  startTime: "08:00",
  endTime: "12:00",
};

// Lấy ngày hiện tại theo múi giờ Việt Nam.
const getTodayKey = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const value = (type) =>
    parts.find((item) => item.type === type).value;

  return `${value("year")}-${value("month")}-${value("day")}`;
};

// Lấy tháng hiện tại.
const getCurrentMonth = () => getTodayKey().slice(0, 7);

// Chuẩn hóa ngày thành định dạng YYYY-MM-DD.
const toDateKey = (value) => {
  if (!value) return "";

  if (typeof value === "string") {
    return value.slice(0, 10);
  }

  return new Date(value).toISOString().slice(0, 10);
};

// Định dạng ngày hiển thị theo tiếng Việt.
const formatDate = (value, options = {}) => {
  if (!value) return "Chưa xác định";

  const key = toDateKey(value);
  const [year, month, day] = key.split("-").map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(
    "vi-VN",
    {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      ...options,
    }
  );
};

// Định dạng tháng và năm.
const formatMonth = (monthKey) => {
  const [year, month] = monthKey.split("-").map(Number);

  return new Date(year, month - 1, 1).toLocaleDateString(
    "vi-VN",
    {
      month: "long",
      year: "numeric",
    }
  );
};

// Chuyển mã ca làm việc thành tên tiếng Việt.
const getShiftName = (shift) => {
  const names = {
    MORNING: "Ca sáng",
    AFTERNOON: "Ca chiều",
    EVENING: "Ca tối",
  };

  return names[shift] || shift || "Chưa xác định";
};

// Chuyển trạng thái khung giờ thành tên tiếng Việt.
const getSlotStatus = (status) => {
  const names = {
    AVAILABLE: "Còn trống",
    LOCKED: "Đang giữ chỗ",
    BOOKED: "Đã đặt",
    INACTIVE: "Ngừng hoạt động",
  };

  return names[status] || "Không xác định";
};

// Tạo danh sách ngày để hiển thị trên lịch tháng.
// Tuần bắt đầu từ thứ Hai.
const buildCalendarDays = (monthKey) => {
  const [year, month] = monthKey.split("-").map(Number);

  const firstWeekday = new Date(
    year,
    month - 1,
    1
  ).getDay();

  const leadingDays = (firstWeekday + 6) % 7;
  const daysInMonth = new Date(
    year,
    month,
    0
  ).getDate();

  const totalCells =
    Math.ceil((leadingDays + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const date = new Date(
      year,
      month - 1,
      index - leadingDays + 1
    );

    const key =
      `${date.getFullYear()}-` +
      `${String(date.getMonth() + 1).padStart(2, "0")}-` +
      `${String(date.getDate()).padStart(2, "0")}`;

    return {
      key,
      day: date.getDate(),
      inMonth: date.getMonth() === month - 1,
    };
  });
};

function AdminDoctorSchedules() {
  // Quản lý tháng và các bộ lọc.
  const [month, setMonth] = useState(getCurrentMonth);
  const [doctorFilter, setDoctorFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Dữ liệu bác sĩ và lịch làm việc.
  const [doctors, setDoctors] = useState([]);
  const [schedules, setSchedules] = useState([]);

  // Trạng thái tải dữ liệu và thông báo.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Quản lý biểu mẫu thêm và sửa lịch.
  const [showForm, setShowForm] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);

  // Quản lý thao tác xóa và lịch đang xem chi tiết.
  const [processingId, setProcessingId] = useState("");
  const [selectedSchedule, setSelectedSchedule] = useState(null);

  // Lấy danh sách bác sĩ và lịch làm việc từ Backend.
  const fetchSchedules = async (showLoader = true) => {
    try {
      if (showLoader) {
        setLoading(true);
      }

      setError("");

      const params = { month };

      if (doctorFilter !== "ALL") {
        params.doctorId = doctorFilter;
      }

      const response = await api.get(
        "/admin/doctor-schedules",
        { params }
      );

      if (response.data.success) {
        setDoctors(response.data.doctors || []);
        setSchedules(response.data.schedules || []);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể tải lịch làm việc bác sĩ."
      );
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  };

  // Tự tải lại dữ liệu khi tháng hoặc bác sĩ được thay đổi.
  useEffect(() => {
    fetchSchedules();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, doctorFilter]);

  // Lọc lịch theo trạng thái hoạt động.
  const visibleSchedules = useMemo(() => {
    return schedules.filter((item) => {
      if (statusFilter === "ACTIVE") {
        return item.status === true;
      }

      if (statusFilter === "INACTIVE") {
        return item.status === false;
      }

      return true;
    });
  }, [schedules, statusFilter]);

  // Tạo dữ liệu các ngày hiển thị trên lịch.
  const calendarDays = useMemo(
    () => buildCalendarDays(month),
    [month]
  );

  // Gom các lịch làm việc theo từng ngày.
  const schedulesByDate = useMemo(() => {
    const grouped = {};

    visibleSchedules.forEach((item) => {
      const key = toDateKey(item.workDate);

      if (!grouped[key]) {
        grouped[key] = [];
      }

      grouped[key].push(item);
    });

    // Sắp xếp lịch theo giờ bắt đầu.
    Object.values(grouped).forEach((items) =>
      items.sort((a, b) =>
        (a.startTime || "").localeCompare(
          b.startTime || ""
        )
      )
    );

    return grouped;
  }, [visibleSchedules]);

  // Tính toán số liệu tổng quan.
  const stats = useMemo(() => {
    const totalSlots = visibleSchedules.reduce(
      (total, item) =>
        total + Number(item.summary?.totalSlots || 0),
      0
    );

    const bookedSlots = visibleSchedules.reduce(
      (total, item) =>
        total + Number(item.summary?.bookedCount || 0),
      0
    );

    return {
      total: visibleSchedules.length,

      active: visibleSchedules.filter(
        (item) => item.status === true
      ).length,

      inactive: visibleSchedules.filter(
        (item) => item.status === false
      ).length,

      totalSlots,
      bookedSlots,
    };
  }, [visibleSchedules]);

  // Chuyển sang tháng trước hoặc tháng sau.
  const changeMonth = (amount) => {
    const [year, monthNumber] = month.split("-").map(Number);

    const date = new Date(
      year,
      monthNumber - 1 + amount,
      1
    );

    setMonth(
      `${date.getFullYear()}-` +
        `${String(date.getMonth() + 1).padStart(2, "0")}`
    );
  };

  // Mở biểu mẫu tạo lịch mới.
  const handleOpenCreate = (dateKey = "") => {
    const today = getTodayKey();

    const preferredDate =
      dateKey ||
      (month === getCurrentMonth()
        ? today
        : `${month}-01`);

    // Không cho chọn ngày đã qua.
    const defaultDate =
      preferredDate < today ? today : preferredDate;

    setEditingSchedule(null);

    setFormData({
      ...INITIAL_FORM,

      doctorId:
        doctorFilter === "ALL"
          ? doctors.find((item) => item.isActive)
              ?.doctorId || ""
          : doctorFilter,

      workDate: defaultDate,
    });

    setSelectedSchedule(null);
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  // Mở biểu mẫu chỉnh sửa lịch hiện có.
  const handleOpenEdit = (schedule) => {
    setEditingSchedule(schedule);

    setFormData({
      doctorId: schedule.doctor?.doctorId || "",
      workDate: toDateKey(schedule.workDate),
      shift: schedule.shift || "MORNING",
      startTime: schedule.startTime || "08:00",
      endTime: schedule.endTime || "12:00",
    });

    setSelectedSchedule(null);
    setShowForm(true);
    setError("");
    setSuccess("");
  };

  // Đóng biểu mẫu.
  const handleCloseForm = () => {
    setShowForm(false);
    setEditingSchedule(null);
    setFormData(INITIAL_FORM);
  };

  // Cập nhật giá trị trong biểu mẫu.
  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Tự điền giờ làm việc theo ca.
  const handleShiftChange = (event) => {
    const shift = event.target.value;

    setFormData((previous) => ({
      ...previous,
      shift,

      startTime:
        shift === "AFTERNOON" ? "13:00" : "08:00",

      endTime:
        shift === "AFTERNOON" ? "17:00" : "12:00",
    }));
  };

  // Thêm mới hoặc cập nhật lịch làm việc.
  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const payload = {
        doctorId: formData.doctorId,
        workDate: formData.workDate,
        shift: formData.shift,
        startTime: formData.startTime,
        endTime: formData.endTime,
      };

      const response = editingSchedule
        ? await api.patch(
            `/admin/doctor-schedules/${editingSchedule.scheduleId}`,
            payload
          )
        : await api.post(
            "/admin/doctor-schedules",
            payload
          );

      if (response.data.success) {
        setSuccess(
          response.data.message || "Đã lưu lịch làm việc."
        );

        handleCloseForm();

        // Tải lại dữ liệu sau khi lưu.
        await fetchSchedules(false);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể lưu lịch làm việc."
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Xóa lịch hoặc ngừng hoạt động lịch đã có lịch sử.
  const handleDelete = async (schedule) => {
    const hasHistory =
      Number(schedule.summary?.historyCount || 0) > 0;

    const message = hasHistory
      ? "Lịch này đã phát sinh lịch sử. Hệ thống sẽ ngừng hoạt động lịch và giữ dữ liệu cũ. Bạn có chắc chắn muốn tiếp tục?"
      : "Lịch này chưa phát sinh lịch sử. Hệ thống sẽ xóa lịch và toàn bộ khung giờ liên quan. Bạn có chắc chắn muốn xóa?";

    if (!window.confirm(message)) {
      return;
    }

    try {
      setProcessingId(schedule.scheduleId);
      setError("");
      setSuccess("");

      const response = await api.delete(
        `/admin/doctor-schedules/${schedule.scheduleId}`
      );

      if (response.data.success) {
        setSuccess(
          response.data.message || "Đã xử lý lịch làm việc."
        );

        setSelectedSchedule(null);

        // Cập nhật lại lịch sau khi xóa.
        await fetchSchedules(false);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể xóa lịch làm việc."
      );
    } finally {
      setProcessingId("");
    }
  };

  // Kiểm tra lịch có đủ điều kiện chỉnh sửa hay không.
  const canEditSchedule = (schedule) => {
    const summary = schedule.summary || {};

    return (
      Number(summary.historyCount || 0) === 0 &&
      Number(summary.bookedCount || 0) === 0 &&
      Number(summary.activeLockedCount || 0) === 0
    );
  };

  // Mở cửa sổ chi tiết lịch làm việc.
  const openScheduleDetails = (schedule) => {
    setSelectedSchedule(schedule);
    setError("");
  };

  return (
    <div className="admin-doctor-schedules-page">
      {/* Tiêu đề và nút thao tác */}
      <header className="admin-doctor-schedules-header">
        <div>
          <h2>Quản lý lịch làm việc bác sĩ</h2>

          <p>
            Phân công, theo dõi và điều chỉnh lịch làm việc
            theo từng bác sĩ.
          </p>
        </div>

        <div className="admin-doctor-schedules-header-actions">
          <button
            type="button"
            className="admin-doctor-schedules-refresh"
            onClick={() => fetchSchedules()}
          >
            ↻ Làm mới
          </button>

          <button
            type="button"
            className="admin-doctor-schedules-create"
            onClick={() => handleOpenCreate()}
          >
            + Thêm lịch làm việc
          </button>
        </div>
      </header>

      {/* Hiển thị thông báo */}
      {error && (
        <div className="admin-doctor-schedules-alert error">
          {error}
        </div>
      )}

      {success && (
        <div className="admin-doctor-schedules-alert success">
          {success}
        </div>
      )}

      {/* Các thẻ thống kê */}
      <section className="admin-doctor-schedules-stats">
        <article>
          <span>Tổng lịch trong tháng</span>
          <strong>{stats.total}</strong>
          <small>{formatMonth(month)}</small>
        </article>

        <article>
          <span>Lịch đang hoạt động</span>
          <strong>{stats.active}</strong>
          <small>Được sử dụng để đặt lịch</small>
        </article>

        <article>
          <span>Lịch ngừng hoạt động</span>
          <strong>{stats.inactive}</strong>
          <small>Được giữ lại để tra cứu lịch sử</small>
        </article>

        <article>
          <span>Khung giờ đã đặt</span>
          <strong>
            {stats.bookedSlots}
            <small> / {stats.totalSlots}</small>
          </strong>
          <small>Tổng khung giờ trong tháng</small>
        </article>
      </section>

      {/* Khu vực lịch làm việc theo tháng */}
      <section className="admin-doctor-schedules-calendar-section">
        <div className="admin-doctor-schedules-toolbar">
          {/* Điều khiển tháng */}
          <div className="admin-doctor-schedules-month-control">
            <button
              type="button"
              aria-label="Tháng trước"
              onClick={() => changeMonth(-1)}
            >
              ‹
            </button>

            <h3>{formatMonth(month)}</h3>

            <button
              type="button"
              aria-label="Tháng sau"
              onClick={() => changeMonth(1)}
            >
              ›
            </button>

            <button
              type="button"
              className="admin-doctor-schedules-today"
              onClick={() => setMonth(getCurrentMonth())}
            >
              Hôm nay
            </button>
          </div>

          {/* Bộ lọc bác sĩ và trạng thái */}
          <div className="admin-doctor-schedules-filters">
            <label>
              <span>Bác sĩ</span>

              <select
                value={doctorFilter}
                onChange={(event) =>
                  setDoctorFilter(event.target.value)
                }
              >
                <option value="ALL">Tất cả bác sĩ</option>

                {doctors.map((doctor) => (
                  <option
                    value={doctor.doctorId}
                    key={doctor.doctorId}
                  >
                    {doctor.fullName}
                    {doctor.isActive ? "" : " (Đã khóa)"}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Trạng thái lịch</span>

              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value)
                }
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="INACTIVE">Ngừng hoạt động</option>
              </select>
            </label>
          </div>
        </div>

        {/* Chú thích trạng thái */}
        <div className="admin-doctor-schedules-legend">
          <span>
            <i className="active-dot" />
            Đang hoạt động
          </span>

          <span>
            <i className="inactive-dot" />
            Ngừng hoạt động
          </span>

          <span>
            Chọn một lịch để xem thông tin và các khung giờ.
          </span>
        </div>

        {/* Hiển thị lịch */}
        {loading ? (
          <div className="admin-doctor-schedules-feedback">
            Đang tải lịch làm việc...
          </div>
        ) : (
          <div className="admin-doctor-calendar">
            {/* Tên các ngày trong tuần */}
            <div className="admin-doctor-calendar-weekdays">
              {WEEKDAYS.map((day) => (
                <div key={day}>{day}</div>
              ))}
            </div>

            {/* Các ô ngày trong tháng */}
            <div className="admin-doctor-calendar-grid">
              {calendarDays.map((day) => {
                const daySchedules =
                  schedulesByDate[day.key] || [];

                const isToday = day.key === getTodayKey();

                return (
                  <div
                    className={
                      `admin-doctor-calendar-day ` +
                      `${day.inMonth ? "" : "outside-month"} ` +
                      `${isToday ? "today" : ""}`
                    }
                    key={day.key}
                  >
                    <div className="admin-doctor-calendar-day-heading">
                      <span>{day.day}</span>

                      {day.inMonth && (
                        <button
                          type="button"
                          title="Thêm lịch vào ngày này"
                          onClick={() =>
                            handleOpenCreate(day.key)
                          }
                        >
                          +
                        </button>
                      )}
                    </div>

                    <div className="admin-doctor-calendar-events">
                      {/* Hiển thị tối đa 3 lịch trong mỗi ô ngày */}
                      {daySchedules.slice(0, 3).map((schedule) => (
                        <button
                          type="button"
                          key={schedule.scheduleId}
                          className={
                            `admin-doctor-calendar-event ` +
                            `${
                              schedule.status
                                ? "is-active"
                                : "is-inactive"
                            }`
                          }
                          onClick={() =>
                            openScheduleDetails(schedule)
                          }
                          title="Nhấn để xem chi tiết lịch"
                        >
                          <strong>
                            {schedule.doctor?.fullName || "Bác sĩ"}
                          </strong>

                          <span>
                            {schedule.startTime} – {schedule.endTime}
                          </span>

                          <small>
                            {getShiftName(schedule.shift)}
                          </small>

                          <em>Xem chi tiết</em>
                        </button>
                      ))}

                      {daySchedules.length > 3 && (
                        <span className="admin-doctor-calendar-more">
                          +{daySchedules.length - 3} lịch khác
                        </span>
                      )}

                      {day.inMonth &&
                        daySchedules.length === 0 && (
                          <span className="admin-doctor-calendar-empty">
                            Chưa phân công
                          </span>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Trường hợp không có lịch trong tháng */}
        {!loading && visibleSchedules.length === 0 && (
          <div className="admin-doctor-schedules-empty">
            <span>▦</span>

            <h3>Chưa có lịch làm việc trong tháng này</h3>

            <p>
              Chọn bác sĩ khác, đổi tháng hoặc thêm lịch
              làm việc mới.
            </p>

            <button
              type="button"
              onClick={() => handleOpenCreate()}
            >
              + Thêm lịch làm việc
            </button>
          </div>
        )}
      </section>

      {/* FORM THÊM / SỬA LỊCH */}
      {showForm && (
        <div
          className="admin-doctor-modal-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget &&
            !submitting &&
            handleCloseForm()
          }
        >
          <section
            className="admin-doctor-modal admin-doctor-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-doctor-form-title"
          >
            <div className="admin-doctor-modal-header">
              <div>
                <span>
                  {editingSchedule
                    ? "CẬP NHẬT PHÂN CÔNG"
                    : "TẠO PHÂN CÔNG MỚI"}
                </span>

                <h3 id="admin-doctor-form-title">
                  {editingSchedule
                    ? "Sửa lịch làm việc"
                    : "Thêm lịch làm việc"}
                </h3>
              </div>

              <button
                type="button"
                className="admin-doctor-modal-close"
                onClick={handleCloseForm}
                disabled={submitting}
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="admin-doctor-schedule-form"
            >
              {/* Chọn bác sĩ */}
              <label>
                Bác sĩ

                <select
                  name="doctorId"
                  value={formData.doctorId}
                  onChange={handleFormChange}
                  required
                >
                  <option value="">Chọn bác sĩ</option>

                  {doctors
                    .filter(
                      (doctor) =>
                        doctor.isActive ||
                        doctor.doctorId === formData.doctorId
                    )
                    .map((doctor) => (
                      <option
                        value={doctor.doctorId}
                        key={doctor.doctorId}
                      >
                        {doctor.fullName} –{" "}
                        {doctor.specialization ||
                          "Chưa cập nhật chuyên môn"}
                      </option>
                    ))}
                </select>
              </label>

              {/* Chọn ngày */}
              <label>
                Ngày làm việc

                <input
                  type="date"
                  name="workDate"
                  value={formData.workDate}
                  min={getTodayKey()}
                  onChange={handleFormChange}
                  required
                />
              </label>

              {/* Chọn ca */}
              <label>
                Ca làm việc

                <select
                  name="shift"
                  value={formData.shift}
                  onChange={handleShiftChange}
                  required
                >
                  <option value="MORNING">Ca sáng</option>
                  <option value="AFTERNOON">Ca chiều</option>
                  <option value="EVENING">Ca tối</option>
                </select>
              </label>

              {/* Chọn giờ bắt đầu và kết thúc */}
              <div className="admin-doctor-form-time-row">
                <label>
                  Giờ bắt đầu

                  <input
                    type="time"
                    name="startTime"
                    step="1800"
                    value={formData.startTime}
                    onChange={handleFormChange}
                    required
                  />
                </label>

                <label>
                  Giờ kết thúc

                  <input
                    type="time"
                    name="endTime"
                    step="1800"
                    value={formData.endTime}
                    onChange={handleFormChange}
                    required
                  />
                </label>
              </div>

              <p className="admin-doctor-form-note">
                Hệ thống tự tạo khung giờ khám 30 phút.
                Tổng thời gian cần tối thiểu 30 phút và
                chia hết cho 30 phút.
              </p>

              {editingSchedule &&
                !canEditSchedule(editingSchedule) && (
                  <p className="admin-doctor-form-warning">
                    Lịch đã có lịch sử, khung giờ đã đặt
                    hoặc đang được giữ nên không thể chỉnh sửa.
                  </p>
                )}

              <div className="admin-doctor-modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={handleCloseForm}
                  disabled={submitting}
                >
                  Hủy
                </button>

                <button
                  type="submit"
                  className="primary"
                  disabled={
                    submitting ||
                    (editingSchedule &&
                      !canEditSchedule(editingSchedule))
                  }
                >
                  {submitting
                    ? "Đang lưu..."
                    : editingSchedule
                    ? "Lưu thay đổi"
                    : "Tạo lịch làm việc"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* MODAL XEM CHI TIẾT LỊCH */}
      {selectedSchedule && (
        <div
          className="admin-doctor-modal-backdrop"
          onMouseDown={(event) =>
            event.target === event.currentTarget &&
            setSelectedSchedule(null)
          }
        >
          <section
            className="admin-doctor-modal admin-doctor-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-doctor-detail-title"
          >
            <div className="admin-doctor-modal-header">
              <div>
                <span>CHI TIẾT LỊCH LÀM VIỆC</span>

                <h3 id="admin-doctor-detail-title">
                  {selectedSchedule.doctor?.fullName ||
                    "Thông tin lịch"}
                </h3>
              </div>

              <button
                type="button"
                className="admin-doctor-modal-close"
                onClick={() => setSelectedSchedule(null)}
              >
                ×
              </button>
            </div>

            {/* Thông tin bác sĩ */}
            <div className="admin-doctor-profile-summary">
              <div className="admin-doctor-profile-avatar">
                {(
                  selectedSchedule.doctor?.fullName || "B"
                )
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div>
                <strong>
                  {selectedSchedule.doctor?.specialization ||
                    "Chưa cập nhật chuyên môn"}
                </strong>

                <span>
                  {selectedSchedule.doctor?.qualification ||
                    "Chưa cập nhật bằng cấp"}
                </span>

                <span>
                  {selectedSchedule.doctor?.phone ||
                    "Chưa cập nhật số điện thoại"}
                </span>
              </div>

              <span
                className={
                  `admin-doctor-status-pill ` +
                  `${
                    selectedSchedule.status
                      ? "active"
                      : "inactive"
                  }`
                }
              >
                {selectedSchedule.status
                  ? "Đang hoạt động"
                  : "Ngừng hoạt động"}
              </span>
            </div>

            {/* Thông tin lịch */}
            <div className="admin-doctor-detail-grid">
              <div>
                <span>Ngày làm việc</span>
                <strong>
                  {formatDate(selectedSchedule.workDate)}
                </strong>
              </div>

              <div>
                <span>Ca làm việc</span>
                <strong>
                  {getShiftName(selectedSchedule.shift)}
                </strong>
              </div>

              <div>
                <span>Thời gian</span>
                <strong>
                  {selectedSchedule.startTime} –{" "}
                  {selectedSchedule.endTime}
                </strong>
              </div>

              <div>
                <span>Kinh nghiệm</span>
                <strong>
                  {selectedSchedule.doctor?.experienceYears ?? 0} năm
                </strong>
              </div>
            </div>

            {/* Thống kê khung giờ */}
            <div className="admin-doctor-slot-summary">
              <div>
                <strong>
                  {selectedSchedule.summary?.totalSlots || 0}
                </strong>
                <span>Tổng khung giờ</span>
              </div>

              <div>
                <strong>
                  {selectedSchedule.summary?.availableCount || 0}
                </strong>
                <span>Còn trống</span>
              </div>

              <div>
                <strong>
                  {selectedSchedule.summary?.bookedCount || 0}
                </strong>
                <span>Đã đặt</span>
              </div>

              <div>
                <strong>
                  {selectedSchedule.summary?.activeLockedCount || 0}
                </strong>
                <span>Đang giữ chỗ</span>
              </div>
            </div>

            {/* Danh sách khung giờ */}
            <div className="admin-doctor-slot-list-heading">
              <h4>Danh sách khung giờ khám</h4>

              <span>
                {selectedSchedule.slots?.length || 0} khung giờ
              </span>
            </div>

            <div className="admin-doctor-slot-list">
              {(selectedSchedule.slots || []).length === 0 ? (
                <p>
                  Chưa có khung giờ được tạo cho lịch này.
                </p>
              ) : (
                selectedSchedule.slots.map((slot) => (
                  <div
                    className="admin-doctor-slot-row"
                    key={slot.slotId}
                  >
                    <strong>
                      {slot.startTime} – {slot.endTime}
                    </strong>

                    <span
                      className={
                        `admin-doctor-slot-status ` +
                        `${String(slot.status || "").toLowerCase()}`
                      }
                    >
                      {getSlotStatus(slot.status)}
                    </span>

                    <small>
                      {slot.appointmentCount || 0} lịch hẹn liên quan
                    </small>
                  </div>
                ))
              )}
            </div>

            {/* Các nút thao tác */}
            <div className="admin-doctor-modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setSelectedSchedule(null)}
              >
                Đóng
              </button>

              <button
                type="button"
                className="secondary"
                disabled={!canEditSchedule(selectedSchedule)}
                title={
                  !canEditSchedule(selectedSchedule)
                    ? "Lịch đã phát sinh lịch sử hoặc có khung giờ đang được đặt/giữ."
                    : "Sửa lịch làm việc"
                }
                onClick={() =>
                  handleOpenEdit(selectedSchedule)
                }
              >
                Sửa lịch
              </button>

              <button
                type="button"
                className="danger"
                disabled={
                  processingId === selectedSchedule.scheduleId
                }
                onClick={() => handleDelete(selectedSchedule)}
              >
                {processingId === selectedSchedule.scheduleId
                  ? "Đang xử lý..."
                  : "Xóa lịch"}
              </button>
            </div>

            {!canEditSchedule(selectedSchedule) && (
              <p className="admin-doctor-detail-note">
                Lịch đã có lịch sử đặt khám hoặc đang có
                khung giờ được sử dụng. Chức năng sửa bị khóa
                để bảo vệ dữ liệu lịch sử.
              </p>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default AdminDoctorSchedules;