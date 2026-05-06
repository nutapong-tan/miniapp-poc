import {
  PROGRAMS_API_PATH,
  buildProgramDetailApiPath,
  DEFAULT_PROGRAMS_LIMIT,
  type ProgramDetail,
  type ProgramListResponse,
  type ProgramQuery,
} from "@miniapp/shared";

import { apiFetch, getApiUrl } from "./http";

async function requestJson<T>(path: string, params?: Record<string, string>) {
  const response = await apiFetch(path, {
    headers: {
      accept: "application/json",
    },
    params,
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function fetchPrograms(options: ProgramQuery = {}): Promise<ProgramListResponse> {
  const params: Record<string, string> = {};
  if (options.q?.trim()) {
    params.q = options.q.trim();
  }
  params.limit = String(options.limit ?? DEFAULT_PROGRAMS_LIMIT);

  try {
    return await requestJson<ProgramListResponse>(PROGRAMS_API_PATH, params);
  } catch (error) {
    console.error("Failed to fetch programs", {
      url: getApiUrl(PROGRAMS_API_PATH),
      error,
    });
    throw (error instanceof Error ? error : new Error(String(error)));
  }
}

export async function fetchProgramById(id?: string): Promise<ProgramDetail | null> {
  if (!id) {
    return null;
  }

  try {
    return await requestJson<ProgramDetail>(buildProgramDetailApiPath(id));
  } catch (error) {
    console.error(`Failed to fetch program ${id}`, {
      url: getApiUrl(buildProgramDetailApiPath(id)),
      error,
    });
    return null;
  }
}
