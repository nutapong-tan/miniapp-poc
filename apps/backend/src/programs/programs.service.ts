import {
  DEFAULT_PROGRAMS_LIMIT,
  type ProgramDetail,
  type ProgramListResponse,
  type ProgramSummary,
  type Series,
  type SeriesWithEpisodes,
} from '@miniapp/shared';
import { Injectable } from '@nestjs/common';

import { ContentService } from '../content/content.service';

import { GetProgramsQueryDto } from './dto';

@Injectable()
export class ProgramsService {
  constructor(private readonly contentService: ContentService) {}

  async listPrograms(query: GetProgramsQueryDto): Promise<ProgramListResponse> {
    const normalizedQuery = query.q?.trim().toLowerCase() ?? '';
    const series = await this.contentService.listSeries();
    const filteredPrograms = series
      .filter((item) => this.matchesQuery(item, normalizedQuery))
      .map((item) => this.toSummary(item));
    const limit = Number.isFinite(query.limit) ? query.limit : DEFAULT_PROGRAMS_LIMIT;

    return {
      items: filteredPrograms.slice(0, limit),
      total: filteredPrograms.length,
      query: query.q?.trim() ?? '',
    };
  }

  async getProgramById(id: string): Promise<ProgramDetail> {
    const program = await this.contentService.getSeriesDetail(id);
    return this.toDetail(program);
  }

  private matchesQuery(program: Series, query: string) {
    if (!query) {
      return true;
    }

    const searchableText = [
      program.title,
      program.shortDescription || program.description,
      program.overview || program.description,
      ...(program.highlights ?? []),
      ...(program.tags ?? []).map((tag) => tag.name),
    ]
      .join(' ')
      .toLowerCase();

    return searchableText.includes(query);
  }

  private toSummary(series: Series): ProgramSummary {
    return {
      id: series.id,
      name: series.title,
      short_description: series.shortDescription || series.description,
      images: {
        small: series.cardImageUrl || series.coverImageUrl,
        large: series.coverImageUrl,
      },
      tags: series.tags ?? [],
      content_count: series.episodeCount,
      created_at: series.publishedAt,
      accent: series.accent ?? '#f6253b',
    };
  }

  private toDetail(series: SeriesWithEpisodes): ProgramDetail {
    return {
      ...this.toSummary(series),
      overview: series.overview || series.description,
      highlights: series.highlights ?? [],
      episodes: series.episodes.map((episode) => ({
        id: episode.id,
        index: episode.index,
        title: episode.title,
        duration_seconds: episode.durationSeconds,
        vid: episode.vid,
        thumbnail_url: episode.thumbnailUrl,
        price_beans: episode.priceBeans,
        is_free: episode.isFree,
      })),
    };
  }
}
