import {
  BOOK_PRINT_ROWS_MAX,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EBooksVersion,
  ELedgerPartnerCode,
  IAccountLedgerPrint,
  IBookPrintHead,
  ICancelledEntriesPrint,
  ICancelledEntriesPrintInput,
  IGeneralJournalLine,
  IGeneralJournalPrint,
  IGeneralJournalPrintFilters,
  IGeneralJournalPrintLine,
  IJournalEntryPrint,
  IJournalEntryPrintInput,
  IPartyBalanceQuery,
  IPartyBalancesPrint,
  ITrialBalancePrint,
  ITrialBalanceQuery,
  TGeneralJournalPrintInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { visibleAt } from '../accounts/account.view';
import { AuditLogService } from '../audit-log/audit-log.service';
import { AccountLedgerService, TAccountLedgerAsk } from './account-ledger.service';
import { CODED_REF_SELECT } from './account-ledger.view';
import { readBookIssuer } from './book-issuer';
import { GeneralJournalService } from './general-journal.service';
import { JournalEntryListService } from './journal-entry-list.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { LedgerBalanceTablesService } from './ledger-balance-tables.service';
import { ledgerErrors } from './ledger-books.errors';
import { readLedgerFilterNames } from './ledger-filter-names';
import { MisaVersionReadService } from './misa-version-read.service';

/** What a print leaves in the audit log: its name, the filters it was made under and its rows. */
interface IPrintRecord {
  screen: string;
  filter: Record<string, unknown>;
  rowCount: number;
}

/** One row past the last a print holds tells that there are more. */
const ROWS_READ = BOOK_PRINT_ROWS_MAX + 1;

/**
 * UC 4.7 bước 7, 9 and 10, UC 4.8 bước 7: the prints of "Sổ Nhật ký chung", of a ledger, of the two
 * tables of balances, of the cancelled entries and of one entry, for whoever holds "Xem". Each is
 * read as its screen is, so pay hidden there is hidden on paper (QT-59 d), and leaves a line "In" in
 * the audit log (FIN-21).
 */
@Injectable()
export class BookPrintService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly journal: GeneralJournalService,
    private readonly ledgers: AccountLedgerService,
    private readonly tables: LedgerBalanceTablesService,
    private readonly lists: JournalEntryListService,
    private readonly entries: JournalEntryReadService,
    private readonly misaEntries: MisaVersionReadService,
    private readonly auditLog: AuditLogService,
  ) {}

  async printJournal(
    user: IAuthUser,
    input: TGeneralJournalPrintInput,
    audit: IAuditContext,
  ): Promise<IGeneralJournalPrint> {
    const { lines, ...book } = await this.journal.readWhole(user, input, ROWS_READ);
    const filters = await this.readFilters(workingCompanyOf(user), input);
    const head = await this.release(user, audit, {
      screen: 'GENERAL_JOURNAL',
      // The days too: without a period the journal is of the current one.
      filter: { ...input, ...book.range },
      rowCount: lines.length,
    });
    return { ...head, ...book, filters, lines: lines.map(toPrintLine) };
  }

  /** "Sổ cái" or "Sổ chi tiết" under the filters on screen, one without a line too (3a). */
  async printLedger(
    user: IAuthUser,
    accountId: string,
    { partnerCode, ...ask }: TAccountLedgerAsk & { partnerCode?: ELedgerPartnerCode },
    audit: IAuditContext,
  ): Promise<IAccountLedgerPrint> {
    const book = await this.ledgers.readBook(user, accountId, ask);
    const { ledger, hasOpenPeriod } = book;
    const filters = await readLedgerFilterNames(this.prisma, workingCompanyOf(user), book);
    const head = await this.issue(user, audit, {
      screen: 'ACCOUNT_LEDGER',
      filter: { accountId, ...ask, partnerCode },
      rowCount: ledger.lines.length,
    });
    return { ...head, ledger, filters, hasOpenPeriod };
  }

  async printTrialBalance(
    user: IAuthUser,
    query: ITrialBalanceQuery,
    audit: IAuditContext,
  ): Promise<ITrialBalancePrint> {
    const { table, hasOpenPeriod } = await this.tables.readTrialBalanceToPrint(user, query);
    const head = await this.release(user, audit, {
      screen: 'TRIAL_BALANCE',
      filter: { ...query },
      rowCount: table.rows.length,
    });
    return { ...head, balance: table, hasOpenPeriod };
  }

  async printPartyBalances(
    user: IAuthUser,
    query: IPartyBalanceQuery,
    audit: IAuditContext,
  ): Promise<IPartyBalancesPrint> {
    const { table, hasOpenPeriod } = await this.tables.readPartyBalancesToPrint(user, query);
    const head = await this.release(user, audit, {
      screen: 'PARTY_BALANCES',
      filter: { ...query },
      rowCount: table.rows.length,
    });
    return { ...head, balances: table, hasOpenPeriod };
  }

  async printCancelled(
    user: IAuthUser,
    { fiscalYear }: ICancelledEntriesPrintInput,
    audit: IAuditContext,
  ): Promise<ICancelledEntriesPrint> {
    const entries = await this.lists.readCancelled(user, fiscalYear, ROWS_READ);
    const head = await this.release(user, audit, {
      screen: 'CANCELLED_ENTRIES',
      filter: { fiscalYear },
      rowCount: entries.length,
    });
    return { ...head, fiscalYear, entries };
  }

  /** "In phiếu kế toán": an entry of any status, as it is saved now, in the version asked for. */
  async printEntry(
    user: IAuthUser,
    id: string,
    { version = EBooksVersion.Original }: IJournalEntryPrintInput,
    audit: IAuditContext,
  ): Promise<IJournalEntryPrint> {
    const entry =
      version === EBooksVersion.Misa
        ? (await this.misaEntries.readDetail(user, id)).entry
        : await this.entries.readDetail(user, id);
    const head = await this.issue(user, audit, {
      screen: 'JOURNAL_ENTRY',
      filter: { entryId: id, entryNumber: entry.entryNumber, version },
      rowCount: entry.lines.length,
    });
    return { ...head, entry };
  }

  /** Of what the company sees only: an id of another one has no name here, and kept no line. */
  private async readFilters(
    companyId: string,
    { accountId, documentTypeId, partnerId, employeeId, createdById }: TGeneralJournalPrintInput,
  ): Promise<IGeneralJournalPrintFilters> {
    const [account, documentType, partner, employee, createdBy] = await Promise.all([
      accountId === undefined
        ? null
        : this.prisma.account.findFirst({
            where: { id: accountId, ...visibleAt(companyId) },
            select: CODED_REF_SELECT,
          }),
      documentTypeId === undefined
        ? null
        : this.prisma.voucherType.findUnique({
            where: { id: documentTypeId },
            select: CODED_REF_SELECT,
          }),
      partnerId === undefined
        ? null
        : this.prisma.partner.findUnique({ where: { id: partnerId }, select: CODED_REF_SELECT }),
      employeeId === undefined
        ? null
        : this.prisma.employee.findFirst({
            where: { id: employeeId, companyId },
            select: { id: true, code: true, fullName: true },
          }),
      createdById === undefined
        ? null
        : this.prisma.user.findFirst({
            where: { id: createdById, journalEntriesCreated: { some: { companyId } } },
            select: { id: true, name: true },
          }),
    ]);
    return {
      account,
      documentType,
      partner,
      employee: employee && { id: employee.id, code: employee.code, name: employee.fullName },
      createdBy,
    };
  }

  /** The head of the print of a book, when it has rows and no more than a print holds. */
  private async release(
    user: IAuthUser,
    audit: IAuditContext,
    record: IPrintRecord,
  ): Promise<IBookPrintHead> {
    if (record.rowCount === 0) {
      throw ledgerErrors.printEmpty();
    }
    if (record.rowCount > BOOK_PRINT_ROWS_MAX) {
      throw ledgerErrors.printTooLong();
    }
    return this.issue(user, audit, record);
  }

  /** The head of a print. None goes out without its line in the audit log. */
  private async issue(
    user: IAuthUser,
    audit: IAuditContext,
    record: IPrintRecord,
  ): Promise<IBookPrintHead> {
    const { companyId, companyName, userName } = await readBookIssuer(this.prisma, user);
    const printedAt = new Date();
    await this.prisma.$transaction((tx) =>
      this.auditLog.record(tx, audit, {
        action: EAuditAction.Print,
        module: EAuditModule.Fin13,
        objectType: EAuditObjectType.Screen,
        companyId,
        after: { ...record },
      }),
    );
    return { companyName, printedBy: userName, printedAt: printedAt.toISOString() };
  }
}

const toPrintLine = (line: IGeneralJournalLine): IGeneralJournalPrintLine => ({
  entryId: line.entryId,
  entryNumber: line.entryNumber,
  lineNo: line.lineNo,
  postingDate: line.postingDate,
  documentNumber: line.documentNumber,
  description: line.description,
  accountCode: line.account.code,
  debit: line.debit,
  credit: line.credit,
});
