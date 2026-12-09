import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { MatchFoundOverlay } from './components/MatchFoundOverlay';
import { ProtectedRoute } from './components/ProtectedRoute';
import { SearchStatusBanner } from './components/SearchStatusBanner';
import { AdminPage } from './pages/AdminPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { CommunityRulesPage } from './pages/CommunityRulesPage';
import { FindMatePage } from './pages/FindMatePage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ProfileEditPage } from './pages/ProfileEditPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { RoomHistoryPage } from './pages/RoomHistoryPage';
import { RoomSummaryPage } from './pages/RoomSummaryPage';
import { StudyRoomPage } from './pages/StudyRoomPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { TestResultPage } from './pages/TestResultPage';
import { TestTakingPage } from './pages/TestTakingPage';
import { useAuthStore } from './stores/useAuthStore';
import { useMatchStore } from './stores/useMatchStore';

export default function App() {
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const user = useAuthStore((s) => s.user);
  const initSocket = useMatchStore((s) => s.initSocket);
  const teardownSocket = useMatchStore((s) => s.teardownSocket);

  useEffect(() => {
    void fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (user) {
      initSocket();
    } else {
      teardownSocket();
    }
  }, [user, initSocket, teardownSocket]);

  return (
    <>
      {user && <SearchStatusBanner />}
      {user && <MatchFoundOverlay />}
      <Routes>
        {/* Trang công khai khi chưa đăng nhập */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/community-rules" element={<CommunityRulesPage />} />

        {/* Trang yêu cầu đăng nhập */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/subjects"
          element={
            <ProtectedRoute>
              <SubjectsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/tests/:subjectCode"
          element={
            <ProtectedRoute>
              <TestTakingPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/results/:attemptId"
          element={
            <ProtectedRoute>
              <TestResultPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/find-mate"
          element={
            <ProtectedRoute>
              <FindMatePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/rooms/:roomId"
          element={
            <ProtectedRoute>
              <StudyRoomPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/rooms/:roomId/summary"
          element={
            <ProtectedRoute>
              <RoomSummaryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history/:roomId"
          element={
            <ProtectedRoute>
              <RoomHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile/edit"
          element={
            <ProtectedRoute>
              <ProfileEditPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/change-password"
          element={
            <ProtectedRoute>
              <ChangePasswordPage />
            </ProtectedRoute>
          }
        />

        {/* Trang quản trị */}
        <Route
          path="/admin/*"
          element={
            <ProtectedRoute requireAdmin>
              <AdminPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </>
  );
}
