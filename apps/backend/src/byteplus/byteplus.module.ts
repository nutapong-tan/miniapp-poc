import { Module } from '@nestjs/common';

import { ByteplusVodService } from './byteplus-vod.service';

@Module({
  providers: [ByteplusVodService],
  exports: [ByteplusVodService],
})
export class ByteplusModule {}
