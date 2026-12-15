import axios, { AxiosError, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { useStore } from './store';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || (process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:4000/api');
let csrfToken: string | null = null;
export function setCsrfToken(value: string | null) { csrfToken = value; }
export const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
  withCredentials: true,
});
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (csrfToken && ['post', 'put', 'patch', 'delete'].includes((config.method || 'get').toLowerCase())) config.headers['X-CSRF-Token'] = csrfToken;
  if (typeof Intl !== 'undefined') {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timeZone) config.headers['X-Client-Timezone'] = timeZone;
  }
  return config;
});
api.interceptors.response.use((response: AxiosResponse) => {
  const body = response.data as { success?: boolean; data?: unknown } | unknown;
  if (body && typeof body === 'object' && 'success' in body && (body as { success: boolean }).success && 'data' in body) {
    response.data = (body as { data: unknown }).data;
  }
  return response;
}, (error: AxiosError) => {
  if (typeof window !== 'undefined' && error.response?.status === 401) {
    const path = window.location.pathname + window.location.search;
    const isAuthPage = /^\/(login|register)/.test(window.location.pathname);
    setCsrfToken(null);
    useStore.getState().logout();
    if (!isAuthPage) window.location.replace(`/login?session=expired&redirect=${encodeURIComponent(path)}`);
  }
  return Promise.reject(error);
});
export default api;
