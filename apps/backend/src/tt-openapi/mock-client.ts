import { createHmac, randomUUID } from 'node:crypto';

import type { TTOpenApiClient } from './client';
import type {
  CreateIapOrderParams,
  CreateIapOrderResult,
  ExchangeCodeResult,
  WebhookVerifyParams,
} from './types';

const MOCK_WEBHOOK_SECRET = 'mock-webhook-secret-for-local-dev';

export class MockTTOpenApiClient implements TTOpenApiClient {
  async exchangeCode(code: string): Promise<ExchangeCodeResult> {
    return {
      accessToken: `mock-access-token-${code.slice(0, 8)}`,
      openId: `mock-open-${createHash(code)}`,
      expiresInSeconds: 86_400,
      refreshToken: `mock-refresh-token-${code.slice(0, 8)}`,
    };
  }

  async createIapOrder(params: CreateIapOrderParams): Promise<CreateIapOrderResult> {
    return {
      ttOrderId: `mock-tt-order-${randomUUID()}`,
      signature: `mock-sig-${createHash(params.tradeOrderId)}`,
      payParams: {
        trade_order_id: params.tradeOrderId,
        token_amount: String(params.tokenAmount),
        is_sandbox: 'true',
      },
    };
  }

  verifyWebhookSignature(params: WebhookVerifyParams): boolean {
    const expected = createHmac('sha256', MOCK_WEBHOOK_SECRET)
      .update(`${params.timestamp}.${params.rawBody}`)
      .digest('hex');

    return expected === params.signature;
  }
}

function createHash(input: string): string {
  return createHmac('sha256', 'mock-salt').update(input).digest('hex').slice(0, 16);
}
