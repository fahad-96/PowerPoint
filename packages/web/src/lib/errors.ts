import axios from 'axios';

export interface ApiFieldError { field?: string; path?: string; message: string }
export function getApiErrorDetails(error: unknown): Record<string, unknown> | undefined {
  if (!axios.isAxiosError(error)) return undefined;
  const data = error.response?.data as { error?: { details?: unknown } } | undefined;
  const details = data?.error?.details;
  return details && typeof details === 'object' && !Array.isArray(details) ? details as Record<string, unknown> : undefined;
}
export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string | { code?: string; message?: string }; errors?: ApiFieldError[] | Record<string, string[]> } | undefined;
    const code = typeof data?.error === 'object' ? data.error.code : data?.error;
    const message = typeof data?.error === 'object' ? data.error.message || data.message : data?.message;
    if (message) return `${code || 'API_ERROR'}: ${message}`;
    if (code) return code;
    if (Array.isArray(data?.errors) && data.errors[0]?.message) return `VALIDATION_ERROR: ${data.errors[0].message}`;
    if (data?.errors && !Array.isArray(data.errors)) {
      const first = Object.values(data.errors)[0];
      if (first?.[0]) return `VALIDATION_ERROR: ${first[0]}`;
    }
    if (error.code === 'ERR_NETWORK') return 'NetworkError: Cannot reach the server. Check that the API is running and try again.';
    if (error.response?.status === 403) return 'FORBIDDEN: You do not have permission to perform this action.';
    if (error.response?.status === 404) return 'NOT_FOUND: The requested record could not be found.';
    if (error.response?.status === 409) return 'CONFLICT: This record conflicts with existing data. Check duplicate values and try again.';
    if (error.response?.status === 422) return 'VALIDATION_ERROR: Please check the entered information and try again.';
    if (error.response?.status && error.response.status >= 500) return 'SERVER_ERROR: The server could not complete this request. Please try again shortly.';
  }
  if (error instanceof Error && error.message) return `${error.name || 'Error'}: ${error.message}`;
  return fallback;
}
export function reportError(error: unknown, context = 'Application') {
  if (process.env.NODE_ENV !== 'production') console.error(`[${context}]`, error);
}
export function notifyError(error: unknown, notify: (notification: { title: string; message?: string; type: 'error' }) => void, fallback?: string) {
  notify({ title: 'Action failed', message: getErrorMessage(error, fallback), type: 'error' });
}
