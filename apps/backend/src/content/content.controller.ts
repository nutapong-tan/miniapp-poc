import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';

import { type RequestWithSession, SessionGuard } from '../auth/session.guard';

import { ContentService } from './content.service';

@Controller('content')
export class ContentController {
  constructor(private readonly contentService: ContentService) {}

  @Get('series')
  listSeries() {
    return this.contentService.listSeries();
  }

  @Get('series/:id')
  getSeries(@Param('id') id: string) {
    return this.contentService.getSeriesDetail(id);
  }

  @Get('episodes/:id/playback')
  @UseGuards(SessionGuard)
  getPlayback(@Req() req: RequestWithSession, @Param('id') id: string) {
    return this.contentService.getPlaybackInfo(req.session.sub, id);
  }
}
