import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { ByteplusModule } from '../byteplus/byteplus.module';
import { IapModule } from '../iap/iap.module';

import { ContentController } from './content.controller';
import { ContentService } from './content.service';
import { SubtitleController } from './subtitle.controller';

@Module({
  imports: [AuthModule, ByteplusModule, IapModule],
  controllers: [ContentController, SubtitleController],
  providers: [ContentService],
  exports: [ContentService],
})
export class ContentModule {}
