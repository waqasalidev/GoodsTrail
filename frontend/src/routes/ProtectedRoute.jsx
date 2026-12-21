import { Navigate } from 'react-router-dom';
import { useSelector } from 'react-redux';

export function ProtectedRoute({ children, allowedRoles = null }) {
  const { isAuthenticated, accessToken, sessionChecked, user } = useSelector((s) => s.auth);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (!accessToken && !sessionChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F3F7FC] dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-3 border-teal-500 border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Restoring session...</p>
        </div>
      </div>
    );
  }
  if (allowedRoles && user?.role && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'EMPLOYEE' ? '/employee/dashboard' : '/dashboard'} replace />;
  }
  return children;
}
