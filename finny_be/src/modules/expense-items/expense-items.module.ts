import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { ExpenseItemChangesService } from './expense-item-changes.service';
import { ExpenseItemReadsService } from './expense-item-reads.service';
import { ExpenseItemStatusService } from './expense-item-status.service';
import { ExpenseItemWritesService } from './expense-item-writes.service';
import { ExpenseItemsController } from './expense-items.controller';

/** "Hạng mục chi phí" (FIN-02 UC 4.8, 4.9). */
@Module({
  imports: [AuthModule, AuditLogModule, AccessControlModule],
  controllers: [ExpenseItemsController],
  providers: [
    ExpenseItemReadsService,
    ExpenseItemChangesService,
    ExpenseItemWritesService,
    ExpenseItemStatusService,
  ],
  exports: [ExpenseItemReadsService],
})
export class ExpenseItemsModule {}
