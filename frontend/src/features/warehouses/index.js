import { api } from '../../lib/axios';

export const FEATURE_ENDPOINT = '/warehouses';

export const fetchList = (params = {}) => api.get(FEATURE_ENDPOINT, { params });

