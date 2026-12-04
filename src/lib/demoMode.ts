const DEMO_MODE_KEY = 'coteai_demo_mode';

export const DEMO_ADMIN_EMAIL = 'diretoria@coteai.demo';
export const DEMO_ADMIN_PASS = 'demo123';
export const DEMO_CONSULTOR_EMAIL = 'ana@coteai.demo';
export const DEMO_CONSULTOR_PASS = 'demo123';
export const DEMO_ASSOCIATION_ID = 'demo-assoc-001';
export const DEMO_ASSOCIATION_SLUG = 'demo-coteai';

export function isDemoMode(): boolean {
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    return true;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    if (window.location.pathname.startsWith('/demo')) {
      return true;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1') {
      sessionStorage.setItem(DEMO_MODE_KEY, '1');
      return true;
    }
    return sessionStorage.getItem(DEMO_MODE_KEY) === '1';
  } catch {
    return false;
  }
}

export function activateDemoMode(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(DEMO_MODE_KEY, '1');
  } catch {}
}

export function exitDemoMode(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(DEMO_MODE_KEY);
    sessionStorage.removeItem('demo_admin_session');
    sessionStorage.removeItem('demo_consultor_session');
  } catch {}
}

export function getAuthStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  return isDemoMode() ? window.sessionStorage : window.localStorage;
}

export function getAdminSessionKey(): string {
  return isDemoMode() ? 'demo_admin_session' : 'admin_session';
}

export function getConsultorSessionKey(): string {
  return isDemoMode() ? 'demo_consultor_session' : 'consultor_session';
}
