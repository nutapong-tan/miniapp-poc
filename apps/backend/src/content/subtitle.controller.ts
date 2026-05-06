import { Controller, Get, Header, Logger, Param, Query, Res } from '@nestjs/common';

import { ByteplusVodService } from '../byteplus/byteplus-vod.service';

import { ContentService } from './content.service';

@Controller('content/subtitle')
export class SubtitleController {
  private readonly logger = new Logger(SubtitleController.name);

  constructor(
    private readonly byteplus: ByteplusVodService,
    private readonly contentService: ContentService,
  ) {}

  @Get('mock/:episodeId/:subtitleId')
  @Header('Cache-Control', 'no-store, max-age=0')
  @Header('Content-Type', 'text/vtt; charset=utf-8')
  async getMockSubtitle(
    @Param('episodeId') episodeId: string,
    @Param('subtitleId') subtitleId: string,
    @Res() res: { status: (code: number) => any; type: (value: string) => any; send: (value: unknown) => any },
  ) {
    try {
      const body = await this.contentService.getMockSubtitleBody(episodeId, subtitleId);
      return res.status(200).send(ensureVttHeader(body));
    } catch (error) {
      this.logger.error(`mock subtitle ${episodeId}/${subtitleId} failed: ${String(error)}`);
      return res.status(404).type('application/json').send({
        error: 'Mock subtitle not found',
      });
    }
  }

  @Get()
  @Header('Cache-Control', 'no-store, max-age=0')
  @Header('Content-Type', 'text/vtt; charset=utf-8')
  async getSubtitle(
    @Query('vid') vid: string,
    @Query('sid') sid: string,
    @Res() res: { status: (code: number) => any; type: (value: string) => any; send: (value: unknown) => any },
  ) {
    if (!vid || !sid) {
      return res.status(400).type('application/json').send({
        error: "Missing 'vid' or 'sid' query param",
      });
    }

    try {
      const subtitles = await this.byteplus.getSubtitles(vid);
      const match = subtitles.find((subtitle) => subtitle.id === sid);
      if (!match) {
        return res.status(404).type('application/json').send({
          error: `Subtitle '${sid}' not found for vid '${vid}'`,
        });
      }

      const upstream = await fetch(match.rawUrl);
      if (!upstream.ok) {
        return res.status(502).type('application/json').send({
          error: `Upstream fetch failed: HTTP ${upstream.status}`,
        });
      }

      const raw = await upstream.text();
      const vtt = match.format === 'srt' ? srtToVtt(raw) : ensureVttHeader(raw);
      return res.status(200).send(vtt);
    } catch (error) {
      this.logger.error(`subtitle proxy ${vid}/${sid} failed: ${String(error)}`);
      return res.status(500).type('application/json').send({
        error: 'Failed to fetch subtitle',
      });
    }
  }
}

function srtToVtt(srt: string) {
  const stripped = srt.replace(/^\uFEFF/, '');
  const patched = stripped.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
  return `WEBVTT\n\n${patched}`;
}

function ensureVttHeader(body: string) {
  const stripped = body.replace(/^\uFEFF/, '');
  return /^WEBVTT/.test(stripped) ? stripped : `WEBVTT\n\n${stripped}`;
}
