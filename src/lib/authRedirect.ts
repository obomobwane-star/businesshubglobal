/**
 * Safe internal redirect helpers preventing open-redirect vulnerabilities.
 */

export const BOOTSTRAP_ADMIN_EMAIL = 'obomobwane@gmail.com';

export function sanitizeNextPath(raw: string | null | undefined, fallback = '/dashboard'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/')) return fallback;
  // Block protocol-relative URLs (//evil.com), backslashes, and schemes
  if (trimmed.startsWith('//') || trimmed.includes('\\') || /^\/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return fallback;
  }
  // Never loop back to auth pages
  if (/^\/(login|register|client-login)(\?|$|\/)/.test(trimmed)) {
    return fallback;
  }
  return trimmed.slice(0, 500);
}

export function buildLoginRedirectUrl(nextPath: string, mode: 'login' | 'register' = 'login'): string {
  const safeNext = sanitizeNextPath(nextPath, '/dashboard');
  const base = mode === 'register' ? '/register' : '/login';
  return `${base}?next=${encodeURIComponent(safeNext)}`;
}

export function sanitizeHttpUrl(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 500);
    }
    return '';
  } catch {
    return '';
  }
}
