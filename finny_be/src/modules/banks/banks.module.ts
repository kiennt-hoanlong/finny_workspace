import { Module } from '@nestjs/common';
import { BanksController } from './banks.controller';
import { BanksService } from './banks.service';

/** The bank catalogue that partner accounts, and later employee accounts, point to. */
@Module({
  controllers: [BanksController],
  providers: [BanksService],
})
export class BanksModule {}
