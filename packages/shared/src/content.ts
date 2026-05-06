import type { ProgramTag } from "./program";

export interface Series {
  id: string;
  title: string;
  description: string;
  coverImageUrl: string;
  cardImageUrl?: string;
  shortDescription?: string;
  overview?: string;
  highlights?: string[];
  tags?: ProgramTag[];
  accent?: string;
  episodeCount: number;
  publishedAt: string;
}

export interface Episode {
  id: string;
  seriesId: string;
  index: number;
  title: string;
  durationSeconds: number;
  vid: string;
  thumbnailUrl: string;
  priceBeans: number;
  isFree: boolean;
}

export interface SeriesWithEpisodes extends Series {
  episodes: Episode[];
}

export interface PlaybackQuality {
  label: string;
  definition: string;
  height?: number;
  width?: number;
  bitrate?: number;
  url: string;
}

export interface PlaybackSubtitle {
  id: string;
  language: string;
  label: string;
  format: string;
  url: string;
}

export interface EpisodePlaybackInfo {
  episodeId: string;
  unlocked: boolean;
  videoUrl: string | null;
  qualities: PlaybackQuality[];
  subtitles: PlaybackSubtitle[];
}
