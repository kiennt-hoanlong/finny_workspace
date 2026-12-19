import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ScheduledJobsService } from '../../common/jobs/scheduled-jobs.service';
import { ApprovalsService } from './approvals.service';

/** Never renamed once it has run: its row in `scheduled_jobs`. */
const DAILY_REMINDERS = 'approval-request-reminders';

/** FIN-21 4.9 3a, QT-38.2: at 08:00 the deciders of requests waiting too long are reminded. */
@Injectable()
export class ApprovalRemindersService implements OnModuleInit {
  private readonly logger = new Logger(ApprovalRemindersService.name);

  constructor(
    private readonly jobs: ScheduledJobsService,
    private readonly approvals: ApprovalsService,
  ) {}

  onModuleInit(): void {
    this.jobs.register({
      name: DAILY_REMINDERS,
      at: { hour: 8, minute: 0 },
      run: async () => {
        const reminded = await this.approvals.remindDue(new Date());
        this.logger.log(`Approval reminders: ${reminded} requests reminded`);
      },
    });
  }
}
