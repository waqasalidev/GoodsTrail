import { createSlice } from '@reduxjs/toolkit';

// Remove any legacy refresh token from localStorage
localStorage.removeItem('tf_refresh_token');
localStorage.removeItem('tf_access_token');

const storedUser = localStorage.getItem('tf_user');

const initialState = {
  accessToken: null,
  user: storedUser ? JSON.parse(storedUser) : null,
  isAuthenticated: Boolean(storedUser),
  sessionChecked: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, accessToken } = action.payload;
      if (user) {
        state.user = user;
        localStorage.setItem('tf_user', JSON.stringify(user));
      }
      if (accessToken) {
        state.accessToken = accessToken;
      }
      state.isAuthenticated = Boolean(state.user);
      state.sessionChecked = true;
    },
    setSessionChecked: (state) => {
      state.sessionChecked = true;
    },
    logoutState: (state) => {
      state.user = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.sessionChecked = true;
      localStorage.removeItem('tf_user');
    },
  },
});

export const { setCredentials, setSessionChecked, logoutState } = authSlice.actions;
export default authSlice.reducer;
