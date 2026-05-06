import type {
  CreateIapOrderParams,
  CreateIapOrderResult,
  ExchangeCodeResult,
  WebhookVerifyParams,
} from './types';

export interface TTOpenApiClient {
  exchangeCode(code: string): Promise<ExchangeCodeResult>;
  createIapOrder(params: CreateIapOrderParams): Promise<CreateIapOrderResult>;
  verifyWebhookSignature(params: WebhookVerifyParams): boolean;
}
