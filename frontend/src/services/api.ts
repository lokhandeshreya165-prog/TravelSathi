import axios from 'axios';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ts_access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshingPromise: Promise<string | null> | null = null;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original?._retry) {
      const refreshToken = localStorage.getItem('ts_refresh_token');
      if (refreshToken) {
        original._retry = true;
        try {
          if (!refreshingPromise) {
            refreshingPromise = axios
              .post(`${API_BASE_URL}/auth/refresh`, { refresh_token: refreshToken })
              .then((res) => {
                localStorage.setItem('ts_access_token', res.data.access_token);
                localStorage.setItem('ts_refresh_token', res.data.refresh_token);
                return res.data.access_token as string;
              })
              .catch(() => {
                localStorage.removeItem('ts_access_token');
                localStorage.removeItem('ts_refresh_token');
                return null;
              })
              .finally(() => {
                refreshingPromise = null;
              });
          }
          const newToken = await refreshingPromise;
          if (newToken) {
            original.headers.Authorization = `Bearer ${newToken}`;
            return api(original);
          }
        } catch {
          // ignore
        }
      }
    }
    return Promise.reject(error);
  }
);
