
function Footer() {
  return (
    <footer className="footer" id="contact">
      <div className="container footer-grid">
        <div className="footer-about">
          <a href="#home" className="brand footer-brand">
            <span className="brand-icon">✚</span>
            <span>NhaKhoa<span className="brand-highlight">+</span></span>
          </a>

          <p>
            Hệ thống hỗ trợ tra cứu dịch vụ, thông tin bác sĩ
            và đặt lịch khám nha khoa trực tuyến.
          </p>
        </div>

        <div className="footer-column">
          <h3>Liên kết</h3>
          <a href="#home">Trang chủ</a>
          <a href="#services">Dịch vụ</a>
          <a href="#benefits">Giới thiệu</a>
        </div>

        <div className="footer-column">
          <h3>Hỗ trợ</h3>
          <a href="#booking">Đặt lịch khám</a>
          <a href="#login">Đăng nhập</a>
          <a href="#contact">Liên hệ</a>
        </div>

        <div className="footer-column">
          <h3>Thông tin liên hệ</h3>
          <p>Hệ thống phòng khám nha khoa</p>
          <p>Hotline: Đang cập nhật</p>
          <p>Email: Đang cập nhật</p>
        </div>
      </div>

      <div className="container footer-bottom">
        © 2026 NhaKhoa+. All rights reserved.
      </div>
    </footer>
  );
}

export default Footer;
