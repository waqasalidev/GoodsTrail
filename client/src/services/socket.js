import { io } from 'socket.io-client';
import { store } from '../store/store';
import { addToast, incrementUnread } from '../store/uiSlice';

let socket = null;

export const connectSocket = (token) => {
  if (!token) return null;
  if (socket?.connected) return socket;

  const url = import.meta.env.VITE_SOCKET_URL || '/';
  socket = io(url, {
    auth: { token },
    withCredentials: true,
  });

  socket.on('notification:new', (notif) => {
    store.dispatch(incrementUnread());
    store.dispatch(
      addToast({
        type: notif.severity === 'CRITICAL' ? 'error' : notif.severity === 'WARNING' ? 'warning' : 'info',
        title: notif.title,
        message: notif.message,
      })
    );
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
