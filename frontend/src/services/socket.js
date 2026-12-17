import { io } from 'socket.io-client';
import { store } from '../store/store';
import { addToast, incrementUnread } from '../store/uiSlice';

let socket = null;

export const connectSocket = (token, organizationId = null, queryClient = null) => {
  if (!token) return null;
  if (socket) {
    socket.off('notification:new');
    if (socket.connected) {
      socket.on('notification:new', (notif) => handleIncoming(notif, queryClient));
      return socket;
    }
  }

  const url = import.meta.env.VITE_SOCKET_URL || '/';
  socket = io(url, {
    auth: { token, organizationId },
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: 10,
  });

  socket.on('notification:new', (notif) => handleIncoming(notif, queryClient));
  return socket;
};

const handleIncoming = (notif, queryClient) => {
  store.dispatch(incrementUnread());
  store.dispatch(
    addToast({
      type: notif.severity === 'CRITICAL' ? 'error' : notif.severity === 'WARNING' ? 'warning' : 'info',
      title: notif.title,
      message: notif.message,
    })
  );
  if (queryClient) {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  }
};

export const disconnectSocket = () => {
  if (socket) {
    socket.off('notification:new');
    socket.disconnect();
    socket = null;
  }
};
