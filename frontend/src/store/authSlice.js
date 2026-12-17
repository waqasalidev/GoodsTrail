import { createSlice } from '@reduxjs/toolkit';

const storedToken = localStorage.getItem('tf_access_token');
const storedRefresh = localStorage.getItem('tf_refresh_token');
const storedUser = localStorage.getItem('tf_user');

const initialState = {
  accessToken: storedToken || null,
  refreshToken: storedRefresh || null,
  user: storedUser ? JSON.parse(storedUser) : null,
  isAuthenticated: Boolean(storedToken && storedUser),
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, accessToken, refreshToken } = action.payload;
      if (user) {
        state.user = user;
        localStorage.setItem('tf_user', JSON.stringify(user));
      }
      if (accessToken) {
        state.accessToken = accessToken;
        localStorage.setItem('tf_access_token', accessToken);
      }
      if (refreshToken) {
        state.refreshToken = refreshToken;
        localStorage.setItem('tf_refresh_token', refreshToken);
      }
      state.isAuthenticated = Boolean(state.accessToken && state.user);
    },
    logoutState: (state) => {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      localStorage.removeItem('tf_access_token');
      localStorage.removeItem('tf_refresh_token');
      localStorage.removeItem('tf_user');
    },
  },
});

export const { setCredentials, logoutState } = authSlice.actions;
export default authSlice.reducer;
