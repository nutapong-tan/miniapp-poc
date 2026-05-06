import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { createTTOpenApiClient, type TTOpenApiClientConfig } from './factory';

export const TT_OPENAPI_CLIENT = Symbol('TT_OPENAPI_CLIENT');

@Global()
@Module({
  providers: [
    {
      provide: TT_OPENAPI_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const baseConfig: TTOpenApiClientConfig = {
          mode: config.get<string>('TT_MOCK', 'true') === 'true' ? 'mock' : 'http',
        };

        if (baseConfig.mode === 'http') {
          baseConfig.baseUrl = config.getOrThrow<string>('TT_OPENAPI_BASE_URL');
          baseConfig.clientKey = config.getOrThrow<string>('TT_CLIENT_KEY');
          baseConfig.clientSecret = config.getOrThrow<string>('TT_CLIENT_SECRET');
          baseConfig.webhookSigningSecret = config.getOrThrow<string>('TT_WEBHOOK_SIGNING_SECRET');
        }

        return createTTOpenApiClient(baseConfig);
      },
    },
  ],
  exports: [TT_OPENAPI_CLIENT],
})
export class TTOpenApiModule {}
