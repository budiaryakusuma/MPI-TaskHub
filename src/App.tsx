import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SemesterProvider } from './contexts/SemesterContext';
import { isSupabaseConfigured } from './lib/supabase';
import { SetupRequiredScreen } from './components/SetupRequiredScreen';
import { ProtectedRoute } from './components/ProtectedRoute';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { CoursesPage } from './pages/CoursesPage';
import { TasksPage } from './pages/TasksPage';
import { TaskDetailPage } from './pages/TaskDetailPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AdminSemestersPage } from './pages/AdminSemestersPage';
import { AdminCoursesPage } from './pages/AdminCoursesPage';
import { AdminTasksPage } from './pages/AdminTasksPage';

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { session, profile, loading } = useAuth();
  if (!loading && session && profile) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  if (!isSupabaseConfigured) {
    return <SetupRequiredScreen />;
  }

  return (
    <BrowserRouter>
      <AuthProvider>
        <SemesterProvider>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <RegisterPage />
                </PublicOnlyRoute>
              }
            />

            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/mata-kuliah" element={<CoursesPage />} />
                <Route path="/tugas" element={<TasksPage />} />
                <Route path="/tugas/:id" element={<TaskDetailPage />} />
                <Route path="/riwayat" element={<AuditLogPage />} />
                <Route path="/profil" element={<ProfilePage />} />

                <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                  <Route path="/admin/pengguna" element={<AdminUsersPage />} />
                  <Route path="/admin/semester" element={<AdminSemestersPage />} />
                  <Route path="/admin/mata-kuliah" element={<AdminCoursesPage />} />
                  <Route path="/admin/tugas" element={<AdminTasksPage />} />
                  <Route path="/admin/audit-log" element={<AuditLogPage adminView />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </SemesterProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
