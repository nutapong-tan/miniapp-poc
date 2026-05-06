import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Firestore } from '@google-cloud/firestore';
import type { Episode, EpisodePlaybackInfo, PlaybackSubtitle, Series, SeriesWithEpisodes } from '@miniapp/shared';

import { ByteplusVodService } from '../byteplus/byteplus-vod.service';
import {
  type EpisodeDoc,
  type MockPlaybackDoc,
  type SeriesDoc,
  episodesCol,
  seriesCol,
  unlockId,
  unlocksCol,
} from '../firestore/collections';
import { FIRESTORE } from '../firestore/firestore.module';

@Injectable()
export class ContentService {
  private readonly logger = new Logger(ContentService.name);

  constructor(
    @Inject(FIRESTORE) private readonly firestore: Firestore,
    private readonly byteplus: ByteplusVodService,
  ) {}

  async listSeries(): Promise<Series[]> {
    const snapshot = await seriesCol(this.firestore).orderBy('publishedAt', 'desc').get();
    if (snapshot.empty) {
      this.logger.warn(
        `Series collection is empty for project=${process.env.FIRESTORE_PROJECT_ID ?? 'unknown'} emulator=${process.env.FIRESTORE_EMULATOR_HOST ?? 'none'}`,
      );
    }

    return snapshot.docs.map((doc) => this.mapSeries(doc.id, doc.data() as SeriesDoc));
  }

  async getSeriesDetail(seriesId: string): Promise<SeriesWithEpisodes> {
    const seriesSnapshot = await seriesCol(this.firestore).doc(seriesId).get();
    if (!seriesSnapshot.exists) {
      throw new NotFoundException(`Series ${seriesId} not found`);
    }

    const episodesSnapshot = await episodesCol(this.firestore)
      .where('seriesId', '==', seriesId)
      .orderBy('index', 'asc')
      .get();

    return {
      ...this.mapSeries(seriesSnapshot.id, seriesSnapshot.data() as SeriesDoc),
      episodes: episodesSnapshot.docs.map((doc) => this.mapEpisode(doc.id, doc.data() as EpisodeDoc)),
    };
  }

  async getPlaybackInfo(userId: string, episodeId: string): Promise<EpisodePlaybackInfo> {
    const episodeSnapshot = await episodesCol(this.firestore).doc(episodeId).get();
    if (!episodeSnapshot.exists) {
      throw new NotFoundException(`Episode ${episodeId} not found`);
    }

    const episode = episodeSnapshot.data() as EpisodeDoc;
    const isFree = episode.isFree;
    let unlocked = isFree;

    if (!isFree) {
      const unlockSnapshot = await unlocksCol(this.firestore).doc(unlockId(userId, episodeId)).get();
      unlocked = unlockSnapshot.exists;
    }

    if (!unlocked) {
      return {
        episodeId,
        unlocked: false,
        videoUrl: null,
        qualities: [],
        subtitles: [],
      };
    }

    if (!episode.vid) {
      if (episode.mockPlayback) {
        return this.buildMockPlaybackInfo(episodeId, episode.mockPlayback);
      }

      this.logger.warn(`Episode ${episodeId} is unlocked but has no vid configured; returning empty playback.`);
      return this.buildEmptyPlaybackInfo(episodeId, true);
    }

    try {
      const [qualities, subtitles] = await Promise.all([
        this.byteplus.getPlayInfo(episode.vid),
        this.byteplus.getSubtitles(episode.vid),
      ]);

      return {
        episodeId,
        unlocked: true,
        videoUrl: qualities[0]?.url ?? null,
        qualities,
        subtitles: subtitles.map((subtitle) => ({
          id: subtitle.id,
          language: subtitle.language,
          label: subtitle.label,
          format: subtitle.format,
          url: `/content/subtitle?vid=${encodeURIComponent(episode.vid)}&sid=${encodeURIComponent(subtitle.id)}`,
        })),
      };
    } catch (error) {
      if (episode.mockPlayback) {
        this.logger.warn(
          `Falling back to mock playback for episode ${episodeId}: ${error instanceof Error ? error.message : String(error)}`,
        );
        return this.buildMockPlaybackInfo(episodeId, episode.mockPlayback);
      }

      throw error;
    }
  }

  async getMockSubtitleBody(episodeId: string, subtitleId: string): Promise<string> {
    const episodeSnapshot = await episodesCol(this.firestore).doc(episodeId).get();
    if (!episodeSnapshot.exists) {
      throw new NotFoundException(`Episode ${episodeId} not found`);
    }

    const episode = episodeSnapshot.data() as EpisodeDoc;
    const subtitle = episode.mockPlayback?.subtitles.find((item) => item.id === subtitleId);
    if (!subtitle) {
      throw new NotFoundException(`Mock subtitle ${subtitleId} not found for episode ${episodeId}`);
    }

    return subtitle.body;
  }

  private mapSeries(id: string, data: SeriesDoc): Series {
    const publishedAt = data.publishedAt ?? data.createdAt;

    return {
      id,
      title: data.title,
      description: data.description,
      shortDescription: data.shortDescription,
      overview: data.overview,
      highlights: data.highlights ?? [],
      tags: data.tags ?? [],
      accent: data.accent,
      coverImageUrl: data.coverImageUrl,
      cardImageUrl: data.cardImageUrl,
      episodeCount: data.episodeCount,
      publishedAt: publishedAt.toDate().toISOString(),
    };
  }

  private mapEpisode(id: string, data: EpisodeDoc): Episode {
    return {
      id,
      seriesId: data.seriesId,
      index: data.index,
      title: data.title,
      durationSeconds: data.durationSeconds,
      vid: data.vid,
      thumbnailUrl: data.thumbnailUrl,
      priceBeans: data.priceBeans,
      isFree: data.isFree,
    };
  }

  private buildEmptyPlaybackInfo(episodeId: string, unlocked: boolean): EpisodePlaybackInfo {
    return {
      episodeId,
      unlocked,
      videoUrl: null,
      qualities: [],
      subtitles: [],
    };
  }

  private buildMockPlaybackInfo(episodeId: string, mockPlayback: MockPlaybackDoc): EpisodePlaybackInfo {
    const subtitles: PlaybackSubtitle[] = mockPlayback.subtitles.map((subtitle) => ({
      id: subtitle.id,
      language: subtitle.language,
      label: subtitle.label,
      format: subtitle.format,
      url: `/content/subtitle/mock/${encodeURIComponent(episodeId)}/${encodeURIComponent(subtitle.id)}`,
    }));

    return {
      episodeId,
      unlocked: true,
      videoUrl: mockPlayback.qualities[0]?.url ?? null,
      qualities: mockPlayback.qualities,
      subtitles,
    };
  }
}
