import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { CustodianNoticesService } from './custodian-notices.service';

/** FIN-01 QT-37.3: what happens to the cash sources of a custodian who stops being eligible. */
@Module({
  imports: [NotificationsModule],
  providers: [CustodianNoticesService],
  exports: [CustodianNoticesService],
})
export class CustodiansModule {}
