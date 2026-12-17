import { api } from '../../lib/axios';

export const FEATURE_ENDPOINT = '/analytics';

export const fetchList = (params = {}) => api.get(FEATURE_ENDPOINT, { params });

