/**
 * Resolves API request paths cleanly for both same-origin development/production
 * and decoupled Vercel frontend + external backend deployments.
 * Set VITE_API_BASE_URL (public, non-secret origin only) if the API runs on another host.
 */
const RAW_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';
export const API_BASE_URL = RAW_BASE.replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}
