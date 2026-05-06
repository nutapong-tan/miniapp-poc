import { API_BASE_URL } from "~/config/runtime";

const NGROK_SKIP_WARNING_HEADER = "ngrok-skip-browser-warning";

function isNgrokOrigin(url: string) {
  return /https:\/\/[a-z0-9-]+\.(ngrok-free\.dev|ngrok\.app)(?:\/|$)/i.test(url);
}

function joinApiUrl(path: string, params?: Record<string, string>) {
  if (!API_BASE_URL) {
    throw new Error(
      "API_BASE_URL resolved to an empty value. Check root .env and make sure VITE_API_BASE_URL_LOCAL or VITE_API_BASE_URL_PUBLIC is set.",
    );
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const searchParams = new URLSearchParams(params);
  const suffix = searchParams.toString() ? `?${searchParams.toString()}` : "";
  return `${API_BASE_URL}${normalizedPath}${suffix}`;
}

function buildHeaders(headers?: Record<string, string>) {
  const nextHeaders: Record<string, string> = {
    ...headers,
  };

  if (API_BASE_URL && isNgrokOrigin(API_BASE_URL)) {
    nextHeaders[NGROK_SKIP_WARNING_HEADER] = "true";
  }

  return nextHeaders;
}

function describeRequestFailure(url: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);

  if (/load failed/i.test(message) || /failed to fetch/i.test(message)) {
    return new Error(
      `Network request to ${url} was blocked before the backend responded. Check that the backend is running, the ngrok tunnel is alive, and TikTok Minis allowList/CORS match this origin.`,
    );
  }

  return error instanceof Error ? error : new Error(message);
}

export interface ApiFetchOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  params?: Record<string, string>;
}

export async function apiFetch(path: string, options: ApiFetchOptions = {}) {
  const url = joinApiUrl(path, options.params);

  try {
    return await fetch(url, {
      ...options,
      mode: "cors",
      cache: options.cache ?? "no-store",
      headers: buildHeaders(options.headers),
    });
  } catch (error) {
    const describedError = describeRequestFailure(url, error);
    console.error("[apiFetch] request failed", {
      url,
      method: options.method ?? "GET",
      headers: buildHeaders(options.headers),
      error: describedError,
    });
    throw describedError;
  }
}

export function getApiUrl(path: string) {
  return joinApiUrl(path);
}
