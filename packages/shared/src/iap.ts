export type OrderStatus = "PENDING" | "PAID" | "FAILED" | "REFUNDED";

export interface CreateOrderRequest {
  episodeId: string;
}

export interface CreateOrderResponse {
  tradeOrderId: string;
  ttOrderId: string;
  amountBeans: number;
  signature: string;
  payParams: Record<string, string>;
}
