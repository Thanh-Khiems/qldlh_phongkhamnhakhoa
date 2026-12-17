
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./AdminAccounts.css";

const INITIAL_CREATE_FORM = {
  email: "",
  password: "",
  fullName: "",
  phone: "",
  specialization: "",
  qualification: "",
  experienceYears: "0",
};

const ROLE_LABELS = {
  patient: "Bệnh nhân",
  doctor: "Bác sĩ",
  admin: "Quản trị viên",
};

const ROLE_FILTERS = [
  { value: "all", label: "Tất cả vai trò" },
  { value: "patient", label: "Bệnh nhân" },
  { value: "doctor", label: "Bác sĩ" },
  { value: "admin", label: "Quản trị viên" },
];

const STATUS_FILTERS = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "active", label: "Đang hoạt động" },
  { value: "inactive", label: "Đã khóa" },
];

// Lấy tên vai trò tiếng Việt
function getRoleName(role) {
  return ROLE_LABELS[role] || "Không xác định";
}

// Định dạng ngày tạo tài khoản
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

// Đưa ngày về định dạng YYYY-MM-DD cho input date
function formatDateForInput(date) {
  if (!date) return "";

  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date.slice(0, 10);
  }

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "";

  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Chuẩn hóa từ khóa tìm kiếm
function normalizeText(value) {
  return String(value || "").trim().toLocaleLowerCase("vi");
}

// Tạo dữ liệu ban đầu khi mở biểu mẫu chỉnh sửa
function getEditFormData(account) {
  return {
    email: account.email || "",
    password: "",
    fullName: account.fullName === "Chưa cập nhật"
      ? ""
      : account.fullName || "",
    phone: account.phone || "",
    dateOfBirth: formatDateForInput(account.dateOfBirth),
    gender: account.gender || "",
    address: account.address || "",
    specialization: account.specialization || "",
    qualification: account.qualification || "",
    experienceYears: String(account.experienceYears ?? 0),
  };
}

