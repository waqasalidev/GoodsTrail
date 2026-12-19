import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';

export function ProtectedRoute({ children, allowedRoles = null }) {
  const { isAuthenticated, user } = useSelector((s) => s.auth);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (allowedRoles && user?.role && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'EMPLOYEE' ? '/employee/dashboard' : '/dashboard'} replace />;
  }
  return children;
}
