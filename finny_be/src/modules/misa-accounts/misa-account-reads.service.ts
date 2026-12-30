import {
  EAuditAction,
  EAuditModule,
  EAuditScreen,
  filterMisaAccounts,
  IMisaAccount,
  IMisaAccountExport,
  IMisaAccountListFilter,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { composeScreenEntry } from '../audit-log/screen-entry';
import { WorkingCompanyService } from '../auth/working-company.service';
import { UsersService } from '../users/users.service';
import { misaAccountRefusal } from './misa-account-errors';
import { MISA_ACCOUNT_SELECT, toMisaAccountView } from './misa-account.view';

/**
 * "Bảng tra tài khoản MISA cũ" (FIN-02 UC 4.6 bước 1, 2, 5), shared by the group (QT-30 h). It is
 * always 118 rows: the page reads it whole, then filters, sorts and pages it.
 */
@Injectable()
export class MisaAccountReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly users: UsersService,
    private readonly auditLog: AuditLogService,
  ) {}

  async findAll(): Promise<IMisaAccount[]> {
    const rows = await this.prisma.misaAccount.findMany({
      select: MISA_ACCOUNT_SELECT,
      orderBy: { code: 'asc' },
    });
    return rows.map(toMisaAccountView);
  }

  /** Bước 5: the rows and the head of the file. Logs nothing: `recordExport` does, once written. */
  async exportRows(user: IAuthUser, filter: IMisaAccountListFilter): Promise<IMisaAccountExport> {
    const rows = await this.findExportRows(filter);
    const [company, actor] = await Promise.all([
      this.workingCompany.findById(workingCompanyOf(user)),
      this.users.findOne(user.id),
    ]);
    return {
      companyName: company?.name ?? '',
      exportedAt: new Date().toISOString(),
      exportedBy: actor.name,
      rows,
    };
  }

  /** The line "Xuất dữ liệu" (FIN-21 QT-01 b), counted here rather than taken from the browser. */
  async recordExport(
    user: IAuthUser,
    filter: IMisaAccountListFilter,
    context: IAuditContext,
  ): Promise<void> {
    const rows = await this.findExportRows(filter);
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(
        tx,
        context,
        composeScreenEntry(EAuditAction.Export, EAuditScreen.MisaAccounts, {
          module: EAuditModule.Fin02,
          companyId: workingCompanyOf(user),
          after: { filter: { ...filter }, count: rows.length },
        }),
      ),
    );
  }

  private async findExportRows(filter: IMisaAccountListFilter): Promise<IMisaAccount[]> {
    const rows = filterMisaAccounts(await this.findAll(), filter);
    if (rows.length === 0) {
      throw misaAccountRefusal.exportEmpty();
    }
    return rows;
  }
}