function AdminAccounts() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState(INITIAL_CREATE_FORM);
  const [creating, setCreating] = useState(false);

  const [editingAccount, setEditingAccount] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");

  const [busyAccountId, setBusyAccountId] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Tải danh sách tài khoản từ Backend
  const fetchAccounts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/accounts");

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể tải danh sách tài khoản."
        );
      }

      setAccounts(response.data.accounts || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể tải danh sách tài khoản."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  // Thống kê tài khoản
  const statistics = useMemo(() => {
    return accounts.reduce(
      (result, account) => {
        result.total += 1;

        if (account.roleName === "patient") result.patient += 1;
        if (account.roleName === "doctor") result.doctor += 1;
        if (account.roleName === "admin") result.admin += 1;

        if (account.isActive) {
          result.active += 1;
        } else {
          result.inactive += 1;
        }

        return result;
      },
      {
        total: 0,
        patient: 0,
        doctor: 0,
        admin: 0,
        active: 0,
        inactive: 0,
      }
    );
  }, [accounts]);

  // Lọc tài khoản theo từ khóa, vai trò và trạng thái
  const filteredAccounts = useMemo(() => {
    const keyword = normalizeText(searchTerm);

    return accounts.filter((account) => {
      const searchableText = [
        account.fullName,
        account.email,
        account.phone,
        account.specialization,
        account.qualification,
      ]
        .map(normalizeText)
        .join(" ");

      const matchesSearch =
        !keyword || searchableText.includes(keyword);

      const matchesRole =
        roleFilter === "all" || account.roleName === roleFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && account.isActive) ||
        (statusFilter === "inactive" && !account.isActive);

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [accounts, searchTerm, roleFilter, statusFilter]);

  // Cập nhật biểu mẫu tạo bác sĩ
  const handleCreateFormChange = (event) => {
    const { name, value } = event.target;

    setCreateForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Mở/đóng biểu mẫu tạo bác sĩ
  const handleToggleCreateForm = () => {
    setShowCreateForm((previous) => !previous);
    setCreateForm(INITIAL_CREATE_FORM);
    setError("");
    setSuccess("");
  };

  // Tạo tài khoản bác sĩ
  const handleCreateDoctor = async (event) => {
    event.preventDefault();

    try {
      setCreating(true);
      setError("");
      setSuccess("");

      const response = await api.post("/admin/doctors", {
        ...createForm,
        experienceYears: Number(createForm.experienceYears || 0),
      });

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể tạo tài khoản bác sĩ."
        );
      }

      setSuccess(
        response.data.message || "Tạo tài khoản bác sĩ thành công."
      );

      setShowCreateForm(false);
      setCreateForm(INITIAL_CREATE_FORM);

      await fetchAccounts();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể tạo tài khoản bác sĩ."
      );
    } finally {
      setCreating(false);
    }
  };

  // Mở cửa sổ chỉnh sửa tài khoản
  const handleOpenEdit = (account) => {
    if (account.roleName === "admin") return;

    setEditingAccount(account);
    setEditForm(getEditFormData(account));
    setEditError("");
    setError("");
    setSuccess("");
  };

  // Đóng cửa sổ chỉnh sửa
  const handleCloseEdit = () => {
    if (savingEdit) return;

    setEditingAccount(null);
    setEditForm(null);
    setEditError("");
  };

  // Cập nhật dữ liệu biểu mẫu chỉnh sửa
  const handleEditFormChange = (event) => {
    const { name, value } = event.target;

    setEditForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setEditError("");
  };

  // Lưu thông tin tài khoản
  const handleSaveEdit = async (event) => {
    event.preventDefault();

    if (!editingAccount || !editForm) return;

    if (!editForm.fullName.trim()) {
      setEditError("Vui lòng nhập họ và tên.");
      return;
    }

    if (editForm.password && editForm.password.length < 8) {
      setEditError("Mật khẩu mới phải có ít nhất 8 ký tự.");
      return;
    }

    const requestData = {
      email: editForm.email.trim(),
      password: editForm.password,
      fullName: editForm.fullName.trim(),
      phone: editForm.phone.trim(),
    };

    if (editingAccount.roleName === "doctor") {
      const years = Number(editForm.experienceYears || 0);

      if (!Number.isFinite(years) || years < 0) {
        setEditError("Số năm kinh nghiệm không hợp lệ.");
        return;
      }

      requestData.specialization = editForm.specialization.trim();
      requestData.qualification = editForm.qualification.trim();
      requestData.experienceYears = years;
    }

    if (editingAccount.roleName === "patient") {
      requestData.dateOfBirth = editForm.dateOfBirth || "";
      requestData.gender = editForm.gender.trim();
      requestData.address = editForm.address.trim();
    }

    try {
      setSavingEdit(true);
      setEditError("");
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/admin/accounts/${editingAccount.userId}`,
        requestData
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể cập nhật tài khoản."
        );
      }

      setSuccess(
        response.data.message || "Cập nhật tài khoản thành công."
      );

      setEditingAccount(null);
      setEditForm(null);

      await fetchAccounts();
    } catch (err) {
      setEditError(
        err.response?.data?.message ||
          err.message ||
          "Không thể cập nhật tài khoản."
      );
    } finally {
      setSavingEdit(false);
    }
  };

  // Khóa hoặc mở khóa tài khoản
  const handleToggleStatus = async (account) => {
    if (account.roleName === "admin" || busyAccountId) return;

    const nextStatus = !account.isActive;

    const actionLabel = nextStatus ? "mở khóa" : "khóa";

    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn ${actionLabel} tài khoản ${account.email}?`
    );

    if (!confirmed) return;

    try {
      setBusyAccountId(account.userId);
      setError("");
      setSuccess("");

      const response = await api.patch(
        `/admin/accounts/${account.userId}/status`,
        {
          isActive: nextStatus,
        }
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể cập nhật trạng thái tài khoản."
        );
      }

      setAccounts((previous) =>
        previous.map((item) =>
          item.userId === account.userId
            ? { ...item, isActive: nextStatus }
            : item
        )
      );

      setSuccess(
        response.data.message ||
          (nextStatus
            ? "Đã mở khóa tài khoản."
            : "Đã khóa tài khoản.")
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể cập nhật trạng thái tài khoản."
      );
    } finally {
      setBusyAccountId("");
    }
  };

  // Xóa tài khoản sau khi Admin xác nhận
  const handleDeleteAccount = async (account) => {
    if (account.roleName === "admin" || busyAccountId) return;

    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn xóa tài khoản ${account.email}?\n\n` +
        "Tài khoản chỉ được xóa nếu chưa có lịch sử khám, lịch làm việc " +
        "hoặc yêu cầu liên quan. Thao tác này không thể hoàn tác."
    );

    if (!confirmed) return;

    try {
      setBusyAccountId(account.userId);
      setError("");
      setSuccess("");

      const response = await api.delete(
        `/admin/accounts/${account.userId}`
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể xóa tài khoản."
        );
      }

      setAccounts((previous) =>
        previous.filter((item) => item.userId !== account.userId)
      );

      setSuccess(
        response.data.message || "Đã xóa tài khoản thành công."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể xóa tài khoản."
      );
    } finally {
      setBusyAccountId("");
    }
  };

  // Xóa nội dung tìm kiếm và bộ lọc
  const handleClearFilters = () => {
    setSearchTerm("");
    setRoleFilter("all");
    setStatusFilter("all");
  };

  // Khóa cuộn nền khi mở modal chỉnh sửa
  useEffect(() => {
    if (!editingAccount) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !savingEdit) {
        handleCloseEdit();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [editingAccount, savingEdit]);

  return (
    <main className="admin-accounts-page">
      {/* TIÊU ĐỀ */}
      <header className="admin-accounts-header">
        <div>
          <span className="admin-accounts-eyebrow">
            QUẢN TRỊ HỆ THỐNG
          </span>

          <h2>Quản lý tài khoản</h2>

          <p>
            Theo dõi, chỉnh sửa và quản lý trạng thái tài khoản người dùng.
          </p>
        </div>

        <div className="admin-accounts-header-actions">
          <button
            type="button"
            className="admin-create-account-button"
            onClick={handleToggleCreateForm}
          >
            {showCreateForm
              ? "Đóng biểu mẫu"
              : "+ Tạo tài khoản bác sĩ"}
          </button>
        </div>
      </header>

      {/* THÔNG BÁO */}
      {error && (
        <div className="admin-accounts-alert error" role="alert">
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Đóng thông báo lỗi"
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="admin-accounts-alert success" role="status">
          <span>{success}</span>

          <button
            type="button"
            onClick={() => setSuccess("")}
            aria-label="Đóng thông báo thành công"
          >
            ×
          </button>
        </div>
      )}

      {/* THỐNG KÊ */}
      <section className="admin-account-stats">
        <article className="admin-account-stat-card">
          <div className="admin-account-stat-icon total">👥</div>
          <div>
            <span>Tổng tài khoản</span>
            <strong>{statistics.total}</strong>
          </div>
        </article>

        <article className="admin-account-stat-card">
          <div className="admin-account-stat-icon patient">👤</div>
          <div>
            <span>Bệnh nhân</span>
            <strong>{statistics.patient}</strong>
          </div>
        </article>

        <article className="admin-account-stat-card">
          <div className="admin-account-stat-icon doctor">🩺</div>
          <div>
            <span>Bác sĩ</span>
            <strong>{statistics.doctor}</strong>
          </div>
        </article>

        <article className="admin-account-stat-card">
          <div className="admin-account-stat-icon inactive">🔒</div>
          <div>
            <span>Tài khoản đã khóa</span>
            <strong>{statistics.inactive}</strong>
          </div>
        </article>
      </section>

      {/* BIỂU MẪU TẠO BÁC SĨ */}
      {showCreateForm && (
        <section className="admin-account-form-section">
          <div className="admin-account-form-heading">
            <div>
              <span>TẠO TÀI KHOẢN MỚI</span>
              <h3>Tạo tài khoản bác sĩ</h3>
              <p>
                Nhập thông tin đăng nhập và hồ sơ chuyên môn. Hệ thống
                tự động gán vai trò Bác sĩ.
              </p>
            </div>
          </div>

          <form
            className="admin-account-form"
            onSubmit={handleCreateDoctor}
          >
            <div className="admin-account-form-grid">
              <div className="admin-account-form-group">
                <label htmlFor="create-email">
                  Email đăng nhập <span>*</span>
                </label>

                <input
                  id="create-email"
                  type="email"
                  name="email"
                  value={createForm.email}
                  onChange={handleCreateFormChange}
                  placeholder="doctor@example.com"
                  autoComplete="off"
                  required
                />
              </div>

              <div className="admin-account-form-group">
                <label htmlFor="create-password">
                  Mật khẩu ban đầu <span>*</span>
                </label>

                <input
                  id="create-password"
                  type="password"
                  name="password"
                  value={createForm.password}
                  onChange={handleCreateFormChange}
                  placeholder="Ít nhất 8 ký tự"
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div className="admin-account-form-group">
                <label htmlFor="create-fullName">
                  Họ và tên bác sĩ <span>*</span>
                </label>

                <input
                  id="create-fullName"
                  type="text"
                  name="fullName"
                  value={createForm.fullName}
                  onChange={handleCreateFormChange}
                  placeholder="Nhập họ và tên"
                  required
                />
              </div>

              <div className="admin-account-form-group">
                <label htmlFor="create-phone">Số điện thoại</label>

                <input
                  id="create-phone"
                  type="tel"
                  name="phone"
                  value={createForm.phone}
                  onChange={handleCreateFormChange}
                  placeholder="Nhập số điện thoại"
                />
              </div>

              <div className="admin-account-form-group">
                <label htmlFor="create-specialization">Chuyên môn</label>

                <input
                  id="create-specialization"
                  type="text"
                  name="specialization"
                  value={createForm.specialization}
                  onChange={handleCreateFormChange}
                  placeholder="Ví dụ: Nha khoa tổng quát"
                />
              </div>

              <div className="admin-account-form-group">
                <label htmlFor="create-qualification">Bằng cấp</label>

                <input
                  id="create-qualification"
                  type="text"
                  name="qualification"
                  value={createForm.qualification}
                  onChange={handleCreateFormChange}
                  placeholder="Ví dụ: Bác sĩ Răng Hàm Mặt"
                />
              </div>

              <div className="admin-account-form-group">
                <label htmlFor="create-experienceYears">
                  Số năm kinh nghiệm
                </label>

                <input
                  id="create-experienceYears"
                  type="number"
                  name="experienceYears"
                  value={createForm.experienceYears}
                  onChange={handleCreateFormChange}
                  min="0"
                  step="1"
                />
              </div>
            </div>

            <div className="admin-account-form-actions">
              <button
                type="button"
                className="admin-account-cancel-button"
                onClick={handleToggleCreateForm}
                disabled={creating}
              >
                Hủy
              </button>

              <button
                type="submit"
                className="admin-account-submit-button"
                disabled={creating}
              >
                {creating ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* DANH SÁCH TÀI KHOẢN */}
      <section className="admin-accounts-section">
        <div className="admin-accounts-section-heading">
          <div>
            <span>DỮ LIỆU NGƯỜI DÙNG</span>
            <h3>Danh sách tài khoản</h3>
            <p>
              Quản lý thông tin, trạng thái và quyền truy cập của từng tài khoản.
            </p>
          </div>

          <button
            type="button"
            className="admin-account-refresh-button"
            onClick={fetchAccounts}
            disabled={loading}
          >
            <span aria-hidden="true">↻</span>
            Làm mới
          </button>
        </div>

        {/* BỘ LỌC VÀ TÌM KIẾM */}
        <div className="admin-account-toolbar">
          <div className="admin-account-search">
            <span aria-hidden="true">⌕</span>

            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Tìm theo tên, email, số điện thoại..."
              aria-label="Tìm kiếm tài khoản"
            />

            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Xóa từ khóa tìm kiếm"
              >
                ×
              </button>
            )}
          </div>

          <select
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value)}
            aria-label="Lọc theo vai trò"
          >
            {ROLE_FILTERS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Lọc theo trạng thái"
          >
            {STATUS_FILTERS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          {(searchTerm ||
            roleFilter !== "all" ||
            statusFilter !== "all") && (
            <button
              type="button"
              className="admin-account-clear-filter"
              onClick={handleClearFilters}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>

        {loading ? (
          <div className="admin-accounts-feedback">
            <span>◷</span>
            Đang tải danh sách tài khoản...
          </div>
        ) : error && accounts.length === 0 ? (
          <div className="admin-accounts-empty">
            <span>⚠</span>
            <h3>Không thể tải dữ liệu</h3>
            <p>Kiểm tra kết nối và thử tải lại danh sách tài khoản.</p>

            <button type="button" onClick={fetchAccounts}>
              Thử lại
            </button>
          </div>
        ) : accounts.length === 0 ? (
          <div className="admin-accounts-empty">
            <span>👤</span>
            <h3>Chưa có tài khoản nào</h3>
            <p>Danh sách tài khoản sẽ được hiển thị tại đây.</p>
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="admin-accounts-empty">
            <span>⌕</span>
            <h3>Không tìm thấy tài khoản phù hợp</h3>
            <p>Hãy thay đổi từ khóa hoặc điều kiện lọc.</p>

            <button type="button" onClick={handleClearFilters}>
              Hiển thị tất cả tài khoản
            </button>
          </div>
        ) : (
          <>
            <div className="admin-account-result-count">
              Hiển thị <strong>{filteredAccounts.length}</strong> trên{" "}
              <strong>{accounts.length}</strong> tài khoản
            </div>

            <div className="admin-accounts-table-wrapper">
              <table className="admin-accounts-table">
                <thead>
                  <tr>
                    <th>Thông tin tài khoản</th>
                    <th>Liên hệ</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>Ngày tạo</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredAccounts.map((account) => {
                    const isAdmin = account.roleName === "admin";
                    const isBusy = busyAccountId === account.userId;

                    return (
                      <tr key={account.userId}>
                        <td>
                          <div className="admin-account-person">
                            <div
                              className={`admin-account-person-avatar ${account.roleName}`}
                            >
                              {(account.fullName || account.email || "U")
                                .trim()
                                .charAt(0)
                                .toUpperCase()}
                            </div>

                            <div className="admin-account-person-info">
                              <strong>
                                {account.fullName || "Chưa cập nhật"}
                              </strong>

                              <span>{account.email}</span>

                              {account.roleName === "doctor" &&
                                account.specialization && (
                                  <small>
                                    {account.specialization}
                                  </small>
                                )}
                            </div>
                          </div>
                        </td>

                        <td>
                          <span className="admin-account-phone">
                            {account.phone || "Chưa cập nhật"}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`admin-account-role ${account.roleName}`}
                          >
                            {getRoleName(account.roleName)}
                          </span>
                        </td>

                        <td>
                          <span
                            className={`admin-account-status ${
                              account.isActive ? "active" : "inactive"
                            }`}
                          >
                            {account.isActive
                              ? "Đang hoạt động"
                              : "Đã khóa"}
                          </span>
                        </td>

                        <td>
                          <span className="admin-account-created">
                            {formatDate(account.createdAt)}
                          </span>
                        </td>

                        <td>
                          {isAdmin ? (
                            <span className="admin-account-protected">
                              Tài khoản bảo vệ
                            </span>
                          ) : (
                            <div className="admin-account-actions">
                              <button
                                type="button"
                                className="admin-account-action edit"
                                onClick={() => handleOpenEdit(account)}
                                disabled={isBusy}
                              >
                                Sửa
                              </button>

                              <button
                                type="button"
                                className={`admin-account-action ${
                                  account.isActive ? "lock" : "unlock"
                                }`}
                                onClick={() => handleToggleStatus(account)}
                                disabled={isBusy}
                              >
                                {isBusy
                                  ? "Đang xử lý..."
                                  : account.isActive
                                    ? "Khóa"
                                    : "Mở khóa"}
                              </button>

                              <button
                                type="button"
                                className="admin-account-action delete"
                                onClick={() => handleDeleteAccount(account)}
                                disabled={isBusy}
                              >
                                Xóa
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* MODAL CHỈNH SỬA TÀI KHOẢN */}
      {editingAccount && editForm && (
        <div
          className="admin-account-modal-overlay"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !savingEdit
            ) {
              handleCloseEdit();
            }
          }}
        >
          <section
            className="admin-account-edit-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-account-edit-title"
          >
            <div className="admin-account-modal-header">
              <div>
                <span>QUẢN LÝ NGƯỜI DÙNG</span>

                <h3 id="admin-account-edit-title">
                  Chỉnh sửa tài khoản
                </h3>

                <p>
                  {getRoleName(editingAccount.roleName)} ·{" "}
                  {editingAccount.email}
                </p>
              </div>

              <button
                type="button"
                className="admin-account-modal-close"
                onClick={handleCloseEdit}
                disabled={savingEdit}
                aria-label="Đóng cửa sổ"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveEdit}>
              <div className="admin-account-edit-content">
                <div className="admin-account-edit-section">
                  <h4>Thông tin tài khoản</h4>

                  <div className="admin-account-form-grid">
                    <div className="admin-account-form-group">
                      <label htmlFor="edit-email">
                        Email đăng nhập <span>*</span>
                      </label>

                      <input
                        id="edit-email"
                        type="email"
                        name="email"
                        value={editForm.email}
                        onChange={handleEditFormChange}
                        required
                      />
                    </div>

                    <div className="admin-account-form-group">
                      <label htmlFor="edit-password">
                        Mật khẩu mới
                      </label>

                      <input
                        id="edit-password"
                        type="password"
                        name="password"
                        value={editForm.password}
                        onChange={handleEditFormChange}
                        placeholder="Để trống nếu giữ nguyên"
                        minLength={8}
                        autoComplete="new-password"
                      />

                      <small>
                        Chỉ nhập khi cần thay đổi mật khẩu.
                      </small>
                    </div>

                    <div className="admin-account-form-group">
                      <label htmlFor="edit-fullName">
                        Họ và tên <span>*</span>
                      </label>

                      <input
                        id="edit-fullName"
                        type="text"
                        name="fullName"
                        value={editForm.fullName}
                        onChange={handleEditFormChange}
                        required
                      />
                    </div>

                    <div className="admin-account-form-group">
                      <label htmlFor="edit-phone">Số điện thoại</label>

                      <input
                        id="edit-phone"
                        type="tel"
                        name="phone"
                        value={editForm.phone}
                        onChange={handleEditFormChange}
                      />
                    </div>
                  </div>
                </div>

                {editingAccount.roleName === "doctor" && (
                  <div className="admin-account-edit-section">
                    <h4>Thông tin chuyên môn</h4>

                    <div className="admin-account-form-grid">
                      <div className="admin-account-form-group">
                        <label htmlFor="edit-specialization">
                          Chuyên môn
                        </label>

                        <input
                          id="edit-specialization"
                          type="text"
                          name="specialization"
                          value={editForm.specialization}
                          onChange={handleEditFormChange}
                        />
                      </div>

                      <div className="admin-account-form-group">
                        <label htmlFor="edit-qualification">
                          Bằng cấp
                        </label>

                        <input
                          id="edit-qualification"
                          type="text"
                          name="qualification"
                          value={editForm.qualification}
                          onChange={handleEditFormChange}
                        />
                      </div>

                      <div className="admin-account-form-group">
                        <label htmlFor="edit-experienceYears">
                          Số năm kinh nghiệm
                        </label>

                        <input
                          id="edit-experienceYears"
                          type="number"
                          name="experienceYears"
                          value={editForm.experienceYears}
                          onChange={handleEditFormChange}
                          min="0"
                          step="1"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {editingAccount.roleName === "patient" && (
                  <div className="admin-account-edit-section">
                    <h4>Thông tin bệnh nhân</h4>

                    <div className="admin-account-form-grid">
                      <div className="admin-account-form-group">
                        <label htmlFor="edit-dateOfBirth">Ngày sinh</label>

                        <input
                          id="edit-dateOfBirth"
                          type="date"
                          name="dateOfBirth"
                          value={editForm.dateOfBirth}
                          onChange={handleEditFormChange}
                        />
                      </div>

                      <div className="admin-account-form-group">
                        <label htmlFor="edit-gender">Giới tính</label>

                        <input
                          id="edit-gender"
                          type="text"
                          name="gender"
                          value={editForm.gender}
                          onChange={handleEditFormChange}
                          placeholder="Ví dụ: Nam hoặc Nữ"
                        />
                      </div>

                      <div className="admin-account-form-group full-width">
                        <label htmlFor="edit-address">Địa chỉ</label>

                        <input
                          id="edit-address"
                          type="text"
                          name="address"
                          value={editForm.address}
                          onChange={handleEditFormChange}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {editError && (
                  <div className="admin-accounts-alert error">
                    {editError}
                  </div>
                )}
              </div>

              <div className="admin-account-modal-footer">
                <button
                  type="button"
                  className="admin-account-cancel-button"
                  onClick={handleCloseEdit}
                  disabled={savingEdit}
                >
                  Hủy
                </button>

                <button
                  type="submit"
                  className="admin-account-submit-button"
                  disabled={savingEdit}
                >
                  {savingEdit ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}

export default AdminAccounts;
