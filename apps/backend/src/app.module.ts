import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import path from 'node:path';

import { AuthModule } from './auth/auth.module';
import { ByteplusModule } from './byteplus/byteplus.module';
import { ContentModule } from './content/content.module';
import { DevModule } from './dev/dev.module';
import { FirestoreModule } from './firestore/firestore.module';
import { HealthController } from './health.controller';
import { IapModule } from './iap/iap.module';
import { ProgramsModule } from './programs/programs.module';
import { TTOpenApiModule } from './tt-openapi/tt-openapi.module';

const rootEnvPath = path.resolve(__dirname, '../../..', '.env');

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: rootEnvPath,
    }),
    FirestoreModule,
    ByteplusModule,
    TTOpenApiModule,
    AuthModule,
    ContentModule,
    IapModule,
    DevModule,
    ProgramsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
