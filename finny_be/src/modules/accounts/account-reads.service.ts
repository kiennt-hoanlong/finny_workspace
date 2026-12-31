import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditScreen,
  IAccountListFilter,
  IRecordHistoryEntry,
} from '@finny/shared';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { composePageViewer, RecordHistoryService } from '../audit-log/record-history.service';
import { composeScreenEntry } from '../audit-log/screen-entry';
import { WorkingCompanyService } from '../auth/working-company.service';
import { UsersService } from '../users/users.service';
import { accountExportEmptyError } from './account-errors';
import { composePostableIds, filterAccountTree } from './account.rules';
import { ACCOUNT_SELECT, IAccountViewRow, toAccountView, visibleAt } from './account.view';

/** The chart is always that of the working company (UC 4.1 bước 1, 4a), which a caller has. */
export const workingCompanyOf = (user: IAuthUser): string => {
  if (user.activeCompanyId === null) {
    throw new ForbiddenException('No working company');
  }
  return user.activeCompanyId;
};

export interface IAccountExportView {
  companyName: string;
  exportedAt: Date;
  exportedBy: string;
  rows: IAccountViewRow[];
}

/**
 * "Hệ thống tài khoản" (FIN-02 UC 4.1): the shared accounts and the working company's own, with
 * "Được hạch toán" computed there. The chart is a few hundred rows: it is read whole and filtered
 * here, so a search keeps the parents of what it finds.
 */
@Injectable()
export class AccountReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly history: RecordHistoryService,
    private readonly auditLog: AuditLogService,
    private readonly users: UsersService,
  ) {}

  /** Every account the working company sees, any status, by code. */
  async findChart(user: IAuthUser): Promise<IAccountViewRow[]> {
    const companyId = workingCompanyOf(user);
    const accounts = await this.prisma.account.findMany({
      where: visibleAt(companyId),
      orderBy: { code: 'asc' },
      select: ACCOUNT_SELECT,
    });
    const postableIds = composePostableIds(accounts, companyId);
    return accounts.map((account) => toAccountView(account, postableIds));
  }

  async findTree(user: IAuthUser, filter: IAccountListFilter): Promise<IAccountViewRow[]> {
    return filterAccountTree(await this.findChart(user), filter);
  }

  /** An account of another company's own is not found. */
  async findOne(user: IAuthUser, id: string): Promise<IAccountViewRow> {
    const account = (await this.findChart(user)).find((row) => row.id === id);
    if (!account) {
      throw new NotFoundException('Account not found');
    }
    return account;
  }

  /** UC 4.1 bước 5: shown to whoever may view the account, no FIN-21 cell needed. */
  async findHistory(
    user: IAuthUser,
    id: string,
    query: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    await this.findOne(user, id);
    return this.history.findPage(
      { objectType: EAuditObjectType.Account, id },
      query,
      composePageViewer(user, EAuditModule.Fin02),
    );
  }

  /**
   * UC 4.1 bước 6: the rows under the filters and the head of the file. Logs nothing: the line
   * comes with `recordExport`, once the browser has written the file (6b leaves no line).
   */
  async exportRows(user: IAuthUser, filter: IAccountListFilter): Promise<IAccountExportView> {
    const rows = await this.findTree(user, filter);
    if (rows.length === 0) {
      throw accountExportEmptyError();
    }
    const [company, actor] = await Promise.all([
      this.workingCompany.findById(workingCompanyOf(user)),
      this.users.findOne(user.id),
    ]);
    return {
      companyName: company?.name ?? '',
      exportedAt: new Date(),
      exportedBy: actor.name,
      rows,
    };
  }

  /**
   * The line "Xuất dữ liệu", counted here from the same filters rather than taken from the browser.
   * No row: no file could have been written, so no line (6a), as `exportRows` refuses.
   */
  async recordExport(
    user: IAuthUser,
    filter: IAccountListFilter,
    context: IAuditContext,
  ): Promise<void> {
    const rows = await this.findTree(user, filter);
    if (rows.length === 0) {
      throw accountExportEmptyError();
    }
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(
        tx,
        context,
        composeScreenEntry(EAuditAction.Export, EAuditScreen.Accounts, {
          module: EAuditModule.Fin02,
          companyId: workingCompanyOf(user),
          after: { filter: { ...filter }, count: rows.length },
        }),
      ),
    );
  }
}
