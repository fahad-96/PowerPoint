import axios from 'axios';

export interface ApiFieldError { field?: string; path?: string; message: string }
export function getErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string; errors?: ApiFieldError[] | Record<string, string[]> } | undefined;
    if (data?.message) return data.message;
    if (typeof data?.error === 'string') return data.error;
    if (Array.isArray(data?.errors) && data.errors[0]?.message) return data.errors[0].message;
    if (data?.errors && !Array.isArray(data.errors)) {
      const first = Object.values(data.errors)[0];
      if (first?.[0]) return first[0];
    }
    if (error.code === 'ERR_NETWORK') return 'Cannot reach the server. Check that the API is running and try again.';
    if (error.response?.status === 403) return 'You do not have permission to perform this action.';
    if (error.response?.status === 404) return 'The requested record could not be found.';
    if (error.response?.status === 409) return 'This record conflicts with existing data. Check duplicate values and try again.';
    if (error.response?.status === 422) return 'Please check the entered information and try again.';
    if (error.response?.status && error.response.status >= 500) return 'The server could not complete this request. Please try again shortly.';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
export function reportError(error: unknown, context = 'Application') {
  if (process.env.NODE_ENV !== 'production') console.error(`[${context}]`, error);
}
export function notifyError(error: unknown, notify: (notification: { title: string; message?: string; type: 'error' }) => void, fallback?: string) {
  notify({ title: 'Action failed', message: getErrorMessage(error, fallback), type: 'error' });
}
