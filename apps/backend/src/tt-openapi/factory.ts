import type { TTOpenApiClient } from './client';
import { HttpTTOpenApiClient } from './http-client';
import { MockTTOpenApiClient } from './mock-client';

export interface TTOpenApiClientConfig {
  mode: 'mock' | 'http';
  baseUrl?: string;
  clientKey?: string;
  clientSecret?: string;
  webhookSigningSecret?: string;
}

export function createTTOpenApiClient(config: TTOpenApiClientConfig): TTOpenApiClient {
  if (config.mode === 'mock') {
    return new MockTTOpenApiClient();
  }

  if (
    !config.baseUrl ||
    !config.clientKey ||
    !config.clientSecret ||
    !config.webhookSigningSecret
  ) {
    throw new Error(
      'TT OpenAPI http mode requires baseUrl, clientKey, clientSecret, and webhookSigningSecret',
    );
  }

  return new HttpTTOpenApiClient({
    baseUrl: config.baseUrl,
    clientKey: config.clientKey,
    clientSecret: config.clientSecret,
    webhookSigningSecret: config.webhookSigningSecret,
  });
}
