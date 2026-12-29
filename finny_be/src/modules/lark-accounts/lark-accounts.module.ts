import { Module } from '@nestjs/common';
import { LarkLinksService } from './lark-links.service';

/** The Lark account of each user: what sending notices, linking and signing in all read. */
@Module({
  providers: [LarkLinksService],
  exports: [LarkLinksService],
})
export class LarkAccountsModule {}
