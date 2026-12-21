import {
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ELedgerPartnerScope,
  ELedgerPartyKind,
  ILedgerParty,
  IPartyBalanceQuery,
  ITrialBalanceQuery,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import writeXlsxFile from 'write-excel-file/node';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AccountLedgerService, ILedgerBook, TAccountLedgerAsk } from './account-ledger.service';
import { LedgerBalanceTablesService } from './ledger-balance-tables.service';
import { ledgerErrors } from './ledger-books.errors';
import {
  composeLedgerSheet,
  composePartyBalancesSheet,
  composeTrialBalanceSheet,
  ILedgerFileHead,
  ledgerFileNames,
  TLedgerSheet,
} from './ledger-workbook.rules';

export interface ILedgerFile {
  fileName: string;
  bytes: Buffer;
}

/** What an export leaves in the audit log: the table, the query as asked and the rows it held. */
interface IExportRecord {
  screen: string;
  filter: Record<string, unknown>;
  rowCount: number;
}

interface IFilterLabel {
  label: string;
  value: string;
}

const PARTY_KIND_LABELS: Readonly<Record<ELedgerPartyKind, string>> = {
  [ELedgerPartyKind.Partner]: 'Đối tác',
  [ELedgerPartyKind.Employee]: 'Nhân viên',
};

const CODED_REF = { code: true, name: true } as const;

/**
 * Routes 5.5 (QT-38): the Excel file of a ledger or of a balance table. Each is written from the
 * very answer of its read route, so pay hidden on the screen is hidden in the file (QT-59 d), and
 * leaves a line in the audit log.
 */
