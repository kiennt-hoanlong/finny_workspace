import { Module } from '@nestjs/common';
import { StorageModule } from '../../storage/storage.module';
import { AccessControlModule } from '../access-control/access-control.module';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { AuthModule } from '../auth/auth.module';
import { MisaAccountsModule } from '../misa-accounts/misa-accounts.module';
import { EntryImportCatalogueService } from './entry-import-catalogue.service';
import { EntryImportCheckService } from './entry-import-check.service';
import { EntryImportFileService } from './entry-import-file.service';
import { EntryImportsController } from './entry-imports.controller';
import { JournalModule } from './journal.module';

/**
 * "Bút toán nhập bù" (FIN-13 UC 4.17). Apart from `JournalModule`, which FIN-02 imports: this one
 * asks the lookup table of the old MISA accounts, and the modules of FIN-02 come before it.
 */
@Module({
  imports: [
    AccessControlModule,
    AuditLogModule,
    AuthModule,
    JournalModule,
    MisaAccountsModule,
    StorageModule,
  ],
  controllers: [EntryImportsController],
  providers: [EntryImportFileService, EntryImportCatalogueService, EntryImportCheckService],
})
export class EntryImportsModule {}
