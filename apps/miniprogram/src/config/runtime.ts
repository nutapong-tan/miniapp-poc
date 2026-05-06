import { HEALTH_API_PATH } from "@miniapp/shared";

const clientLocalApiBaseUrl = import.meta.env.VITE_API_BASE_URL_LOCAL;
const clientPublicApiBaseUrl = import.meta.env.VITE_API_BASE_URL_PUBLIC || import.meta.env.VITE_API_BASE_URL;
const serverLocalApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL_LOCAL ||
  (typeof process !== "undefined" ? process.env.API_BASE_URL_LOCAL : undefined);
const serverPublicApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL_PUBLIC ||
  import.meta.env.VITE_API_BASE_URL ||
  (typeof process !== "undefined" ? process.env.API_BASE_URL_PUBLIC || process.env.API_BASE_URL : undefined);

function normalizeApiBaseUrl(value?: string) {
  return (value?.trim() || "").replace(/\/+$/, "");
}

function isLocalHostname(hostname?: string) {
  if (!hostname) {
    return false;
  }

  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function buildBackendUrl(path: string, baseUrl: string) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl}${normalizedPath}`;
}

function resolveClientApiBaseUrl() {
  if (typeof window === "undefined") {
    return "";
  }

  const preferredClientBaseUrl = isLocalHostname(window.location.hostname)
    ? clientLocalApiBaseUrl || clientPublicApiBaseUrl
    : clientPublicApiBaseUrl || clientLocalApiBaseUrl;

  return normalizeApiBaseUrl(preferredClientBaseUrl);
}

function resolveServerApiBaseUrl() {
  const preferredServerBaseUrl =
    import.meta.env.DEV
      ? serverLocalApiBaseUrl || serverPublicApiBaseUrl
      : serverPublicApiBaseUrl || serverLocalApiBaseUrl;

  return normalizeApiBaseUrl(preferredServerBaseUrl);
}

export const API_BASE_URL = resolveClientApiBaseUrl() || resolveServerApiBaseUrl();
export const API_HEALTH_URL = API_BASE_URL ? buildBackendUrl(HEALTH_API_PATH, API_BASE_URL) : HEALTH_API_PATH;
