import { Module } from '@nestjs/common';
import { CryptoModule } from '../../common/crypto/crypto.module';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { EmployeeAccessService } from './employee-access.service';
import { EmployeeFormChecksService } from './employee-form-checks.service';
import { EmployeeLifecycleService } from './employee-lifecycle.service';
import { EmployeeProfileService } from './employee-profile.service';
import { EmployeeReadsService } from './employee-reads.service';
import { EmployeeWritesService } from './employee-writes.service';
import { EmployeesController } from './employees.controller';
import { BankDocumentsService } from './payroll/bank-documents.service';
import { PayrollRequestDecisionsService } from './payroll/payroll-request-decisions.service';
import { PayrollRequestReadsService } from './payroll/payroll-request-reads.service';
import { PayrollRequestSubmissionsService } from './payroll/payroll-request-submissions.service';
import { PayrollRequestsController } from './payroll/payroll-requests.controller';
import { PriorLeaverWritesService } from './prior-leaver-writes.service';

/**
 * "Nhân viên" (FIN-01 UC 4.8): employee records and their payroll account requests, which a new
 * record may start with (step 4).
 */
@Module({
  imports: [
    CryptoModule,
    StorageModule,
    AuthModule,
    AuditLogModule,
    AccessControlModule,
    NotificationsModule,
  ],
  controllers: [EmployeesController, PayrollRequestsController],
  providers: [
    EmployeeAccessService,
    EmployeeReadsService,
    EmployeeFormChecksService,
    EmployeeWritesService,
    PriorLeaverWritesService,
    EmployeeLifecycleService,
    EmployeeProfileService,
    BankDocumentsService,
    PayrollRequestSubmissionsService,
    PayrollRequestDecisionsService,
    PayrollRequestReadsService,
  ],
  exports: [EmployeeAccessService, EmployeeProfileService],
})
export class EmployeesModule {}
