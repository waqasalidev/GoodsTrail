import { api } from '../../lib/axios';

export const FEATURE_ENDPOINT = '/organizations';

export const fetchList = (params = {}) => api.get(FEATURE_ENDPOINT, { params });

