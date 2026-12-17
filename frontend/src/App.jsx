
import { Routes, Route, Navigate } from "react-router-dom";

import Header from "./components/Header";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleDashboard from "./pages/RoleDashboard";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ChangePassword from "./pages/ChangePassword";

import PatientLayout from "./layouts/PatientLayout";
import PatientDashboard from "./pages/PatientDashboard";
import PatientProfile from "./pages/PatientProfile";
import Booking from "./pages/Booking";
import Payment from "./pages/Payment";
import MyAppointments from "./pages/MyAppointments";
import MedicalRecords from "./pages/MedicalRecords";
import MyReviews from "./pages/MyReviews";
import Notifications from "./pages/Notifications";

import AdminLayout from "./layouts/AdminLayout";
import AdminDashboard from "./pages/AdminDashboard";
import AdminCancellationRequests from "./pages/AdminCancellationRequests";
import AdminWorkScheduleRequests from "./pages/AdminWorkScheduleRequests";
import AdminNotifications from "./pages/AdminNotifications";
import AdminAccounts from "./pages/AdminAccounts";
import AdminServices from "./pages/AdminServices";

import AdminDoctorSchedules from "./pages/AdminDoctorSchedules";

import DoctorLayout from "./layouts/DoctorLayout";
import DoctorDashboard from "./pages/DoctorDashboard";
import DoctorProfile from "./pages/DoctorProfile";
import DoctorSchedules from "./pages/DoctorSchedules";
import DoctorScheduleRequests from "./pages/DoctorScheduleRequests";
import DoctorAppointments from "./pages/DoctorAppointments";
import DoctorNotifications from "./pages/DoctorNotifications";

import "./App.css";

// Trang chủ dành cho khách truy cập
function HomePage() {
  return (
    <>
      <Header />
      <Home />
      <Footer />
    </>
  );
}

function App() {
  return (
    <Routes>
      {/* Trang công khai */}
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />

      {/* Các trang dành cho bệnh nhân dùng chung PatientLayout */}
      <Route
        element={
          <ProtectedRoute allowedRole="patient">
            <PatientLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/patient" element={<PatientDashboard />} />
        <Route path="/patient/profile" element={<PatientProfile />} />
        <Route path="/booking" element={<Booking />} />
        <Route path="/payment/:appointmentId" element={<Payment />} />
        <Route path="/patient/appointments" element={<MyAppointments />} />
        <Route path="/patient/medical-records" element={<MedicalRecords />} />
        <Route path="/patient/reviews" element={<MyReviews />} />
        <Route path="/patient/notifications" element={<Notifications />} />
        <Route
          path="/patient/change-password"
          element={<ChangePassword />}
        />
      </Route>

      {/* Khu vực bác sĩ */}
      <Route
        path="/doctor"
        element={
          <ProtectedRoute allowedRole="doctor">
            <DoctorLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DoctorDashboard />} />
        <Route path="profile" element={<DoctorProfile />} />
        <Route path="schedules" element={<DoctorSchedules />} />
        <Route
          path="schedule-requests"
          element={<DoctorScheduleRequests />}
        />
        <Route path="appointments" element={<DoctorAppointments />} />
        <Route path="notifications" element={<DoctorNotifications />} />
        <Route
          path="change-password"
          element={<ChangePassword />}
        />
      </Route>

      {/* Khu vực quản trị viên */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRole="admin">
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />

        <Route path="accounts" element={<AdminAccounts />} />
        <Route path="notifications" element={<AdminNotifications />} />
        <Route path="services" element={<AdminServices />} />
        <Route
          path="doctor-schedules"
          element={<AdminDoctorSchedules />}
        />

        <Route
          path="cancellation-requests"
          element={<AdminCancellationRequests />}
        />

        <Route
          path="work-schedule-requests"
          element={<AdminWorkScheduleRequests />}
        />

        <Route
          path="change-password"
          element={<ChangePassword />}
        />
      </Route>

      {/* Trang không tồn tại */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
