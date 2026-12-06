import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './components/common/ToastProvider';
import ProtectedRoute from './components/common/ProtectedRoute';

import LandingPage from './pages/public/LandingPage';
import LoginPage from './pages/public/LoginPage';
import RegisterPage from './pages/public/RegisterPage';
import ForgotResetPasswordPage from './pages/public/ForgotResetPasswordPage';

import StudentDashboard from './pages/student/StudentDashboard';
import ExamInstructionsPage from './pages/student/ExamInstructionsPage';
import LiveExamPage from './pages/student/LiveExamPage';
import SubmissionConfirmationPage from './pages/student/SubmissionConfirmationPage';
import StudentResultPage from './pages/student/StudentResultPage';

import TeacherDashboard from './pages/teacher/TeacherDashboard';
import QuestionBankPage from './pages/teacher/QuestionBankPage';
import QuestionFormPage from './pages/teacher/QuestionFormPage';
import ExamBuilderPage from './pages/teacher/ExamBuilderPage';
import GradingQueuePage from './pages/teacher/GradingQueuePage';
import AttemptEvaluationPage from './pages/teacher/AttemptEvaluationPage';
import ExamAnalyticsPage from './pages/teacher/ExamAnalyticsPage';

import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagementPage from './pages/admin/UserManagementPage';
import ClassManagementPage from './pages/admin/ClassManagementPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';

import ProfileSettingsPage from './pages/shared/ProfileSettingsPage';
import NotFoundPage from './pages/shared/NotFoundPage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotResetPasswordPage />} />

            {/* Shared Protected */}
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfileSettingsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/attempt/:attemptId/result"
              element={
                <ProtectedRoute allowedRoles={['student', 'teacher', 'admin']}>
                  <StudentResultPage />
                </ProtectedRoute>
              }
            />

            {/* Student Routes */}
            <Route
              path="/student"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <StudentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/exams/:id/instructions"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <ExamInstructionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/attempt/:attemptId"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <LiveExamPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/attempt/:attemptId/submitted"
              element={
                <ProtectedRoute allowedRoles={['student']}>
                  <SubmissionConfirmationPage />
                </ProtectedRoute>
              }
            />

            {/* Teacher & Admin Assessment Routes */}
            <Route
              path="/teacher"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <TeacherDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/questions"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <QuestionBankPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/questions/new"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <QuestionFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/questions/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <QuestionFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/exams/new"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <ExamBuilderPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/exams/:id/edit"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <ExamBuilderPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/grading"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <GradingQueuePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/grading/:attemptId"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <AttemptEvaluationPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/exams/:examId/analytics"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <ExamAnalyticsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher/audit-logs"
              element={
                <ProtectedRoute allowedRoles={['teacher', 'admin']}>
                  <AuditLogsPage />
                </ProtectedRoute>
              }
            />

            {/* Admin Governance Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/classes"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <ClassManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <AuditLogsPage />
                </ProtectedRoute>
              }
            />

            {/* 404 Fallback */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
