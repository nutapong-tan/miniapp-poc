export interface ProgramTag {
  id: string;
  name: string;
  category: "genre" | "curation" | "tone" | "format";
}

export const DEFAULT_PROGRAMS_LIMIT = 24;
export const MAX_PROGRAMS_LIMIT = 48;

export interface ProgramImage {
  small: string;
  large: string;
}

export interface ProgramSummary {
  id: string;
  name: string;
  short_description: string;
  images: ProgramImage;
  tags: ProgramTag[];
  content_count: number;
  created_at: string;
  accent: string;
}

export interface ProgramDetail extends ProgramSummary {
  overview: string;
  highlights: string[];
  episodes: ProgramEpisode[];
}

export interface ProgramEpisode {
  id: string;
  index: number;
  title: string;
  duration_seconds: number;
  vid: string;
  thumbnail_url: string;
  price_beans: number;
  is_free: boolean;
}

export interface ProgramQuery {
  q?: string;
  limit?: number;
}

export interface ProgramListResponse {
  items: ProgramSummary[];
  total: number;
  query: string;
}

export function createEmptyProgramListResponse(query = ""): ProgramListResponse {
  return {
    items: [],
    total: 0,
    query,
  };
}
