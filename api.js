import axios from 'axios';
import { API_BASE } from '@/lib/config';

const api = axios.create({
  baseURL: `${API_BASE}/api`,
  timeout: 15000,
});

export default api;
