import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAuth } from './useAuth';
import { getCurrencyForCountry } from '../utils/formatters';

export const useOrgCurrency = () => {
  const { isAuthenticated } = useAuth();
  const { data } = useQuery({
    queryKey: ['org-current'],
    queryFn: () => api.get('/organizations/current').then((r) => r.data.data),
    enabled: Boolean(isAuthenticated),
    staleTime: 5 * 60 * 1000,
  });

  const configured = data?.settings?.currency;
  const countryCurrency = getCurrencyForCountry(data?.address?.country);
  if (configured && configured !== 'USD') return configured;
  return countryCurrency || configured || 'USD';
};
