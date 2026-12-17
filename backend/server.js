const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db.js");
const authRoutes = require("./routes/authRoutes.js");
const serviceRoutes = require("./routes/serviceRoutes.js");
const doctorRoutes = require("./routes/doctorRoutes.js");
const availabilityRoutes = require("./routes/availabilityRoutes.js");
const timeSlotRoutes = require("./routes/timeSlotRoutes.js");
const appointmentRoutes = require("./routes/appointmentRoutes.js");
const paymentRoutes = require("./routes/paymentRoutes.js");
const adminRoutes = require("./routes/adminRoutes.js");
const notificationRoutes = require("./routes/notificationRoutes.js");
const doctorScheduleRoutes = require("./routes/doctorScheduleRoutes.js");
const medicalRecordRoutes = require("./routes/medicalRecordRoutes.js");
const reviewRoutes = require("./routes/reviewRoutes.js");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// API kiểm tra Server
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Dental Clinic API is running!",
  });
});

// Kết nối nhóm API Auth
app.use("/api/auth", authRoutes);

// Kết nối nhóm API Services
app.use("/api/services", serviceRoutes);

// Kết nối nhóm API Doctors
app.use("/api/doctors", doctorRoutes);

// Kết nối API tra cứu lịch bác sĩ
app.use("/api/availability", availabilityRoutes);

// Kết nối API giữ chỗ khung giờ
app.use("/api/time-slots", timeSlotRoutes);

// Kết nối API lịch hẹn
app.use("/api/appointments", appointmentRoutes);

// Kết nối API Payments
app.use("/api", paymentRoutes);

// Kết nối nhóm API Admin
app.use("/api/admin", adminRoutes);

// Kết nối nhóm API Notifications
app.use("/api/notifications", notificationRoutes);

// Kết nối nhóm API lịch làm việc bác sĩ
app.use("/api/doctor-schedules", doctorScheduleRoutes);

// Kết nối nhóm API hồ sơ bệnh án
app.use("/api/medical-records", medicalRecordRoutes);

// Kết nối nhóm API đánh giá dịch vụ
app.use("/api/reviews", reviewRoutes);

// Kết nối Database và khởi chạy Server
const startServer = async () => {
  try {
    // 1. Kết nối MongoDB
    await connectDB();

    // 2. Khởi chạy Server
    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server is running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.log("Không thể khởi động Server:", error.message);
    process.exit(1);
  }
};

// Chạy Server
startServer();
