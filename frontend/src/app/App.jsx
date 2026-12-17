import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../services/api';
import { setCredentials, setSessionChecked, logoutState } from '../store/authSlice';
import { AppRouter } from '../routes/AppRouter';

export default function App() {
  const dispatch = useDispatch();
  const { isAuthenticated, accessToken } = useSelector((s) => s.auth);

  useEffect(() => {
    // Hydrate in-memory access token from HttpOnly refresh cookie on page reload
    if (isAuthenticated && !accessToken) {
      api
        .post('/auth/refresh')
        .then((res) => dispatch(setCredentials(res.data.data)))
        .catch(() => dispatch(logoutState()));
    } else {
      dispatch(setSessionChecked());
    }
  }, [isAuthenticated, accessToken, dispatch]);

  return <AppRouter />;
}
