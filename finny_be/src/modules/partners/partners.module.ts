import { Module } from '@nestjs/common';
import { PartnerBankAccountsController } from './partner-bank-accounts.controller';
import { PartnerBankAccountsService } from './partner-bank-accounts.service';
import { PartnerGroupsController } from './partner-groups.controller';
import { PartnerGroupsService } from './partner-groups.service';
import { PartnerMergeService } from './partner-merge.service';
import { PartnersController } from './partners.controller';
import { PartnersService } from './partners.service';

/** FIN-03: the partner directory shared by both companies. */
@Module({
  controllers: [PartnersController, PartnerGroupsController, PartnerBankAccountsController],
  providers: [
    PartnersService,
    PartnerGroupsService,
    PartnerMergeService,
    PartnerBankAccountsService,
  ],
})
export class PartnersModule {}
