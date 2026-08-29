import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import ErrorBoundary from './components/ErrorBoundary';

// Layout
import DashboardLayout from './components/Layout/DashboardLayout';

// Pages
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminCrudPage from './pages/admin/AdminCrudPage';
import AdminAttendancePage from './pages/admin/AdminAttendancePage';
import AuditLogsPage from './pages/admin/AuditLogsPage';
import SettingsPage from './pages/admin/SettingsPage';
import ReportsPage from './pages/reports/ReportsPage';
import FacultyDashboard from './pages/faculty/FacultyDashboard';
import FacultyHistoryPage from './pages/faculty/FacultyHistoryPage';
import StartAttendancePage from './pages/faculty/StartAttendancePage';
import LiveAttendancePage from './pages/faculty/LiveAttendancePage';
import StudentDashboard from './pages/student/StudentDashboard';
import StudentHistoryPage from './pages/student/StudentHistoryPage';
import MarkAttendancePage from './pages/student/MarkAttendancePage';
import HodDashboard from './pages/hod/HodDashboard';

// Protected Route component
function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: string[];
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // Redirect to appropriate dashboard
    const routes: Record<string, string> = {
      ADMIN: '/admin',
      HOD: '/hod',
      FACULTY: '/faculty',
      STUDENT: '/student',
    };
    return <Navigate to={routes[user.role] || '/login'} replace />;
  }

  return <>{children}</>;
}

// Root redirect based on role
function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  const routes: Record<string, string> = {
    ADMIN: '/admin',
    HOD: '/hod',
    FACULTY: '/faculty',
    STUDENT: '/student',
  };
  return <Navigate to={routes[user.role] || '/login'} replace />;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register/student" element={<RegisterPage type="STUDENT" />} />
      <Route path="/register/faculty" element={<RegisterPage type="FACULTY" />} />
      <Route path="/" element={<RootRedirect />} />

      {/* Admin Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['ADMIN']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="students" element={<AdminCrudPage entityType="students" />} />
        <Route path="faculty" element={<AdminCrudPage entityType="faculty" />} />
        <Route path="departments" element={<AdminCrudPage entityType="departments" />} />
        <Route path="subjects" element={<AdminCrudPage entityType="subjects" />} />
        <Route path="sections" element={<AdminCrudPage entityType="sections" />} />
        <Route path="classrooms" element={<AdminCrudPage entityType="classrooms" />} />
        <Route path="attendance" element={<AdminAttendancePage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="corrections" element={<AdminCrudPage entityType="corrections" />} />
        <Route path="audit-logs" element={<AuditLogsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* HOD Routes */}
      <Route
        path="/hod"
        element={
          <ProtectedRoute allowedRoles={['HOD']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HodDashboard />} />
        <Route path="attendance" element={<AdminAttendancePage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="corrections" element={<AdminCrudPage entityType="corrections" />} />
        <Route path="students" element={<AdminCrudPage entityType="students" />} />
        <Route path="faculty" element={<AdminCrudPage entityType="faculty" />} />
      </Route>

      {/* Faculty Routes */}
      <Route
        path="/faculty"
        element={
          <ProtectedRoute allowedRoles={['FACULTY', 'HOD']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<FacultyDashboard />} />
        <Route path="start-attendance" element={<StartAttendancePage />} />
        <Route path="live-attendance/:id" element={<LiveAttendancePage />} />
        <Route path="history" element={<FacultyHistoryPage />} />
        <Route path="reports" element={<ReportsPage />} />
      </Route>

      {/* Student Routes */}
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRoles={['STUDENT']}>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<StudentDashboard />} />
        <Route path="mark-attendance" element={<MarkAttendancePage />} />
        <Route path="history" element={<StudentHistoryPage />} />
      </Route>

      {/* Catch all */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
