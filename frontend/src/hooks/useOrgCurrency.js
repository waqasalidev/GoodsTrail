import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth } from './useAuth';

export const useOrgCurrency = () => {
  const { isAuthenticated } = useAuth();
  const { data } = useQuery({
    queryKey: ['org-current'],
    queryFn: () => api.get('/organizations/current').then((r) => r.data.data),
    enabled: Boolean(isAuthenticated),
    staleTime: 5 * 60 * 1000,
  });

  return data?.settings?.currency || 'USD';
};
