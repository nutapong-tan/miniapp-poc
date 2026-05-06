import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface PlayInfo {
  MainPlayUrl?: string;
  BackupPlayUrl?: string;
  Format?: string;
  Codec?: string;
  Definition?: string;
  Quality?: string;
  Bitrate?: number;
  Width?: number;
  Height?: number;
}

interface SubtitleInfoRaw {
  SubtitleId?: string;
  FileId?: string;
  Language?: string;
  LanguageId?: number;
  Format?: string;
  SubtitleUrl?: string;
  Title?: string;
  Tag?: string;
  Status?: string;
}

interface ServiceHandle {
  setAccessKeyId: (value: string) => void;
  setSecretKey: (value: string) => void;
  setRegion?: (value: string) => void;
  setHost?: (value: string) => void;
  GetPlayInfo: (query: unknown) => Promise<{
    Result?: { PlayInfoList?: PlayInfo[] };
  }>;
  GetSubtitleInfoList: (query: unknown) => Promise<{
    Result?: {
      SubtitleInfoList?: SubtitleInfoRaw[];
      FileSubtitleInfoList?: Array<{
        FileId?: string;
        SubtitleInfoList?: SubtitleInfoRaw[];
      }>;
    };
  }>;
}

export interface QualityVariant {
  label: string;
  definition: string;
  height?: number;
  width?: number;
  bitrate?: number;
  url: string;
}

export interface SubtitleVariant {
  id: string;
  language: string;
  label: string;
  format: string;
  rawUrl: string;
}

@Injectable()
export class ByteplusVodService {
  private readonly logger = new Logger(ByteplusVodService.name);
  private readonly ak: string | undefined;
  private readonly sk: string | undefined;
  private readonly region: string;
  private readonly host: string | undefined;
  private servicePromise: Promise<ServiceHandle> | null = null;

  constructor(config: ConfigService) {
    this.ak = config.get<string>('BYTEPLUS_AK')?.trim() || undefined;
    this.sk = config.get<string>('BYTEPLUS_SK')?.trim() || undefined;
    this.region = config.get<string>('BYTEPLUS_REGION')?.trim() || 'ap-southeast-1';
    this.host = config.get<string>('BYTEPLUS_HOST')?.trim() || undefined;

    if (!this.ak || !this.sk) {
      this.logger.warn('BYTEPLUS_AK/SK not set — playback requests will fail until configured');
    }
  }

  async getPlayInfo(vid: string): Promise<QualityVariant[]> {
    const service = await this.getService();
    const response = await service.GetPlayInfo({
      Vid: vid,
      Format: 'HLS',
      Ssl: '1',
    });

    const list = response.Result?.PlayInfoList ?? [];
    if (!list.length) {
      throw new Error(`No playable streams returned for vid=${vid}`);
    }

    return [...list]
      .sort((left, right) => (right.Bitrate ?? 0) - (left.Bitrate ?? 0))
      .map((item): QualityVariant | null => {
        const url = item.MainPlayUrl ?? item.BackupPlayUrl;
        if (!url) {
          return null;
        }

        return {
          label: formatQualityLabel(item),
          definition: item.Definition ?? item.Quality ?? '',
          height: item.Height,
          width: item.Width,
          bitrate: item.Bitrate,
          url,
        };
      })
      .filter((item): item is QualityVariant => item !== null);
  }

  async getSubtitles(vid: string): Promise<SubtitleVariant[]> {
    let response;
    try {
      const service = await this.getService();
      response = await service.GetSubtitleInfoList({
        Vid: vid,
        Status: 'Published',
        Ssl: '1',
      });
    } catch (error) {
      this.logger.warn(`getSubtitles(${vid}) failed: ${String(error)}`);
      return [];
    }

    const rawList: SubtitleInfoRaw[] = [
      ...(response.Result?.SubtitleInfoList ?? []),
      ...((response.Result?.FileSubtitleInfoList ?? []).flatMap((item) => item.SubtitleInfoList ?? [])),
    ];

    const seen = new Set<string>();
    const unique = rawList.filter((item) => {
      const key = `${item.SubtitleId ?? ''}|${item.Language ?? ''}`;
      if (seen.has(key)) {
        return false;
      }

      seen.add(key);
      return true;
    });

    return unique
      .filter((item): item is SubtitleInfoRaw & { SubtitleUrl: string } => typeof item.SubtitleUrl === 'string')
      .map((item, index) => ({
        id: item.SubtitleId ?? item.FileId ?? String(index),
        language: normalizeLang(item.Language),
        label: item.Title?.trim() || item.Tag?.trim() || item.Language || normalizeLang(item.Language),
        format: (item.Format ?? 'srt').toLowerCase(),
        rawUrl: item.SubtitleUrl,
      }));
  }

  private async getService(): Promise<ServiceHandle> {
    if (!this.servicePromise) {
      this.servicePromise = this.initService().catch((error) => {
        this.servicePromise = null;
        throw error;
      });
    }

    return this.servicePromise;
  }

  private async initService(): Promise<ServiceHandle> {
    if (!this.ak || !this.sk) {
      throw new Error('BYTEPLUS_AK and BYTEPLUS_SK env vars are required');
    }

    const module = (await import('@byteplus/vcloud-sdk-nodejs')) as {
      vodOpenapi: { defaultService: ServiceHandle };
    };
    const service = module.vodOpenapi.defaultService;
    service.setAccessKeyId(this.ak);
    service.setSecretKey(this.sk);
    service.setRegion?.(this.region);
    if (this.host) {
      service.setHost?.(this.host);
    }

    return service;
  }
}

function formatQualityLabel(item: PlayInfo): string {
  if (item.Height && item.Width) {
    return `${Math.min(item.Height, item.Width)}p`;
  }

  if (item.Height) {
    return `${item.Height}p`;
  }

  if (item.Definition) {
    return /^\d+$/.test(item.Definition) ? `${item.Definition}p` : item.Definition;
  }

  if (item.Quality) {
    return item.Quality;
  }

  if (item.Bitrate) {
    return `${Math.round(item.Bitrate / 1000)} kbps`;
  }

  return 'Unknown';
}

function normalizeLang(raw?: string): string {
  if (!raw) {
    return 'und';
  }

  const lower = raw.toLowerCase();
  if (lower.startsWith('tha')) return 'th';
  if (lower.startsWith('cmn') || lower.startsWith('zho') || lower.startsWith('chi')) return 'zh';
  if (lower.startsWith('eng')) return 'en';
  if (lower.startsWith('jpn') || lower.startsWith('jap')) return 'ja';
  if (lower.startsWith('kor')) return 'ko';
  if (lower.startsWith('vie')) return 'vi';
  if (lower.startsWith('ind')) return 'id';
  if (lower.startsWith('may') || lower.startsWith('msa')) return 'ms';

  const first = lower.split(/[-_]/)[0] ?? '';
  return first.length === 2 ? first : first.slice(0, 2) || 'und';
}
