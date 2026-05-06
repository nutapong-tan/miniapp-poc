import { Inject, Injectable } from '@nestjs/common';
import { FieldValue, Firestore } from '@google-cloud/firestore';
import type { SilentLoginResponse } from '@miniapp/shared';

import { type UserDoc, usersCol } from '../firestore/collections';
import { FIRESTORE } from '../firestore/firestore.module';
import type { TTOpenApiClient } from '../tt-openapi/client';
import { TT_OPENAPI_CLIENT } from '../tt-openapi/tt-openapi.module';

import { SessionTokenService } from './session-token.service';

export interface SessionPayload {
  sub: string;
  ttOpenId: string;
}

@Injectable()
export class AuthService {
  constructor(
    @Inject(FIRESTORE) private readonly firestore: Firestore,
    @Inject(TT_OPENAPI_CLIENT) private readonly ttClient: TTOpenApiClient,
    private readonly sessionTokenService: SessionTokenService,
  ) {}

  async silentLogin(code: string): Promise<SilentLoginResponse> {
    const exchange = await this.ttClient.exchangeCode(code);
    const userRef = usersCol(this.firestore).doc(exchange.openId);
    const snapshot = await userRef.get();
    const now = FieldValue.serverTimestamp();

    if (!snapshot.exists) {
      await userRef.set({
        ttOpenId: exchange.openId,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      await userRef.update({ updatedAt: now });
    }

    const sessionToken = await this.sessionTokenService.signAsync({
      sub: exchange.openId,
      ttOpenId: exchange.openId,
    });
    const decoded = this.sessionTokenService.decode<{ exp: number }>(sessionToken);

    return {
      sessionToken,
      expiresAt: new Date(decoded.exp * 1000).toISOString(),
      user: {
        id: exchange.openId,
        ttOpenId: exchange.openId,
      },
    };
  }

  async getUser(userId: string): Promise<UserDoc | null> {
    const snapshot = await usersCol(this.firestore).doc(userId).get();
    return snapshot.exists ? (snapshot.data() as UserDoc) : null;
  }
}
