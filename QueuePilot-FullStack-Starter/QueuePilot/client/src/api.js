
import axios from 'axios';

// Automatically use the hostname from the browser URL.
// localhost:5173 -> localhost:5000
// 192.168.137.46:5173 -> 192.168.137.46:5000

const HOST = window.location.hostname;

export const API_URL = `http://${HOST}:5000/api`;
export const SOCKET_URL = `http://${HOST}:5000`;

const api = axios.create({
  baseURL: API_URL
});

api.interceptors.request.use(config => {
  const token = localStorage.getItem('qp_token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;
