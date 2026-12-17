import { useSelector } from 'react-redux';

export const useAuth = () => {
  const { user, accessToken, isAuthenticated } = useSelector((state) => state.auth);

  const hasPermission = (permission) => {
    if (!user?.permissions) return false;
    return user.permissions.includes(permission);
  };

  return { user, accessToken, isAuthenticated, hasPermission };
};
