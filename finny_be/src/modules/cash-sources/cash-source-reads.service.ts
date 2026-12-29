import {
  composePermissionCode,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECashSourceStatus,
  ECatalogStatus,
  ECompanyRole,
  EPermissionAction,
  ICashSource,
  ICashSourceOptions,
  ICashSourceQuery,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { EmployeeStatus, Prisma, UserStatus } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { composePostableIds } from '../accounts/account.rules';
import { visibleAt } from '../accounts/account.view';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { isEligibleCustodian } from './cash-source.rules';
import { CASH_SOURCE_SELECT, TCashSourceRow, toCashSourceView } from './cash-source.view';

type TClient = Prisma.TransactionClient;

const WRITE_CELLS = [EPermissionAction.Create, EPermissionAction.Update].map((action) =>
  composePermissionCode(EAuditModule.Fin02, action),
);

/** Who may keep the cash of the company now (QT-80, FIN-01 QT-37.2, QT-43.7 b). */
export interface ICustodianFacts {
  isEligible: boolean;
  isDualRoleAllowed: boolean;
  companyName: string;
}

/**
 * The cash sources of the working company (FIN-02 UC 4.16 bước 1) and what the forms offer. A
 * source of another company is not found.
 */
@Injectable()
export class CashSourceReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly permissions: PermissionsService,
    private readonly approvals: ApprovalsService,
    private readonly auditLog: AuditLogService,
  ) {}

  /** By code; inactive sources only when the status filter asks for them. */
  async findAll(user: IAuthUser, query: ICashSourceQuery): Promise<ICashSource[]> {
    const companyId = workingCompanyOf(user);
    const rows = await this.prisma.cashSource.findMany({
      where: {
        companyId,
        status: query.status ?? { not: ECashSourceStatus.Inactive },
        // "Thiếu tệp" is about bank sources: with another kind asked for, nothing matches.
        AND: [
          { kind: query.kind },
          query.isMissingFile ? { kind: 'BANK', confirmationFileId: null } : {},
        ],
      },
      select: CASH_SOURCE_SELECT,
      orderBy: { code: 'asc' },
    });
    return this.toViews(this.prisma, rows, user);
  }

  async findOne(user: IAuthUser, id: string): Promise<ICashSource> {
    const row = await this.findRow(this.prisma, workingCompanyOf(user), id);
    const [view] = await this.toViews(this.prisma, [row], user);
    if (!view) {
      throw new NotFoundException('Cash source not found');
    }
    return view;
  }

  /**
   * "Hiện" (QT-59 k): the whole number, for a viewer who only sees it masked. Each press is a line
   * of the log, without the number (FIN-01 QT-21a f); no line, no number.
   */
  async reveal(
    user: IAuthUser,
    id: string,
    context: IAuditContext,
  ): Promise<{ accountNumber: string | null }> {
    const companyId = workingCompanyOf(user);
    return this.prisma.$transaction(async (tx) => {
      const { accountNumber } = await this.findRow(tx, companyId, id);
      await this.auditLog.record(tx, context, {
        action: EAuditAction.Reveal,
        module: EAuditModule.Fin02,
        objectType: EAuditObjectType.CashSource,
        objectId: id,
        companyId,
        after: { field: 'accountNumber' },
      });
      return { accountNumber };
    });
  }

  /** UC 4.16 bước 2: the accounts with 111 and 112 first, and who may keep the cash. */
  async findOptions(user: IAuthUser): Promise<ICashSourceOptions> {
    const companyId = workingCompanyOf(user);
    const accounts = await this.findPostableAccounts(this.prisma, companyId);
    const isSuggested = (code: string): boolean => code.startsWith('111') || code.startsWith('112');
    const company = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { chiefAccountantId: true },
    });
    const custodians = await this.findEligibleCustodians(this.prisma, companyId);
    return {
      accounts: [
        ...accounts.filter((a) => isSuggested(a.code)),
        ...accounts.filter((a) => !isSuggested(a.code)),
      ].map(({ id, code, name }) => ({ id, code, name, isSuggested: isSuggested(code) })),
      custodians,
      defaultCustodianId: custodians.some(({ id }) => id === company.chiefAccountantId)
        ? company.chiefAccountantId
        : null,
    };
  }

  /** The row of the working company, or not found. */
  async findRow(client: TClient, companyId: string, id: string): Promise<TCashSourceRow> {
    const row = await this.findRowIfAny(client, companyId, id);
    if (!row) {
      throw new NotFoundException('Cash source not found');
    }
    return row;
  }

  findRowIfAny(client: TClient, companyId: string, id: string): Promise<TCashSourceRow | null> {
    return client.cashSource.findFirst({
      where: { id, companyId },
      select: CASH_SOURCE_SELECT,
    });
  }

  /** "Được hạch toán" accounts the company sees, active only (QT-07). */
  async findPostableAccounts(client: TClient, companyId: string) {
    const accounts = await client.account.findMany({
      where: visibleAt(companyId),
      select: { id: true, code: true, name: true, parentId: true, companyId: true, status: true },
      orderBy: { code: 'asc' },
    });
    const postableIds = composePostableIds(accounts, companyId);
    return accounts.filter(
      (account) => postableIds.has(account.id) && account.status === ECatalogStatus.Active,
    );
  }

  /** QT-80: the active users who may keep the cash, by name. */
  async findEligibleCustodians(
    client: TClient,
    companyId: string,
  ): Promise<{ id: string; fullName: string }[]> {
    const company = await client.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { allowDualRoles: true },
    });
    const holders = await client.userCompanyRole.findMany({
      where: {
        companyId,
        role: { in: [ECompanyRole.Accountant, ECompanyRole.ChiefAccountant, ECompanyRole.Cashier] },
        user: {
          status: UserStatus.ACTIVE,
          employees: { none: { companyId, resignationDate: { not: null } } },
        },
      },
      select: { role: true, user: { select: { id: true, name: true } } },
    });
    const byUser = new Map<string, { fullName: string; roles: ECompanyRole[] }>();
    holders.forEach(({ role, user }) => {
      const entry = byUser.get(user.id) ?? { fullName: user.name, roles: [] };
      byUser.set(user.id, { ...entry, roles: [...entry.roles, role] });
    });
    return [...byUser.entries()]
      .filter(([, { roles }]) => isEligibleCustodian(roles, company.allowDualRoles))
      .map(([id, { fullName }]) => ({ id, fullName }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
  }

  /** 3g, Đổi người giữ quỹ 2a: whether the user may keep the cash of the company now. */
  async findCustodianFacts(
    client: TClient,
    companyId: string,
    userId: string,
  ): Promise<ICustodianFacts> {
    const company = await client.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { name: true, allowDualRoles: true },
    });
    const eligible = await this.findEligibleCustodians(client, companyId);
    return {
      isEligible: eligible.some(({ id }) => id === userId),
      isDualRoleAllowed: company.allowDualRoles,
      companyName: company.name,
    };
  }

  private async toViews(
    client: TClient,
    rows: TCashSourceRow[],
    user: IAuthUser,
  ): Promise<ICashSource[]> {
    const companyId = workingCompanyOf(user);
    const held = await this.permissions.findHeld(user.id, companyId);
    const seesFullNumber = WRITE_CELLS.some((cell) => held.includes(cell));
    const pending = await this.approvals.findPending(
      client,
      EApprovalTargetType.CashSource,
      rows.map((row) => row.id),
    );
    const resigned = await client.employee.findMany({
      where: {
        companyId,
        userId: { in: rows.map((row) => row.custodianUserId) },
        // QT-59 l: "đã nghỉ việc", once the last working day has passed; not merely recorded.
        status: EmployeeStatus.RESIGNED,
      },
      select: { userId: true },
    });
    const resignedIds = new Set(resigned.map(({ userId }) => userId));
    // Once for the whole list: it reads the chart of the company.
    const postable = rows.length > 0 ? await this.findPostableAccounts(client, companyId) : [];
    const postableAccountIds = new Set(postable.map(({ id }) => id));
    return rows.map((row) => {
      const mine = pending.filter((request) => request.targetKey === row.id);
      return toCashSourceView(row, {
        seesFullNumber,
        pendingKinds: mine.map((request) => request.kind),
        withdrawableRequestId: mine.find((request) => request.requesterId === user.id)?.id ?? null,
        isCustodianResigned: resignedIds.has(row.custodianUserId),
        postableAccountIds,
      });
    });
  }
}
