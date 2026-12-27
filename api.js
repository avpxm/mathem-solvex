import axios from 'axios';
import { API_BASE } from '@/lib/config';

const api = axios.create({
  baseURL: `${API_BASE}/api`
});

api.interceptors.request.use(
  (config) => {
    // Check if the code is running in a browser environment
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('adminToken');
      if (token) {
        config.headers['Authorization'] = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default api;