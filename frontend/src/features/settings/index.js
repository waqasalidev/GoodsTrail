import { api } from '../../lib/axios';

export const FEATURE_ENDPOINT = '/organizations/current';

export const fetchList = (params = {}) => api.get(FEATURE_ENDPOINT, { params });

