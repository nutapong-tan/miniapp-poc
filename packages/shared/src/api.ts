export const DEFAULT_BACKEND_PORT = 3001;

export const HEALTH_CONTROLLER_PATH = "health";
export const PROGRAMS_CONTROLLER_PATH = "api/programs";
export const AUTH_CONTROLLER_PATH = "auth";
export const CONTENT_CONTROLLER_PATH = "content";
export const IAP_CONTROLLER_PATH = "iap";
export const DEV_CONTROLLER_PATH = "dev";

export const HEALTH_API_PATH = `/${HEALTH_CONTROLLER_PATH}`;
export const PROGRAMS_API_PATH = `/${PROGRAMS_CONTROLLER_PATH}`;
export const AUTH_API_PATH = `/${AUTH_CONTROLLER_PATH}`;
export const CONTENT_API_PATH = `/${CONTENT_CONTROLLER_PATH}`;
export const IAP_API_PATH = `/${IAP_CONTROLLER_PATH}`;
export const DEV_API_PATH = `/${DEV_CONTROLLER_PATH}`;

export const SILENT_LOGIN_API_PATH = `${AUTH_API_PATH}/tt-silent-login`;
export const CONTENT_SERIES_API_PATH = `${CONTENT_API_PATH}/series`;
export const CONTENT_SUBTITLE_API_PATH = `${CONTENT_API_PATH}/subtitle`;
export const CREATE_ORDER_API_PATH = `${IAP_API_PATH}/create-order`;
export const DEV_GRANT_UNLOCK_API_PATH = `${DEV_API_PATH}/grant-unlock`;
export const DEV_SIMULATE_PAYMENT_API_PATH = `${DEV_API_PATH}/simulate-payment`;

export const DEFAULT_API_BASE_URL = `http://localhost:${DEFAULT_BACKEND_PORT}`;

export function normalizeApiBaseUrl(value?: string, fallback = DEFAULT_API_BASE_URL) {
  const normalized = value?.trim() || fallback;
  return normalized.replace(/\/+$/, "");
}

export function buildBackendUrl(path: string, baseUrl = DEFAULT_API_BASE_URL) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${normalizeApiBaseUrl(baseUrl)}${normalizedPath}`;
}

export function buildProgramDetailApiPath(id: string) {
  return `${PROGRAMS_API_PATH}/${id}`;
}

export function buildSeriesDetailApiPath(id: string) {
  return `${CONTENT_SERIES_API_PATH}/${id}`;
}

export function buildEpisodePlaybackApiPath(id: string) {
  return `${CONTENT_API_PATH}/episodes/${id}/playback`;
}

export function buildSubtitleApiPath(vid: string, sid: string) {
  return `${CONTENT_SUBTITLE_API_PATH}?vid=${encodeURIComponent(vid)}&sid=${encodeURIComponent(sid)}`;
}
