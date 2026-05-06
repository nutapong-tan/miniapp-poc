import {
  SILENT_LOGIN_API_PATH,
  type SilentLoginRequest,
  type SilentLoginResponse,
} from '@miniapp/shared';

import { apiFetch, getApiUrl } from './http';

const SESSION_STORAGE_KEY = 'miniapp.sessionToken';
const DEFAULT_LOGIN_CODE = 'dev-mock-code';
const TIKTOK_LOGIN_TIMEOUT_MS = 4000;
const MOCK_TIKTOK_LOGIN_ENABLED = import.meta.env.VITE_TT_MOCK === 'true';

interface TikTokLoginResult {
  authResponse?: {
    code?: string;
  };
  code?: string;
}

interface TikTokLoginOptions {
  complete?: () => void;
  fail?: (error: unknown) => void;
  success?: (result: TikTokLoginResult) => void;
}

interface TikTokMinisLike {
  login: ((callback: (result: TikTokLoginResult) => void, opts?: Record<string, unknown>) => void) &
    ((options: TikTokLoginOptions) => void);
}

declare global {
  interface Window {
    TTMinis?: TikTokMinisLike;
  }
}

interface RequestJsonOptions {
  body?: unknown;
  headers?: Record<string, string>;
  method?: 'GET' | 'POST';
}

async function requestJson<T>(path: string, options: RequestJsonOptions = {}) {
  const response = await apiFetch(path, {
    method: options.method ?? 'GET',
    headers: {
      accept: 'application/json',
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}

export function getStoredSessionToken() {
  if (typeof window === 'undefined') {
    return null;
  }

  return window.sessionStorage.getItem(SESSION_STORAGE_KEY);
}

export function clearStoredSessionToken() {
  if (typeof window === 'undefined') {
    return;
  }

  window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

async function silentLogin(code = DEFAULT_LOGIN_CODE) {
  const payload: SilentLoginRequest = { code };
  const response = await requestJson<SilentLoginResponse>(SILENT_LOGIN_API_PATH, {
    method: 'POST',
    body: payload,
  });

  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, response.sessionToken);
  }

  return response.sessionToken;
}

async function requestTikTokLoginCode() {
  if (typeof window === 'undefined') {
    return null;
  }

  if (MOCK_TIKTOK_LOGIN_ENABLED) {
    console.info('[TikTok Minis] mock login enabled; skipping TTMinis.login and using dev mock code.');
    return null;
  }

  const sdk = window.TTMinis;
  if (!sdk || typeof sdk.login !== 'function') {
    console.info('[TikTok Minis] TTMinis.login unavailable, falling back to dev mock login code.');
    return null;
  }

  console.info('[TikTok Minis] requesting login code via TTMinis.login');

  return new Promise<string | null>((resolve) => {
    let settled = false;

    const finish = (code: string | null) => {
      if (settled) {
        return;
      }

      settled = true;
      resolve(code);
    };

    const handleSuccess = (result: TikTokLoginResult) => {
      const code = result?.code || result?.authResponse?.code || null;
      if (!code) {
        console.warn('[TikTok Minis] login response arrived without code.');
      }
      finish(code);
    };

    const handleFailure = (error: unknown) => {
      console.warn('[TikTok Minis] login failed, falling back to mock code.', error);
      finish(null);
    };

    const timeout = window.setTimeout(() => {
      console.warn('[TikTok Minis] login timed out, falling back to mock code.');
      finish(null);
    }, TIKTOK_LOGIN_TIMEOUT_MS);

    const completeWithCleanup = (code: string | null) => {
      window.clearTimeout(timeout);
      finish(code);
    };

    try {
      sdk.login({
        success: (result) => completeWithCleanup(result?.code || result?.authResponse?.code || null),
        fail: (error) => {
          console.warn('[TikTok Minis] object-style login failed, falling back.', error);
          completeWithCleanup(null);
        },
        complete: () => undefined,
      });
      return;
    } catch (objectStyleError) {
      console.warn('[TikTok Minis] object-style login call threw, trying callback style.', objectStyleError);
    }

    try {
      sdk.login((result) => completeWithCleanup(result?.authResponse?.code || result?.code || null), {});
    } catch (callbackStyleError) {
      handleFailure(callbackStyleError);
    }
  });
}

export async function ensureSessionToken() {
  const storedToken = getStoredSessionToken();
  if (storedToken) {
    return storedToken;
  }

  const tikTokLoginCode = await requestTikTokLoginCode();
  return silentLogin(tikTokLoginCode || DEFAULT_LOGIN_CODE);
}

export async function requestAuthorizedJson<T>(path: string, options: RequestJsonOptions = {}) {
  let sessionToken = await ensureSessionToken();

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await apiFetch(path, {
      method: options.method ?? 'GET',
      headers: {
        accept: 'application/json',
        ...(options.body ? { 'content-type': 'application/json' } : {}),
        ...options.headers,
        authorization: `Bearer ${sessionToken}`,
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    if (response.status === 401 && attempt === 0) {
      clearStoredSessionToken();
      sessionToken = await silentLogin();
      continue;
    }

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return (await response.json()) as T;
  }

  console.error('[session] unable to establish session', {
    url: getApiUrl(path),
  });
  throw new Error('Unable to establish session');
}
