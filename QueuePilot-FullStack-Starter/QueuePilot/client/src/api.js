
import axios from 'axios';

// Backend URLs
const LOCAL_API_URL = 'http://localhost:5000/api';
const LOCAL_SOCKET_URL = 'http://localhost:5000';

const RENDER_URL = 'https://queuepilot-25iw.onrender.com';

export const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? `${RENDER_URL}/api`
    : LOCAL_API_URL);

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (import.meta.env.PROD
    ? RENDER_URL
    : LOCAL_SOCKET_URL);

const api = axios.create({
  baseURL: API_URL
});

// Attach authentication token
api.interceptors.request.use(config => {

  const token = sessionStorage.getItem('qp_token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
