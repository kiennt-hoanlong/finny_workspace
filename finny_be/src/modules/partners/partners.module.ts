import { Module } from '@nestjs/common';
import { PartnerGroupsController } from './partner-groups.controller';
import { PartnerGroupsService } from './partner-groups.service';
import { PartnersController } from './partners.controller';
import { PartnersService } from './partners.service';

/** FIN-03: the partner directory shared by both companies. */
@Module({
  controllers: [PartnersController, PartnerGroupsController],
  providers: [PartnersService, PartnerGroupsService],
})
export class PartnersModule {}
