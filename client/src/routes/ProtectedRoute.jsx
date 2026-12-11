import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) return <div className="screen-loader">Loading your workspace…</div>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}

export function RoleRoute({ roles }) {
  const { user } = useAuth();
  return roles.includes(user?.role)
    ? <Outlet />
    : <Navigate to="/dashboard" replace />;
}
