export interface ExchangeCodeResult {
  accessToken: string;
  openId: string;
  expiresInSeconds: number;
  refreshToken: string;
}

export interface CreateIapOrderParams {
  tradeOrderId: string;
  openId: string;
  tokenAmount: number;
  productTitle: string;
  productDescription: string;
}

export interface CreateIapOrderResult {
  ttOrderId: string;
  signature: string;
  payParams: Record<string, string>;
}

export interface WebhookVerifyParams {
  rawBody: string;
  signature: string;
  timestamp: string;
}
