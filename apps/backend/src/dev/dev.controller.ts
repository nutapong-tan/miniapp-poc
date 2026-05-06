import { randomUUID } from 'node:crypto';

import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Inject,
  Logger,
  NotFoundException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FieldValue, Firestore } from '@google-cloud/firestore';

import { type RequestWithSession, SessionGuard } from '../auth/session.guard';
import { type EpisodeDoc, episodesCol, ordersCol, unlockId, unlocksCol } from '../firestore/collections';
import { FIRESTORE } from '../firestore/firestore.module';
import { IapService } from '../iap/iap.service';

import { GrantUnlockDto, SimulatePaymentDto } from './dto';

@Controller('dev')
@UseGuards(SessionGuard)
export class DevController {
  private readonly logger = new Logger(DevController.name);

  constructor(
    private readonly config: ConfigService,
    @Inject(FIRESTORE) private readonly firestore: Firestore,
    private readonly iapService: IapService,
  ) {}

  @Post('grant-unlock')
  async grantUnlock(@Req() req: RequestWithSession, @Body() dto: GrantUnlockDto) {
    this.assertEnabled();

    const episodeSnapshot = await episodesCol(this.firestore).doc(dto.episodeId).get();
    if (!episodeSnapshot.exists) {
      throw new NotFoundException(`Episode ${dto.episodeId} not found`);
    }

    const episode = episodeSnapshot.data() as EpisodeDoc;
    if (episode.isFree) {
      throw new BadRequestException('Episode is free; no unlock needed');
    }

    const unlockRef = unlocksCol(this.firestore).doc(unlockId(req.session.sub, dto.episodeId));
    await unlockRef.set(
      {
        userId: req.session.sub,
        episodeId: dto.episodeId,
        orderId: null,
        createdAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    this.logger.warn(`[DEV] grant-unlock user=${req.session.sub} episode=${dto.episodeId}`);
    return { ok: true, episodeId: dto.episodeId };
  }

  @Post('simulate-payment')
  async simulatePayment(@Body() dto: SimulatePaymentDto) {
    this.assertEnabled();

    const orderSnapshot = await ordersCol(this.firestore).doc(dto.tradeOrderId).get();
    if (!orderSnapshot.exists) {
      throw new NotFoundException(`Order ${dto.tradeOrderId} not found`);
    }

    const ttOrderId = `dev-sim-${randomUUID()}`;
    await this.iapService.markOrderPaid(dto.tradeOrderId, ttOrderId);

    this.logger.warn(`[DEV] simulate-payment trade=${dto.tradeOrderId}`);
    return {
      ok: true,
      tradeOrderId: dto.tradeOrderId,
      ttOrderId,
    };
  }

  private assertEnabled() {
    if (this.config.get<string>('TT_MOCK', 'true') !== 'true') {
      throw new ForbiddenException('Dev endpoints disabled when TT_MOCK !== true');
    }
  }
}
