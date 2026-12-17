
import { useEffect, useState } from "react";
import api from "../services/api";

const formatPrice = (price) => {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(Number(price));
};

// Lấy chữ cái đầu từ tên bác sĩ để làm avatar
const getDoctorInitials = (fullName) => {
  return (fullName || "Bác sĩ")
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
};

function Home() {
  const [services, setServices] = useState([]);
  const [doctors, setDoctors] = useState([]);

  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  const [serviceError, setServiceError] = useState("");
  const [doctorError, setDoctorError] = useState("");

  // Lấy danh sách dịch vụ
  useEffect(() => {
    const fetchServices = async () => {
      try {
        const response = await api.get("/services");

        if (!response.data.success) {
          throw new Error("Không thể tải danh sách dịch vụ");
        }

        setServices(response.data.services || []);
      } catch (error) {
        console.error("Get services error:", error);

        setServiceError(
          error.response?.data?.message ||
          "Không thể tải danh sách dịch vụ. Vui lòng thử lại."
        );
      } finally {
        setLoadingServices(false);
      }
    };

    fetchServices();
  }, []);

  // Lấy danh sách bác sĩ
  useEffect(() => {
    const fetchDoctors = async () => {
      try {
        const response = await api.get("/doctors");

        if (!response.data.success) {
          throw new Error("Không thể tải danh sách bác sĩ");
        }

        setDoctors(response.data.doctors || []);
      } catch (error) {
        console.error("Get doctors error:", error);

        setDoctorError(
          error.response?.data?.message ||
          "Không thể tải danh sách bác sĩ. Vui lòng thử lại."
        );
      } finally {
        setLoadingDoctors(false);
      }
    };

    fetchDoctors();
  }, []);

    // Xác định đường dẫn đặt lịch theo tài khoản hiện tại
  const getBookingPath = () => {
    try {
      const token = localStorage.getItem("token");
      const user = JSON.parse(localStorage.getItem("user") || "null");

      if (!token) return "/login";

      const role = user?.role?.toLowerCase();

      if (role === "patient") return "/booking";
      if (role === "doctor") return "/doctor";
      if (role === "admin") return "/admin";

      return "/login";
    } catch {
      return "/login";
    }
  };

  const bookingPath = getBookingPath();

  return (
    <main>
      {/* HERO */}
      <section className="hero" id="home">
        <div className="container hero-grid">
          <div className="hero-content">
            <span className="eyebrow">CHĂM SÓC NỤ CƯỜI CỦA BẠN</span>

            <h1>
              Nụ cười khỏe mạnh,
              <span> khởi đầu từ hôm nay.</span>
            </h1>

            <p>
              Đặt lịch khám nha khoa dễ dàng, lựa chọn bác sĩ phù hợp
              và chủ động thời gian chăm sóc sức khỏe răng miệng.
            </p>

            <div className="hero-actions">
              <a href={bookingPath} className="btn btn-primary">
                Đặt lịch khám ngay ↗
              </a>

              <a href="#services" className="btn btn-outline">
                Khám phá dịch vụ
              </a>
            </div>

            <div className="hero-note">
              <span className="note-check">✓</span>
              Đặt lịch trực tuyến nhanh chóng và tiện lợi
            </div>
          </div>

          <div className="hero-visual">
            <div className="visual-decoration decoration-one"></div>
            <div className="visual-decoration decoration-two"></div>

            <div className="tooth-card">
              <span className="tooth-icon">🦷</span>
              <h3>Chăm sóc nụ cười</h3>

              <p>
                Đồng hành cùng bạn trên hành trình chăm sóc răng miệng.
              </p>

              <div className="tooth-card-bottom">
                <span>Chuyên nghiệp</span>
                <span>·</span>
                <span>Tận tâm</span>
              </div>
            </div>

            <div className="floating-badge">
              <span>✦</span>
              Chăm sóc tận tâm
            </div>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="benefits" id="benefits">
        <div className="container benefits-grid">
          <div className="benefit-item">
            <span className="benefit-icon">📅</span>
            <div>
              <h3>Đặt lịch dễ dàng</h3>
              <p>Chủ động chọn thời gian khám.</p>
            </div>
          </div>

          <div className="benefit-item">
            <span className="benefit-icon">👨‍⚕️</span>
            <div>
              <h3>Đội ngũ bác sĩ</h3>
              <p>Tra cứu thông tin bác sĩ thuận tiện.</p>
            </div>
          </div>

          <div className="benefit-item">
            <span className="benefit-icon">💙</span>
            <div>
              <h3>Chăm sóc tận tâm</h3>
              <p>Đồng hành cùng sức khỏe của bạn.</p>
            </div>
          </div>
        </div>
      </section>

      {/* SERVICES */}
      <section className="services-section" id="services">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">DỊCH VỤ NHA KHOA</span>
            <h2>Chăm sóc nụ cười toàn diện</h2>

            <p>
              Tìm hiểu các dịch vụ nha khoa và lựa chọn dịch vụ phù hợp
              với nhu cầu của bạn.
            </p>
          </div>

          <div className="service-grid">
            {loadingServices ? (
              <p className="service-status">
                Đang tải danh sách dịch vụ...
              </p>
            ) : serviceError ? (
              <p className="service-status service-error">
                {serviceError}
              </p>
            ) : services.length === 0 ? (
              <p className="service-status">
                Hiện chưa có dịch vụ nào đang hoạt động.
              </p>
            ) : (
              services.map((service) => (
                <article className="service-card" key={service.id}>
                  <div className="service-icon">🦷</div>

                  <h3>{service.serviceName}</h3>

                  <p>
                    {service.description ||
                      "Thông tin dịch vụ đang được cập nhật."}
                  </p>

                  <div className="service-meta">
                    <span>{formatPrice(service.price)}</span>
                    <span>{service.duration} phút</span>
                  </div>

                  <a href={bookingPath} className="service-link">
                    Đặt lịch khám ↗
                  </a>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* DOCTORS */}
      <section className="doctors-section" id="doctors">
        <div className="container">
          <div className="section-heading">
            <span className="eyebrow">ĐỘI NGŨ CHUYÊN MÔN</span>
            <h2>Đội ngũ bác sĩ của chúng tôi</h2>

            <p>
              Tìm hiểu thông tin và chuyên môn của các bác sĩ
              đang làm việc tại phòng khám.
            </p>
          </div>

          <div className="doctor-grid">
            {loadingDoctors ? (
              <p className="service-status">
                Đang tải danh sách bác sĩ...
              </p>
            ) : doctorError ? (
              <p className="service-status service-error">
                {doctorError}
              </p>
            ) : doctors.length === 0 ? (
              <p className="service-status">
                Hiện chưa có bác sĩ đang hoạt động.
              </p>
            ) : (
              doctors.map((doctor) => (
                <article className="doctor-card" key={doctor.id}>
                  <div className="doctor-avatar">
                    {getDoctorInitials(doctor.fullName)}
                  </div>

                  <div className="doctor-info">
                    <h3>{doctor.fullName}</h3>

                    <p className="doctor-specialization">
                      {doctor.specialization ||
                        "Chuyên môn đang cập nhật"}
                    </p>

                    {doctor.qualification && (
                      <p className="doctor-qualification">
                        {doctor.qualification}
                      </p>
                    )}

                    <p className="doctor-experience">
                      {doctor.experienceYears > 0
                        ? `${doctor.experienceYears} năm kinh nghiệm`
                        : "Kinh nghiệm đang cập nhật"}
                    </p>
                  </div>

                  <a href={bookingPath} className="doctor-booking-link">
                    Đặt lịch khám ↗
                  </a>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* BOOKING BANNER */}
      <section className="booking-banner" id="booking">
        <div className="container booking-content">
          <div>
            <span className="eyebrow">BẮT ĐẦU NGAY HÔM NAY</span>

            <h2>Sẵn sàng chăm sóc nụ cười của bạn?</h2>

            <p>
              Chủ động đặt lịch và lựa chọn thời gian khám phù hợp.
            </p>
          </div>

          <a href={bookingPath} className="btn btn-light">
            Đặt lịch ngay ↗
          </a>
        </div>
      </section>
    </main>
  );
}

export default Home;
