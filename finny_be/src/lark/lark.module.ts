import { Module } from '@nestjs/common';
import { LarkClient } from './lark-client';
import { LarkService } from './lark.service';

@Module({
  providers: [LarkClient, LarkService],
  exports: [LarkService],
})
export class LarkModule {}
