import { randomUUID } from 'node:crypto';

import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { FieldValue, Firestore } from '@google-cloud/firestore';
import type { CreateOrderResponse } from '@miniapp/shared';

import {
  type EpisodeDoc,
  type OrderDoc,
  type SeriesDoc,
  episodesCol,
  ordersCol,
  seriesCol,
  unlockId,
  unlocksCol,
} from '../firestore/collections';
import { FIRESTORE } from '../firestore/firestore.module';
import type { TTOpenApiClient } from '../tt-openapi/client';
import { TT_OPENAPI_CLIENT } from '../tt-openapi/tt-openapi.module';

@Injectable()
export class IapService {
  constructor(
    @Inject(FIRESTORE) private readonly firestore: Firestore,
    @Inject(TT_OPENAPI_CLIENT) private readonly ttClient: TTOpenApiClient,
  ) {}

  async createOrder(userId: string, episodeId: string): Promise<CreateOrderResponse> {
    const episodeSnapshot = await episodesCol(this.firestore).doc(episodeId).get();
    if (!episodeSnapshot.exists) {
      throw new NotFoundException(`Episode ${episodeId} not found`);
    }

    const episode = episodeSnapshot.data() as EpisodeDoc;
    if (episode.isFree) {
      throw new BadRequestException('Episode is free; no payment required');
    }

    const unlockSnapshot = await unlocksCol(this.firestore).doc(unlockId(userId, episodeId)).get();
    if (unlockSnapshot.exists) {
      throw new BadRequestException('Episode already unlocked');
    }

    const seriesSnapshot = await seriesCol(this.firestore).doc(episode.seriesId).get();
    const seriesTitle = seriesSnapshot.exists ? (seriesSnapshot.data() as SeriesDoc).title : 'Drama';
    const tradeOrderId = randomUUID();
    const ttOrder = await this.ttClient.createIapOrder({
      tradeOrderId,
      openId: userId,
      tokenAmount: episode.priceBeans,
      productTitle: `${seriesTitle} - ${episode.title}`,
      productDescription: `Unlock ${episode.title}`,
    });
    const now = FieldValue.serverTimestamp();

    await ordersCol(this.firestore).doc(tradeOrderId).set({
      tradeOrderId,
      ttOrderId: ttOrder.ttOrderId,
      userId,
      episodeId,
      amountBeans: episode.priceBeans,
      status: 'PENDING',
      isSandbox: ttOrder.payParams.is_sandbox === 'true',
      createdAt: now,
      updatedAt: now,
    });

    return {
      tradeOrderId,
      ttOrderId: ttOrder.ttOrderId,
      amountBeans: episode.priceBeans,
      signature: ttOrder.signature,
      payParams: ttOrder.payParams,
    };
  }

  async markOrderPaid(tradeOrderId: string, ttOrderId: string): Promise<void> {
    const orderRef = ordersCol(this.firestore).doc(tradeOrderId);

    await this.firestore.runTransaction(async (transaction) => {
      const orderSnapshot = await transaction.get(orderRef);
      if (!orderSnapshot.exists) {
        throw new NotFoundException(`Order ${tradeOrderId} not found`);
      }

      const order = orderSnapshot.data() as OrderDoc;
      if (order.status === 'PAID') {
        return;
      }

      transaction.update(orderRef, {
        status: 'PAID',
        ttOrderId,
        updatedAt: FieldValue.serverTimestamp(),
      });

      const unlockRef = unlocksCol(this.firestore).doc(unlockId(order.userId, order.episodeId));
      transaction.set(
        unlockRef,
        {
          userId: order.userId,
          episodeId: order.episodeId,
          orderId: tradeOrderId,
          createdAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    });
  }
}