@Injectable()
export class LedgerExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledgers: AccountLedgerService,
    private readonly tables: LedgerBalanceTablesService,
    private readonly auditLog: AuditLogService,
  ) {}

  async exportLedger(
    user: IAuthUser,
    accountId: string,
    ask: TAccountLedgerAsk,
    audit: IAuditContext,
  ): Promise<ILedgerFile> {
    const book = await this.ledgers.readBook(user, accountId, ask);
    const { ledger, filter } = book;
    const labels = await this.readFilterLabels(workingCompanyOf(user), book);
    // The search only hides lines: a ledger is "Sổ chi tiết" by its other filters.
    const isNarrowed = Object.entries(filter).some(
      ([name, value]) => name !== 'q' && name !== 'partnerScope' && value !== undefined,
    );
    return this.write(user, audit, {
      fileName: ledgerFileNames.ledger(ledger, isNarrowed),
      filters: labels,
      toSheet: (head) => composeLedgerSheet(ledger, isNarrowed, head),
      record: {
        screen: 'ACCOUNT_LEDGER',
        filter: { accountId, ...ask },
        rowCount: ledger.lines.length,
      },
    });
  }

  async exportTrialBalance(
    user: IAuthUser,
    query: ITrialBalanceQuery,
    audit: IAuditContext,
  ): Promise<ILedgerFile> {
    const table = await this.tables.readTrialBalance(user, query);
    return this.write(user, audit, {
      fileName: ledgerFileNames.trialBalance(table),
      filters: labelsOfTable(query),
      toSheet: (head) => composeTrialBalanceSheet(table, query.currencyCode, head),
      record: { screen: 'TRIAL_BALANCE', filter: { ...query }, rowCount: table.rows.length },
    });
  }

  async exportPartyBalances(
    user: IAuthUser,
    query: IPartyBalanceQuery,
    audit: IAuditContext,
  ): Promise<ILedgerFile> {
    const table = await this.tables.readPartyBalances(user, query);
    return this.write(user, audit, {
      fileName: ledgerFileNames.partyBalances(table),
      filters: labelsOfTable(query),
      toSheet: (head) => composePartyBalancesSheet(table, query.currencyCode, head),
      record: { screen: 'PARTY_BALANCES', filter: { ...query }, rowCount: table.rows.length },
    });
  }

  private async write(
    user: IAuthUser,
    audit: IAuditContext,
    file: {
      fileName: string;
      filters: readonly IFilterLabel[];
      toSheet: (head: ILedgerFileHead) => TLedgerSheet;
      record: IExportRecord;
    },
  ): Promise<ILedgerFile> {
    if (file.record.rowCount === 0) {
      throw ledgerErrors.exportEmpty();
    }
    const companyId = workingCompanyOf(user);
    const [company, exporter] = await Promise.all([
      this.prisma.company.findUniqueOrThrow({ where: { id: companyId }, select: { name: true } }),
      this.prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { name: true } }),
    ]);
    const sheet = file.toSheet({
      companyName: company.name,
      filters: file.filters,
      exportedBy: exporter.name,
      exportedAt: new Date(),
    });
    const bytes = await writeXlsxFile([sheet]).toBuffer();
    // Last: no file leaves without its line, and no line is written for a file that failed.
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Export,
        module: EAuditModule.Fin13,
        objectType: EAuditObjectType.Screen,
        companyId,
        after: { ...file.record },
      }),
    );
    return { fileName: file.fileName, bytes };
  }

  /** The filters of a ledger by code and name, those of the company only. */
  private async readFilterLabels(
    companyId: string,
    { ledger, filter }: ILedgerBook,
  ): Promise<IFilterLabel[]> {
    const { q, partnerId, partnerScope, employeeId, departmentId } = filter;
    const { projectId, expenseItemId, fundSourceId } = filter;
    const [employee, department, project, expenseItem, fundSource] = await Promise.all([
      employeeId === undefined
        ? null
        : this.prisma.employee.findFirst({
            where: { id: employeeId, companyId },
            select: { code: true, fullName: true },
          }),
      departmentId === undefined
        ? null
        : this.prisma.department.findFirst({
            where: { id: departmentId, companyId },
            select: CODED_REF,
          }),
      projectId === undefined
        ? null
        : this.prisma.project.findFirst({
            where: { id: projectId, companyId },
            select: CODED_REF,
          }),
      expenseItemId === undefined
        ? null
        : this.prisma.expenseItem.findUnique({ where: { id: expenseItemId }, select: CODED_REF }),
      fundSourceId === undefined
        ? null
        : this.prisma.cashSource.findFirst({
            where: { id: fundSourceId, companyId },
            select: CODED_REF,
          }),
    ]);
    const partner = partnerId === undefined ? null : ledger.party;
    return [
      ...labelOf('Đối tác', partner),
      ...labelsOfPartnerScope(partner === null ? undefined : partnerScope),
      ...labelOf('Nhân viên', employee && { code: employee.code, name: employee.fullName }),
      ...labelOf('Phòng ban', department),
      ...labelOf('Dự án', project),
      ...labelOf('Hạng mục chi phí', expenseItem),
      ...labelOf('Nguồn tiền', fundSource),
      ...(q === undefined || q === '' ? [] : [{ label: 'Tìm kiếm', value: q }]),
    ];
  }
}

const labelOf = (label: string, ref: Pick<ILedgerParty, 'code' | 'name'> | null): IFilterLabel[] =>
  ref === null ? [] : [{ label, value: `${ref.code} ${ref.name}` }];

const labelsOfPartnerScope = (scope: ELedgerPartnerScope | undefined): IFilterLabel[] =>
  scope === ELedgerPartnerScope.OriginalOnly
    ? [{ label: 'Đối tác bị gộp', value: 'Theo mã gốc' }]
    : [];

const labelsOfTable = ({
  currencyCode,
  includeZero,
  partyKind,
  partnerScope,
}: Partial<IPartyBalanceQuery>): IFilterLabel[] => [
  ...(currencyCode === undefined ? [] : [{ label: 'Loại tiền', value: currencyCode }]),
  ...(partyKind === undefined
    ? []
    : [{ label: 'Loại đối tượng', value: PARTY_KIND_LABELS[partyKind] }]),
  ...labelsOfPartnerScope(partnerScope),
  ...(includeZero === true ? [{ label: 'Dòng không có số', value: 'Có hiện' }] : []),
];
