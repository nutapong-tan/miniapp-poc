import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';

import { type RequestWithSession, SessionGuard } from '../auth/session.guard';

import { CreateOrderDto } from './dto';
import { IapService } from './iap.service';

@Controller('iap')
@UseGuards(SessionGuard)
export class IapController {
  constructor(private readonly iapService: IapService) {}

  @Post('create-order')
  async createOrder(@Req() req: RequestWithSession, @Body() dto: CreateOrderDto) {
    return this.iapService.createOrder(req.session.sub, dto.episodeId);
  }
}
