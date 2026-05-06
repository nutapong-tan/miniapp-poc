import { createHmac } from 'node:crypto';

import type { TTOpenApiClient } from './client';
import type {
  CreateIapOrderParams,
  CreateIapOrderResult,
  ExchangeCodeResult,
  WebhookVerifyParams,
} from './types';

export interface HttpTTOpenApiClientConfig {
  baseUrl: string;
  clientKey: string;
  clientSecret: string;
  webhookSigningSecret: string;
}

export class HttpTTOpenApiClient implements TTOpenApiClient {
  constructor(private readonly config: HttpTTOpenApiClientConfig) {}

  async exchangeCode(code: string): Promise<ExchangeCodeResult> {
    const url = new URL('/v2/oauth/token/', this.config.baseUrl);
    const body = new URLSearchParams({
      client_key: this.config.clientKey,
      client_secret: this.config.clientSecret,
      code,
      grant_type: 'authorization_code',
    });

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    if (!response.ok) {
      throw new Error(`TT OAuth exchange failed: ${response.status} ${await response.text()}`);
    }

    const data = (await response.json()) as {
      access_token: string;
      open_id: string;
      expires_in: number;
      refresh_token: string;
    };

    return {
      accessToken: data.access_token,
      openId: data.open_id,
      expiresInSeconds: data.expires_in,
      refreshToken: data.refresh_token,
    };
  }

  async createIapOrder(params: CreateIapOrderParams): Promise<CreateIapOrderResult> {
    const url = new URL('/api/iap/v1/order/create', this.config.baseUrl);
    const body = {
      client_key: this.config.clientKey,
      open_id: params.openId,
      trade_order_id: params.tradeOrderId,
      token_amount: params.tokenAmount,
      product_title: params.productTitle,
      product_description: params.productDescription,
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`TT IAP create order failed: ${response.status} ${await response.text()}`);
    }

    const data = (await response.json()) as {
      tt_order_id: string;
      signature: string;
      pay_params: Record<string, string>;
    };

    return {
      ttOrderId: data.tt_order_id,
      signature: data.signature,
      payParams: data.pay_params,
    };
  }

  verifyWebhookSignature(params: WebhookVerifyParams): boolean {
    const expected = createHmac('sha256', this.config.webhookSigningSecret)
      .update(`${params.timestamp}.${params.rawBody}`)
      .digest('hex');

    return timingSafeEqual(expected, params.signature);
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }

  let result = 0;
  for (let index = 0; index < a.length; index += 1) {
    result |= a.charCodeAt(index) ^ b.charCodeAt(index);
  }

  return result === 0;
}
