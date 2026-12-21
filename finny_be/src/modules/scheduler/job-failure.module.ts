import { Module } from '@nestjs/common';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { JobFailureService } from './job-failure.service';

/** Apart from the scheduler, for a module that does work in the background and that it calls. */
@Module({
  imports: [AuditLogModule, NotificationsModule],
  providers: [JobFailureService],
  exports: [JobFailureService],
})
export class JobFailureModule {}
