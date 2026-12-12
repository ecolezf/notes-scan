/**
 * Resolves API endpoint URLs so the frontend works seamlessly:
 * - On the web / Electron desktop: relative `/api/...` (same-origin Express server)
 * - In Capacitor Android APK: full hosted API URL via VITE_API_BASE_URL
 */
export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const rawBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!rawBase) {
    return normalizedPath;
  }
  return `${rawBase}${normalizedPath}`;
}
