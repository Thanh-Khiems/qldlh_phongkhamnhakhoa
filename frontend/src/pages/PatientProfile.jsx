
import { useEffect, useState } from "react";
import api from "../services/api";
import "./PatientProfile.css";

// Chuyển ngày sinh sang định dạng YYYY-MM-DD cho input date
const formatDateInput = (date) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  return [
    parsedDate.getUTCFullYear(),
    String(parsedDate.getUTCMonth() + 1).padStart(2, "0"),
    String(parsedDate.getUTCDate()).padStart(2, "0"),
  ].join("-");
};

// Lấy 5 trường được phép chỉnh sửa
const createFormData = (profile) => ({
  fullName: profile?.fullName || "",
  phone: profile?.phone || "",
  dateOfBirth: formatDateInput(profile?.dateOfBirth),
  gender: profile?.gender || "",
  address: profile?.address || "",
});

function PatientProfile() {
  const [profile, setProfile] = useState(null);
  const [formData, setFormData] = useState(createFormData(null));

  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Lấy thông tin cá nhân từ Backend
  const fetchProfile = async () => {
    try {
      setError("");

      const response = await api.get("/auth/me");

      if (response.data.success) {
        const user = response.data.user;

        setProfile(user);
        setFormData(createFormData(user));
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể tải thông tin cá nhân."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  // Cập nhật dữ liệu khi nhập
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  // Bắt đầu chỉnh sửa
  const handleEdit = () => {
    setFormData(createFormData(profile));
    setEditing(true);
    setError("");
    setSuccess("");
  };

  // Hủy chỉnh sửa và khôi phục dữ liệu ban đầu
  const handleCancel = () => {
    setFormData(createFormData(profile));
    setEditing(false);
    setError("");
  };

  // Lưu thông tin cá nhân
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      // Chỉ gửi những trường bệnh nhân được phép chỉnh sửa
      const payload = {
        fullName: formData.fullName.trim(),
        phone: formData.phone.trim(),
        dateOfBirth: formData.dateOfBirth || null,
        gender: formData.gender,
        address: formData.address.trim(),
      };

      const response = await api.patch("/auth/me", payload);

      if (response.data.success) {
        const updatedProfile = response.data.user;

        // Cập nhật dữ liệu trên trang
        setProfile(updatedProfile);
        setFormData(createFormData(updatedProfile));
        setEditing(false);

        // Cập nhật thông tin tài khoản trong localStorage
        let currentUser = {};

        try {
          currentUser = JSON.parse(
            localStorage.getItem("user") || "{}"
          );
        } catch {
          currentUser = {};
        }

        const updatedUser = {
          ...currentUser,
          ...updatedProfile,
        };

        localStorage.setItem(
          "user",
          JSON.stringify(updatedUser)
        );

        // Thông báo cho Header cập nhật họ tên ngay lập tức
        window.dispatchEvent(
          new CustomEvent("userUpdated", {
            detail: updatedUser,
          })
        );

        setSuccess(
          response.data.message ||
            "Cập nhật thông tin cá nhân thành công."
        );
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể cập nhật thông tin cá nhân."
      );
    } finally {
      setSaving(false);
    }
  };

  // Hiển thị thông tin chưa được cập nhật
  const displayValue = (value) => {
    return value ? value : "Chưa cập nhật";
  };

  // Định dạng ngày sinh
  const formatDate = (date) => {
    if (!date) return "Chưa cập nhật";

    return new Date(date).toLocaleDateString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  // Ngày hiện tại để giới hạn ngày sinh
  const today = (() => {
    const date = new Date();

    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
  })();

  return (
    <div className="patient-profile-page">
      {/* Tiêu đề trang */}
      <header className="patient-profile-header">
        <div>
          <h2>Thông tin cá nhân</h2>
          <p>
            Quản lý và cập nhật thông tin hồ sơ của bạn.
          </p>
        </div>

        <div className="patient-profile-header-actions">
          <div className="patient-profile-avatar">
            {profile?.fullName?.charAt(0).toUpperCase() || "P"}
          </div>

          {!loading && profile && !editing && (
            <button
              type="button"
              className="patient-profile-edit-button"
              onClick={handleEdit}
            >
              ✎ Chỉnh sửa thông tin
            </button>
          )}
        </div>
      </header>

      {loading && (
        <div className="patient-profile-feedback">
          Đang tải thông tin cá nhân...
        </div>
      )}

      {error && (
        <div className="patient-profile-alert error">
          <span>{error}</span>

          <button type="button" onClick={fetchProfile}>
            Thử lại
          </button>
        </div>
      )}

      {success && (
        <div className="patient-profile-alert success">
          {success}
        </div>
      )}

      {!loading && profile && (
        <>
          {/* Thông tin tài khoản */}
          <section className="patient-profile-section">
            <div className="patient-profile-section-heading">
              <div className="patient-profile-section-icon">
                👤
              </div>

              <div>
                <h3>Thông tin tài khoản</h3>
                <p>Thông tin đăng nhập hệ thống.</p>
              </div>
            </div>

            <div className="patient-profile-info-grid">
              <div className="patient-profile-info-item">
                <span>Địa chỉ email</span>
                <strong>{displayValue(profile.email)}</strong>
              </div>

              <div className="patient-profile-info-item">
                <span>Vai trò tài khoản</span>
                <strong>Bệnh nhân</strong>
              </div>
            </div>
          </section>

          {/* Thông tin cá nhân */}
          <section className="patient-profile-section">
            <div className="patient-profile-section-heading">
              <div className="patient-profile-section-icon">
                📋
              </div>

              <div>
                <h3>Thông tin cá nhân</h3>
                <p>
                  Thông tin cá nhân đã đăng ký tại NhaKhoa+.
                </p>
              </div>
            </div>

            {editing ? (
              <form
                className="patient-profile-edit-form"
                onSubmit={handleSubmit}
              >
                <div className="patient-profile-form-grid">
                  <div className="patient-profile-form-group">
                    <label htmlFor="profile-fullName">
                      Họ và tên *
                    </label>

                    <input
                      id="profile-fullName"
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      placeholder="Nhập họ và tên"
                      maxLength={100}
                      required
                    />
                  </div>

                  <div className="patient-profile-form-group">
                    <label htmlFor="profile-phone">
                      Số điện thoại *
                    </label>

                    <input
                      id="profile-phone"
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="Nhập số điện thoại"
                      required
                    />
                  </div>

                  <div className="patient-profile-form-group">
                    <label htmlFor="profile-dateOfBirth">
                      Ngày sinh
                    </label>

                    <input
                      id="profile-dateOfBirth"
                      type="date"
                      name="dateOfBirth"
                      value={formData.dateOfBirth}
                      onChange={handleChange}
                      max={today}
                    />
                  </div>

                  <div className="patient-profile-form-group">
                    <label htmlFor="profile-gender">
                      Giới tính
                    </label>

                    <select
                      id="profile-gender"
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                    >
                      <option value="">Chọn giới tính</option>
                      <option value="Nam">Nam</option>
                      <option value="Nữ">Nữ</option>
                      <option value="Khác">Khác</option>
                    </select>
                  </div>

                  <div className="patient-profile-form-group full">
                    <label htmlFor="profile-address">
                      Địa chỉ
                    </label>

                    <input
                      id="profile-address"
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleChange}
                      placeholder="Nhập địa chỉ của bạn"
                      maxLength={250}
                    />
                  </div>
                </div>

                <div className="patient-profile-form-actions">
                  <button
                    type="button"
                    className="patient-profile-cancel-button"
                    onClick={handleCancel}
                    disabled={saving}
                  >
                    Hủy
                  </button>

                  <button
                    type="submit"
                    className="patient-profile-save-button"
                    disabled={saving}
                  >
                    {saving
                      ? "Đang lưu..."
                      : "Lưu thay đổi"}
                  </button>
                </div>
              </form>
            ) : (
              <div className="patient-profile-info-grid">
                <div className="patient-profile-info-item">
                  <span>Họ và tên</span>
                  <strong>
                    {displayValue(profile.fullName)}
                  </strong>
                </div>

                <div className="patient-profile-info-item">
                  <span>Số điện thoại</span>
                  <strong>
                    {displayValue(profile.phone)}
                  </strong>
                </div>

                <div className="patient-profile-info-item">
                  <span>Ngày sinh</span>
                  <strong>
                    {formatDate(profile.dateOfBirth)}
                  </strong>
                </div>

                <div className="patient-profile-info-item">
                  <span>Giới tính</span>
                  <strong>
                    {displayValue(profile.gender)}
                  </strong>
                </div>

                <div className="patient-profile-info-item patient-profile-full">
                  <span>Địa chỉ</span>
                  <strong>
                    {displayValue(profile.address)}
                  </strong>
                </div>
              </div>
            )}
          </section>

          {/* Thông tin sức khỏe */}
          <section className="patient-profile-section">
            <div className="patient-profile-section-heading">
              <div className="patient-profile-section-icon">
                🩺
              </div>

              <div>
                <h3>Thông tin sức khỏe</h3>
                <p>
                  Ghi chú tiền sử bệnh được lưu trong hồ sơ.
                </p>
              </div>
            </div>

            <div className="patient-profile-medical-note">
              {profile.medicalNote?.trim()
                ? profile.medicalNote
                : "Chưa có thông tin tiền sử bệnh được ghi nhận."}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default PatientProfile;
