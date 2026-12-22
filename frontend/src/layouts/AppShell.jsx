import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';
import { logoutState } from '../store/authSlice';
import { setUnreadNotifications } from '../store/uiSlice';
import { ToastContainer } from '../components/ui/ToastContainer';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { MainContent } from './components/MainContent';

export function AppShell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, accessToken } = useSelector((s) => s.auth);

  useEffect(() => {
    if (accessToken) {
      connectSocket(accessToken, user?.organizationId, queryClient);
      api
        .get('/notifications/unread-count')
        .then((res) => {
          dispatch(setUnreadNotifications(res.data?.data?.unreadCount || 0));
        })
        .catch(() => {});
    }
    return () => disconnectSocket();
  }, [accessToken, user?.organizationId, dispatch, queryClient]);

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network errors during logout
    } finally {
      disconnectSocket();
      dispatch(logoutState());
      navigate('/login');
    }
  };

  return (
    <div className="min-h-[100dvh] flex bg-[#F3F7FC] dark:bg-slate-950 text-[#10213F] dark:text-slate-100 overflow-x-clip">
      <Sidebar user={user} onLogout={handleLogout} />
      <div className="flex-1 flex flex-col min-w-0">
        <Header user={user} onLogout={handleLogout} />
        <MainContent>
          <Outlet />
        </MainContent>
      </div>
      <ToastContainer />
    </div>
  );
}
