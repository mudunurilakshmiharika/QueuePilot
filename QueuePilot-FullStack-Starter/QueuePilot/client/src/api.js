
import axios from 'axios';

// Use Render backend in production and localhost during local development.
export const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

const api = axios.create({
  baseURL: API_URL
});

// Attach authentication token to API requests.
api.interceptors.request.use(config => {
  const token = localStorage.getItem('qp_token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
