import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { IapModule } from '../iap/iap.module';

import { DevController } from './dev.controller';

@Module({
  imports: [AuthModule, IapModule],
  controllers: [DevController],
})
export class DevModule {}
