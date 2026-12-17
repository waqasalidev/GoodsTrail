import { useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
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
  const { user, accessToken } = useSelector((s) => s.auth);

  useEffect(() => {
    if (accessToken) {
      connectSocket(accessToken);
      api
        .get('/notifications?limit=1&unreadOnly=true')
        .then((res) => {
          dispatch(setUnreadNotifications(res.data?.meta?.unreadCount || 0));
        })
        .catch(() => {});
    }
    return () => disconnectSocket();
  }, [accessToken, dispatch]);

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
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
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
