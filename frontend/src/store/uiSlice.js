import { createSlice } from '@reduxjs/toolkit';

const savedTheme = localStorage.getItem('tf_theme') || 'light';
if (savedTheme === 'dark') {
  document.documentElement.classList.add('dark');
} else {
  document.documentElement.classList.remove('dark');
}

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    toasts: [],
    unreadNotifications: 0,
    sidebarOpen: true,
    mobileSidebarOpen: false,
    theme: savedTheme,
  },
  reducers: {
    addToast: (state, action) => {
      state.toasts.push({
        id: Date.now() + Math.random(),
        type: action.payload.type || 'info',
        title: action.payload.title || '',
        message: action.payload.message,
      });
    },
    removeToast: (state, action) => {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
    setUnreadNotifications: (state, action) => {
      state.unreadNotifications = action.payload;
    },
    incrementUnread: (state) => {
      state.unreadNotifications += 1;
    },
    toggleSidebar: (state) => {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setMobileSidebarOpen: (state, action) => {
      state.mobileSidebarOpen = action.payload;
    },
    toggleTheme: (state) => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('tf_theme', state.theme);
      if (state.theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    },
  },
});

export const {
  addToast,
  removeToast,
  setUnreadNotifications,
  incrementUnread,
  toggleSidebar,
  setMobileSidebarOpen,
  toggleTheme,
} = uiSlice.actions;
export default uiSlice.reducer;
