import { Module } from '@nestjs/common';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { JournalModule } from '../journal/journal.module';
import { ProjectCustomersService } from './project-customers.service';
import { ProjectReadsService } from './project-reads.service';
import { ProjectStatusService } from './project-status.service';
import { ProjectSubItemsService } from './project-sub-items.service';
import { ProjectVersionsService } from './project-versions.service';
import { ProjectWritesService } from './project-writes.service';
import { ProjectsController } from './projects.controller';

/** "Dự án" and their sub items (FIN-02 UC 4.15). */
@Module({
  imports: [AuthModule, AuditLogModule, AccessControlModule, JournalModule],
  controllers: [ProjectsController],
  providers: [
    ProjectReadsService,
    ProjectWritesService,
    ProjectStatusService,
    ProjectSubItemsService,
    ProjectVersionsService,
    ProjectCustomersService,
  ],
  exports: [ProjectCustomersService],
})
export class ProjectsModule {}
