import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppLayout from './layouts/AppLayout.jsx';
import LoginPage from './pages/auth/LoginPage.jsx';
import { ProtectedRoute, RoleRoute } from './routes/ProtectedRoute.jsx';

const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const AdmissionsPage = lazy(() => import('./pages/admissions/AdmissionsPage.jsx'));
const StudentsPage = lazy(() => import('./pages/students/StudentsPage.jsx'));
const TeachersPage = lazy(() => import('./pages/teachers/TeachersPage.jsx'));
const AssignmentsPage = lazy(() => import('./pages/academics/AssignmentsPage.jsx'));
const AssessmentsPage = lazy(() => import('./pages/academics/AssessmentsPage.jsx'));
const AttendancePage = lazy(() => import('./pages/hr/AttendancePage.jsx'));
const FinancePage = lazy(() => import('./pages/finance/FinancePage.jsx'));
const ReportsPage = lazy(() => import('./pages/management/ReportsPage.jsx'));
const ParentPortalPage = lazy(() => import('./pages/parent/ParentPortalPage.jsx'));

const access = {
  admissions: ['admissions_officer', 'administrator', 'management'],
  students: ['administrator', 'admissions_officer', 'teacher', 'accounts_officer', 'management'],
  teachers: ['administrator', 'hr_officer', 'management', 'teacher'],
  assignments: ['administrator', 'management', 'teacher'],
  assessments: ['teacher', 'parent', 'administrator', 'management'],
  attendance: ['administrator', 'hr_officer', 'management', 'teacher'],
  finance: ['accounts_officer', 'administrator', 'management', 'parent'],
  reports: ['admissions_officer', 'administrator', 'hr_officer', 'accounts_officer', 'management'],
  children: ['parent']
};

function LandingRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="screen-loader">Loading your workspace…</div>;
  return <Navigate to={user ? '/dashboard' : '/login'} replace />;
}

function NotFoundPage() {
  return (
    <div className="not-found">
      <span>404</span>
      <h1>Page not found</h1>
      <p>The page may have moved or is not available for your role.</p>
      <a className="button button-primary" href="/dashboard">Back to dashboard</a>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<div className="screen-loader">Loading workspace…</div>}>
      <Routes>
        <Route path="/" element={<LandingRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route element={<RoleRoute roles={access.admissions} />}>
              <Route path="/admissions" element={<AdmissionsPage />} />
            </Route>
            <Route element={<RoleRoute roles={access.students} />}>
              <Route path="/students" element={<StudentsPage />} />
            </Route>
            <Route element={<RoleRoute roles={access.teachers} />}>
              <Route path="/teachers" element={<TeachersPage />} />
            </Route>
            <Route element={<RoleRoute roles={access.assignments} />}>
              <Route path="/assignments" element={<AssignmentsPage />} />
            </Route>
            <Route element={<RoleRoute roles={access.assessments} />}>
              <Route path="/assessments" element={<AssessmentsPage />} />
            </Route>
            <Route element={<RoleRoute roles={access.attendance} />}>
              <Route path="/attendance" element={<AttendancePage />} />
            </Route>
            <Route element={<RoleRoute roles={access.finance} />}>
              <Route path="/finance" element={<FinancePage />} />
            </Route>
            <Route element={<RoleRoute roles={access.reports} />}>
              <Route path="/reports" element={<ReportsPage />} />
            </Route>
            <Route element={<RoleRoute roles={access.children} />}>
              <Route path="/children" element={<ParentPortalPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
