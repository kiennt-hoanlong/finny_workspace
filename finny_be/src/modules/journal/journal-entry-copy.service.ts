import {
  EJournalEntryCopyKind,
  EJournalEntryOrigin,
  IClearedJournalField,
  ICodedRef,
  IJournalEntryCopy,
  IJournalEntryLine,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CatalogStatus } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { JournalAccessService, seesPayroll } from './journal-access.service';
import { JournalBookRateService } from './journal-book-rate.service';
import {
  clearUnusableReferences,
  isCopyAllowed,
  refillCurrency,
  TCopiedLine,
} from './journal-entry-copy.rules';
import { journalEntryErrors } from './journal-entry.errors';
import { ENTRY_VIEW_SELECT, toJournalEntryView } from './journal-entry.view';
import { LedgerCatalogService } from './ledger-catalog.service';

const idsOf = (lines: readonly TCopiedLine[], pick: (line: TCopiedLine) => ICodedRef | null) => [
  ...new Set(lines.flatMap((line) => pick(line)?.id ?? [])),
];

/**
 * A line of the entry as the form of a new one takes it, field by field: what saving gives a line
 * (its id, the contra accounts, the suggested book rate) is left out, and so is its due date.
 */
const toCopiedLine = (line: IJournalEntryLine): TCopiedLine => ({
  lineNo: line.lineNo,
  pairNo: line.pairNo,
  account: line.account,
  debit: line.debit,
  credit: line.credit,
  partner: line.partner,
  employee: line.employee,
  department: line.department,
  expenseItem: line.expenseItem,
  project: line.project,
  projectItem: line.projectItem,
  fundSource: line.fundSource,
  dueDate: null,
  foreignAmount: line.foreignAmount,
  lineExchangeRate: line.lineExchangeRate,
  rateType: line.rateType,
  rateOverrideReason: line.rateOverrideReason,
  description: line.description,
});

/**
 * Route 1.5 (QT-77): the form of a new entry filled from another one of the working company. It
 * only reads: the entry is made when the form is saved, with `copiedFromEntryId` and `copyKind`
 * (QT-77 e).
 *
 * Copied: the description, the document type, the currency, the sample transaction, the way of
 * typing and the lines with their dimensions, as the caller may read them (QT-59 d). Not copied:
 * the numbers, the files (QT-77 b) and the due dates. Both dates are today (QT-77 c), and money paid
 * out of a foreign-currency source at "Ghi sổ" is filled in at the book rate of today.
 */
@Injectable()
export class JournalEntryCopyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
    private readonly catalog: LedgerCatalogService,
    private readonly bookRates: JournalBookRateService,
  ) {}

  async readCopy(
    user: IAuthUser,
    id: string,
    copyKind: EJournalEntryCopyKind,
    now = new Date(),
  ): Promise<IJournalEntryCopy> {
    const companyId = workingCompanyOf(user);
    const [row, access] = await Promise.all([
      this.prisma.journalEntry.findFirst({ where: { id, companyId }, select: ENTRY_VIEW_SELECT }),
      this.access.read(user.id, companyId),
    ]);
    if (row === null) {
      throw journalEntryErrors.notFound();
    }
    const canSeePayroll = seesPayroll(access);
    // QT-59 d: the copy of a payroll entry would lose what the caller may not read of it.
    const isMasked = row.origin === EJournalEntryOrigin.PayrollImport && !canSeePayroll;
    if (isMasked || !isCopyAllowed(copyKind, row)) {
      throw journalEntryErrors.rejected(`copyKind: this entry cannot be copied as ${copyKind}`);
    }
    const entry = toJournalEntryView(row, { canSeePayroll });
    const lines = entry.lines.map(toCopiedLine);
    const [references, accounts, documentTypeInUse, templateInUse] = await Promise.all([
      this.catalog.readLineReferences(this.prisma, companyId, {
        partnerIds: idsOf(lines, ({ partner }) => partner),
        employeeIds: idsOf(lines, ({ employee }) => employee),
        departmentIds: idsOf(lines, ({ department }) => department),
        expenseItemIds: idsOf(lines, ({ expenseItem }) => expenseItem),
        projectIds: idsOf(lines, ({ project }) => project),
        projectSubItemIds: idsOf(lines, ({ projectItem }) => projectItem),
        cashSourceIds: idsOf(lines, ({ fundSource }) => fundSource),
      }),
      this.catalog.readAccounts(
        this.prisma,
        companyId,
        idsOf(lines, ({ account }) => account),
        { lock: false },
      ),
      this.isDocumentTypeInUse(companyId, entry.documentType),
      this.isTemplateInUse(entry.template),
    ]);
    const copies = lines.map((line) => {
      const account = accounts.get(line.account.id);
      return {
        accountId: line.account.id,
        account,
        ...clearUnusableReferences(line, { account, references }),
      };
    });
    const clearedFields: IClearedJournalField[] = [
      ...(documentTypeInUse ? [] : [{ lineNo: null, field: 'documentTypeId' }]),
      ...(templateInUse ? [] : [{ lineNo: null, field: 'templateId' }]),
      ...copies.flatMap(({ line: { lineNo }, cleared }) =>
        cleared.map((field) => ({ lineNo, field })),
      ),
    ];
    const today = calendarDateOf(now);
    const bookRates = await this.bookRates.suggest(
      this.prisma,
      companyId,
      { postingDate: today },
      copies.map(({ line, accountId }) => ({
        ...line,
        accountId,
        fundSourceId: line.fundSource?.id ?? null,
      })),
      { accounts },
    );
    return {
      copiedFromEntryId: entry.id,
      copyKind,
      postingDate: today,
      documentDate: today,
      documentType: documentTypeInUse ? entry.documentType : null,
      description: entry.description,
      currencyCode: entry.currencyCode,
      exchangeRate: entry.exchangeRate,
      template: templateInUse ? entry.template : null,
      inputMode: entry.inputMode,
      lines: copies.map(({ line, account }, index) =>
        refillCurrency(line, {
          entryCurrency: entry.currencyCode,
          account,
          bookRate: bookRates[index] ?? null,
        }),
      ),
      clearedFields,
    };
  }

  /** `true` for no document type: there is nothing to empty. */
  private async isDocumentTypeInUse(companyId: string, ref: ICodedRef | null): Promise<boolean> {
    if (ref === null) {
      return true;
    }
    const type = await this.catalog.findVoucherType(this.prisma, companyId, ref.id);
    return type?.isActive === true;
  }

  private async isTemplateInUse(ref: ICodedRef | null): Promise<boolean> {
    if (ref === null) {
      return true;
    }
    const template = await this.prisma.sampleEntry.findUnique({
      where: { id: ref.id },
      select: { status: true },
    });
    return template?.status === CatalogStatus.ACTIVE;
  }
}
