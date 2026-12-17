
import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../services/api";
import "./AdminServices.css";

const INITIAL_FORM = {
  serviceName: "",
  description: "",
  price: "",
  duration: "",
};

const STATUS_FILTERS = [
  { value: "all", label: "Tất cả dịch vụ" },
  { value: "active", label: "Đang hoạt động" },
  { value: "inactive", label: "Ngừng hoạt động" },
];

// Định dạng giá tiền Việt Nam
function formatCurrency(price) {
  return `${Number(price || 0).toLocaleString("vi-VN")} đ`;
}

// Định dạng ngày tạo dịch vụ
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

function AdminServices() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState("");

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [processingId, setProcessingId] = useState("");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");

  // Lấy danh sách tất cả dịch vụ
  const fetchServices = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);

      setError("");

      const response = await api.get("/admin/services");

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể tải danh sách dịch vụ."
        );
      }

      setServices(response.data.services || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể tải danh sách dịch vụ."
      );
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  // Thống kê dịch vụ
  const statistics = useMemo(() => {
    return services.reduce(
      (result, service) => {
        result.total += 1;

        if (service.isActive) {
          result.active += 1;
        } else {
          result.inactive += 1;
        }

        return result;
      },
      {
        total: 0,
        active: 0,
        inactive: 0,
      }
    );
  }, [services]);

  // Sắp xếp mới nhất trước và lọc dịch vụ
  const filteredServices = useMemo(() => {
    const keyword = searchTerm.trim().toLocaleLowerCase("vi");

    return [...services]
      .sort((a, b) => {
        return (
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
        );
      })
      .filter((service) => {
        const searchableText = [
          service.serviceName,
          service.description,
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase("vi");

        const matchesSearch =
          !keyword || searchableText.includes(keyword);

        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "active" && service.isActive) ||
          (statusFilter === "inactive" && !service.isActive);

        return matchesSearch && matchesStatus;
      });
  }, [services, searchTerm, statusFilter]);

  // Mở biểu mẫu thêm dịch vụ
  const handleOpenCreate = () => {
    setEditingId("");
    setFormData(INITIAL_FORM);
    setFormError("");
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // Mở biểu mẫu chỉnh sửa dịch vụ
  const handleEdit = (service) => {
    setEditingId(service.id);

    setFormData({
      serviceName: service.serviceName || "",
      description: service.description || "",
      price: String(service.price ?? ""),
      duration: String(service.duration ?? ""),
    });

    setFormError("");
    setError("");
    setSuccess("");
    setShowForm(true);
  };

  // Đóng biểu mẫu
  const handleCloseForm = () => {
    if (submitting) return;

    setShowForm(false);
    setEditingId("");
    setFormData(INITIAL_FORM);
    setFormError("");
  };

  // Cập nhật dữ liệu biểu mẫu
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setFormError("");
  };

  // Kiểm tra dữ liệu trước khi gửi
  const validateForm = () => {
    if (!formData.serviceName.trim()) {
      return "Vui lòng nhập tên dịch vụ.";
    }

    if (formData.price.trim() === "") {
      return "Vui lòng nhập giá dịch vụ.";
    }

    const price = Number(formData.price);

    if (!Number.isFinite(price) || price < 0) {
      return "Giá dịch vụ phải là số hợp lệ và không được âm.";
    }

    if (formData.duration.trim() === "") {
      return "Vui lòng nhập thời lượng dịch vụ.";
    }

    const duration = Number(formData.duration);

    if (
      !Number.isInteger(duration) ||
      duration < 1
    ) {
      return "Thời lượng phải là số nguyên lớn hơn 0.";
    }

    return "";
  };

  // Thêm hoặc cập nhật dịch vụ
  const handleSubmit = async (event) => {
    event.preventDefault();

    const validationError = validateForm();

    if (validationError) {
      setFormError(validationError);
      return;
    }

    const payload = {
      serviceName: formData.serviceName.trim(),
      description: formData.description.trim(),
      price: Number(formData.price),
      duration: Number(formData.duration),
    };

    try {
      setSubmitting(true);
      setFormError("");
      setError("");
      setSuccess("");

      let response;

      if (editingId) {
        // Cập nhật dịch vụ hiện có
        response = await api.patch(
          `/admin/services/${editingId}`,
          payload
        );
      } else {
        // Tạo dịch vụ mới
        response = await api.post("/admin/services", payload);
      }

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể lưu thông tin dịch vụ."
        );
      }

      setSuccess(
        response.data.message ||
          (editingId
            ? "Cập nhật dịch vụ thành công."
            : "Thêm dịch vụ thành công.")
      );

      setShowForm(false);
      setEditingId("");
      setFormData(INITIAL_FORM);

      await fetchServices(false);
    } catch (err) {
      setFormError(
        err.response?.data?.message ||
          err.message ||
          "Không thể lưu thông tin dịch vụ."
      );
    } finally {
      setSubmitting(false);
    }
  };


  // Xóa dịch vụ theo cơ chế xóa mềm
  const handleDeleteService = async (service) => {
    const confirmed = window.confirm(
      `Bạn có chắc chắn muốn xóa dịch vụ "${service.serviceName}"?\n\n` +
        "Dịch vụ sẽ không còn xuất hiện trong danh sách đặt lịch của bệnh nhân. " +
        "Dữ liệu vẫn được lưu để bảo toàn lịch sử khám trước đây."
    );

    if (!confirmed) return;

    try {
      setProcessingId(service.id);
      setError("");
      setSuccess("");

      const response = await api.delete(
        `/admin/services/${service.id}`
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Không thể xóa dịch vụ."
        );
      }

      setSuccess(response.data.message || "Đã xóa dịch vụ thành công.");

      await fetchServices(false);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Không thể xóa dịch vụ."
      );
    } finally {
      setProcessingId("");
    }
  };

  // Xóa từ khóa và bộ lọc
  const handleClearFilters = () => {
    setSearchTerm("");
    setStatusFilter("all");
  };

  return (
    <main className="admin-services-page">
      {/* TIÊU ĐỀ */}
      <header className="admin-services-header">
        <div>
          <span className="admin-services-eyebrow">
            QUẢN TRỊ DANH MỤC
          </span>

          <h2>Quản lý dịch vụ</h2>

          <p>
            Quản lý danh mục dịch vụ, bảng giá và thời lượng khám nha khoa.
          </p>
        </div>

        <button
          type="button"
          className="admin-service-create-button"
          onClick={handleOpenCreate}
        >
          <span aria-hidden="true">+</span>
          Thêm dịch vụ
        </button>
      </header>

      {/* THỐNG KÊ */}
      <section className="admin-services-overview">
        <article className="admin-service-overview-card">
          <div className="admin-service-overview-icon total">🦷</div>

          <div>
            <span>Tổng số dịch vụ</span>
            <strong>{statistics.total}</strong>
          </div>
        </article>

        <article className="admin-service-overview-card">
          <div className="admin-service-overview-icon active">✓</div>

          <div>
            <span>Đang hoạt động</span>
            <strong>{statistics.active}</strong>
          </div>
        </article>

        <article className="admin-service-overview-card">
          <div className="admin-service-overview-icon inactive">Ⅱ</div>

          <div>
            <span>Ngừng hoạt động</span>
            <strong>{statistics.inactive}</strong>
          </div>
        </article>
      </section>

      {/* THÔNG BÁO */}
      {error && (
        <div className="admin-services-alert error" role="alert">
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
        <div className="admin-services-alert success" role="status">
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

      {/* FORM THÊM / SỬA */}
      {showForm && (
        <section className="admin-service-form-section">
          <div className="admin-service-form-heading">
            <div>
              <span>
                {editingId ? "CHỈNH SỬA DANH MỤC" : "TẠO DANH MỤC MỚI"}
              </span>

              <h3>
                {editingId ? "Cập nhật dịch vụ" : "Thêm dịch vụ mới"}
              </h3>

              <p>
                Nhập đầy đủ thông tin dịch vụ, giá và thời lượng dự kiến.
              </p>
            </div>

            <button
              type="button"
              className="admin-service-form-close"
              onClick={handleCloseForm}
              disabled={submitting}
              aria-label="Đóng biểu mẫu"
            >
              ×
            </button>
          </div>

          <form
            className="admin-service-form"
            onSubmit={handleSubmit}
          >
            <div className="admin-service-form-grid">
              <div className="admin-service-form-group">
                <label htmlFor="serviceName">
                  Tên dịch vụ <span>*</span>
                </label>

                <input
                  id="serviceName"
                  type="text"
                  name="serviceName"
                  value={formData.serviceName}
                  onChange={handleChange}
                  placeholder="Ví dụ: Lấy cao răng"
                  maxLength={120}
                  required
                />
              </div>

              <div className="admin-service-form-group">
                <label htmlFor="price">
                  Giá dịch vụ (VNĐ) <span>*</span>
                </label>

                <input
                  id="price"
                  type="number"
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  placeholder="Nhập giá dịch vụ"
                  min="0"
                  step="1"
                  required
                />

                <small>Giá không được âm.</small>
              </div>

              <div className="admin-service-form-group">
                <label htmlFor="duration">
                  Thời lượng (phút) <span>*</span>
                </label>

                <input
                  id="duration"
                  type="number"
                  name="duration"
                  value={formData.duration}
                  onChange={handleChange}
                  placeholder="Ví dụ: 30"
                  min="1"
                  step="1"
                  required
                />

                <small>Thời lượng phải là số nguyên lớn hơn 0.</small>
              </div>

              <div className="admin-service-form-group full">
                <label htmlFor="description">
                  Mô tả dịch vụ
                </label>

                <textarea
                  id="description"
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  placeholder="Nhập mô tả và thông tin cần thiết về dịch vụ..."
                  rows="4"
                  maxLength={1000}
                />

                <small>
                  {formData.description.length}/1000 ký tự
                </small>
              </div>
            </div>

            {formError && (
              <div className="admin-services-alert error" role="alert">
                {formError}
              </div>
            )}

            <div className="admin-service-form-actions">
              <button
                type="button"
                className="admin-service-cancel-button"
                onClick={handleCloseForm}
                disabled={submitting}
              >
                Hủy
              </button>

              <button
                type="submit"
                className="admin-service-submit-button"
                disabled={submitting}
              >
                {submitting
                  ? "Đang lưu..."
                  : editingId
                    ? "Lưu thay đổi"
                    : "Thêm dịch vụ"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* DANH SÁCH DỊCH VỤ */}
      <section className="admin-services-section">
        <div className="admin-services-section-heading">
          <div>
            <span>DANH MỤC PHÒNG KHÁM</span>
            <h3>Danh sách dịch vụ</h3>
            <p>
              Tra cứu, cập nhật và quản lý trạng thái các dịch vụ hiện có.
            </p>
          </div>

          <button
            type="button"
            className="admin-services-refresh-button"
            onClick={() => fetchServices()}
            disabled={loading}
          >
            <span aria-hidden="true">↻</span>
            Làm mới
          </button>
        </div>

        {/* TÌM KIẾM VÀ LỌC */}
        <div className="admin-services-toolbar">
          <div className="admin-service-search">
            <span aria-hidden="true">⌕</span>

            <input
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Tìm theo tên hoặc mô tả dịch vụ..."
              aria-label="Tìm kiếm dịch vụ"
            />

            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Xóa nội dung tìm kiếm"
              >
                ×
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            aria-label="Lọc theo trạng thái dịch vụ"
          >
            {STATUS_FILTERS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          {(searchTerm || statusFilter !== "all") && (
            <button
              type="button"
              className="admin-service-clear-filter"
              onClick={handleClearFilters}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>

        {loading ? (
          <div className="admin-services-feedback">
            <span>◷</span>
            Đang tải danh sách dịch vụ...
          </div>
        ) : services.length === 0 ? (
          <div className="admin-services-empty">
            <span>🦷</span>
            <h3>Chưa có dịch vụ nào</h3>
            <p>
              Nhấn nút Thêm dịch vụ để tạo danh mục dịch vụ mới.
            </p>

            <button type="button" onClick={handleOpenCreate}>
              + Thêm dịch vụ
            </button>
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="admin-services-empty">
            <span>⌕</span>
            <h3>Không tìm thấy dịch vụ phù hợp</h3>
            <p>
              Hãy thay đổi từ khóa hoặc trạng thái lọc.
            </p>

            <button type="button" onClick={handleClearFilters}>
              Hiển thị tất cả dịch vụ
            </button>
          </div>
        ) : (
          <>
            <div className="admin-services-result-count">
              Hiển thị <strong>{filteredServices.length}</strong> trên{" "}
              <strong>{services.length}</strong> dịch vụ
            </div>

            <div className="admin-services-grid">
              {filteredServices.map((service) => {
                const isProcessing = processingId === service.id;

                return (
                  <article
                    className={`admin-service-card ${
                      service.isActive ? "active" : "inactive"
                    }`}
                    key={service.id}
                  >
                    <div className="admin-service-card-top">
                      <div className="admin-service-card-icon">
                        🦷
                      </div>

                      <span
                        className={`admin-service-status ${
                          service.isActive ? "active" : "inactive"
                        }`}
                      >
                        {service.isActive
                          ? "Đang hoạt động"
                          : "Ngừng hoạt động"}
                      </span>
                    </div>

                    <h4>{service.serviceName}</h4>

                    <p className="admin-service-card-description">
                      {service.description || "Chưa có mô tả dịch vụ."}
                    </p>

                    <div className="admin-service-card-details">
                      <div>
                        <span>Giá dịch vụ</span>
                        <strong className="admin-service-card-price">
                          {formatCurrency(service.price)}
                        </strong>
                      </div>

                      <div>
                        <span>Thời lượng</span>
                        <strong>{service.duration} phút</strong>
                      </div>
                    </div>

                    <div className="admin-service-card-meta">
                      <span>Ngày tạo</span>
                      <strong>{formatDate(service.createdAt)}</strong>
                    </div>

                    
                    <div className="admin-service-actions">
                      <button
                        type="button"
                        className="admin-service-edit-button"
                        onClick={() => handleEdit(service)}
                        disabled={isProcessing || submitting}
                      >
                        Sửa thông tin
                      </button>

                      {service.isActive ? (
                        <button
                          type="button"
                          className="admin-service-delete-button"
                          onClick={() => handleDeleteService(service)}
                          disabled={isProcessing}
                        >
                          {isProcessing ? "Đang xóa..." : "Xóa dịch vụ"}
                        </button>
                      ) : (
                        <span className="admin-service-deleted-label">
                          Đã ngừng cung cấp
                        </span>
                      )}
                    </div>

                  </article>
                );
              })}
            </div>
          </>
        )}
      </section>
    </main>
  );
}

export default AdminServices;
