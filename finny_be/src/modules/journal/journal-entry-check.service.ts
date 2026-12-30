import {
  EDocumentNumberSource,
  EJournalEntryInputMode,
  EJournalEntryOrigin,
  EManualEntryControl,
  EMissingAttachmentReason,
  IJournalEntryInput,
  IJournalEntryLineInput,
  IJournalIssue,
  takesForeignAmount,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { findMissingAttachmentReasons } from './journal-attachment.rules';
import { ISavedBookRates } from './journal-book-rate.rules';
import { JournalBookRateService } from './journal-book-rate.service';
import { ICashFlowSourceLine } from './journal-cash-flow.rules';
import {
  composeContraTexts,
  mergeDocumentInfoIssues,
  normalizeEntryHeader,
  totalOf,
} from './journal-entry-draft.rules';
import { journalEntryErrors } from './journal-entry.errors';
import { movesDongAlone } from './journal-exchange-difference.rules';
import { IFileRow, NO_FILE_ROW, withFilePairs } from './journal-file-pairs.rules';
import { ISavedReferences } from './journal-issue.reference.rules';
import { findDraftIssues, sortJournalIssues } from './journal-issue.rules';
import { findTextIssues } from './journal-issue.text.rules';
import { IJournalLineContext, ILineRate, normalizeLine } from './journal-line.rules';
import { JournalNumberingService } from './journal-numbering.service';
import { JournalRestatementService } from './journal-restatement.service';
import { isAttachmentRequired } from './ledger-catalog.rules';
import {
  ILineReferences,
  IPostingAccount,
  IPostingVoucherType,
  LedgerCatalogService,
  TPeriodLookup,
} from './ledger-catalog.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** A line as it is saved: normalized, with its rate and its contra accounts (UC 4.2 step 5). */
export interface IPreparedLine extends IJournalEntryLineInput, ILineRate {
  lineNo: number;
  contraAccountText: string;
  /** The book rate its dong were filled in at; the accountant may type over the dong. */
  suggestedBookRate: string | null;
}

/** An entry checked against the catalogues as they are now. */
export interface IPreparedEntry {
  header: IJournalEntryInput;
  lines: IPreparedLine[];
  /** By line: the pair the books read it in, its own or that of its row of a file (UC 4.17). */
  pairNos: (number | null)[];
  period: TPeriodLookup;
  accounts: ReadonlyMap<string, IPostingAccount>;
  references: ILineReferences;
  voucherType: IPostingVoucherType | null;
  /** Sorted by `sortJournalIssues`. ERROR refuses the save; WARNING goes back with the draft. */
  issues: IJournalIssue[];
  totalAmount: Prisma.Decimal;
  missingAttachmentReasons: EMissingAttachmentReason[];
}

/** What the check knows of the entry besides what the form sends. */
export interface IPrepareOptions {
  /** The saved entry, left out of the duplicate check of the document number. */
  entryId: string | null;
  origin: EJournalEntryOrigin;
  /** What the saved entry points to (data-design 5.1 step 2). */
  saved?: ISavedReferences;
  /** What the saved entry had its dong filled in at. */
  savedBookRates?: ISavedBookRates;
  /** Of an entry in the books: the partners on its lines (`INumberAsker`). */
  postedPartnerIds?: readonly string[];
  /**
   * Saving: the periods to hold FOR SHARE with the one of the posting date, oldest first (the
   * period the draft was saved in, when its date changes). `null` checks without a lock.
   */
  lockPeriodIds: readonly string[] | null;
  attachedFileCount: number;
}

/**
 * UC 4.2 steps 5 and 9 (data-design 5.1 steps 1 and 2): the entry put in the form it is saved in,
 * and everything wrong with it, read from the catalogues through `LedgerCatalogService`. Saving
 * reads them under the locks of 5.1, a preview without.
 */
@Injectable()
export class JournalEntryCheckService {
  constructor(
    private readonly catalog: LedgerCatalogService,
    private readonly numbering: JournalNumberingService,
    private readonly bookRates: JournalBookRateService,
    private readonly restatement: JournalRestatementService,
  ) {}

  async prepare(
    tx: TTx,
    companyId: string,
    input: IJournalEntryInput,
    options: IPrepareOptions,
  ): Promise<IPreparedEntry> {
    const header = normalizeEntryHeader(input);
    await this.assertTemplate(tx, header.templateId, { lock: options.lockPeriodIds !== null });
    const period = await this.readPeriod(tx, companyId, header.postingDate, options.lockPeriodIds);
    const accounts = await this.catalog.readAccounts(
      tx,
      companyId,
      uniqueIds(header.lines.map(({ accountId }) => accountId)),
      { lock: options.lockPeriodIds !== null },
    );
    const references = await this.catalog.readLineReferences(tx, companyId, {
      partnerIds: uniqueIds(header.lines.map(({ partnerId }) => partnerId)),
      employeeIds: uniqueIds(header.lines.map(({ employeeId }) => employeeId)),
      departmentIds: uniqueIds(header.lines.map(({ departmentId }) => departmentId)),
      expenseItemIds: uniqueIds(header.lines.map(({ expenseItemId }) => expenseItemId)),
      projectIds: uniqueIds(header.lines.map(({ projectId }) => projectId)),
      projectSubItemIds: uniqueIds(header.lines.map(({ projectItemId }) => projectItemId)),
      cashSourceIds: uniqueIds(header.lines.map(({ fundSourceId }) => fundSourceId)),
    });
    const voucherType =
      header.documentTypeId === null
        ? null
        : await this.catalog.findVoucherType(tx, companyId, header.documentTypeId);
    const fileRows = await this.readFileRows(tx, companyId, header);
    const { lines: composed, pairNos } = this.composeLines(header, fileRows, accounts, references);
    const bookRates = await this.bookRates.suggest(
      tx,
      companyId,
      { postingDate: header.postingDate, excludeEntryId: options.entryId ?? undefined },
      composed,
      { accounts, saved: options.savedBookRates },
    );
    const lines = composed.map((line, index) => ({
      ...line,
      suggestedBookRate: bookRates[index] ?? null,
    }));
    const issues = await this.findIssues(tx, companyId, header, lines, options, {
      period,
      accounts,
      references,
      voucherType,
    });
    return {
      header,
      lines,
      pairNos,
      period,
      accounts,
      references,
      voucherType,
      issues,
      totalAmount: totalOf(lines),
      missingAttachmentReasons: findMissingAttachmentReasons({
        origin: options.origin,
        isFileAskedByDocumentType: isAttachmentRequired(
          voucherType?.attachmentRules ?? [],
          header.documentDate,
        ),
        lines: lines.map(({ accountId, rateType }) => ({
          manualEntryControl: accounts.get(accountId)?.manualControl ?? EManualEntryControl.Free,
          rateType,
        })),
        attachedFileCount: options.attachedFileCount,
      }),
    };
  }

  /** The lines as the cash lines read them. */
  toCashFlowSource(prepared: IPreparedEntry): ICashFlowSourceLine[] {
    return prepared.lines.map((line, index) => {
      const account = prepared.accounts.get(line.accountId);
      return {
        lineNo: line.lineNo,
        pairNo: prepared.pairNos[index] ?? null,
        accountId: line.accountId,
        accountCode: account?.code ?? '',
        debit: line.debit,
        credit: line.credit,
        partnerId: line.partnerId,
        isDongAlone: movesDongAlone({ account, foreignAmount: line.foreignAmount }),
      };
    });
  }

  /**
   * The sample entry the form was filled from (QT-07) must be one of the catalogue. Saving holds it
   * FOR KEY SHARE, as its foreign key will: a delete under way ends first and refuses the save, a
   * later one waits and finds the entry (FIN-02 UC 4.11, 2b). An edit that keeps its code does not
   * wait.
   */
  private async assertTemplate(
    tx: TTx,
    templateId: string | null,
    { lock }: { lock: boolean },
  ): Promise<void> {
    if (templateId === null) {
      return;
    }
    const found = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "sample_entries" WHERE "id" = ${templateId}
      ${lock ? Prisma.sql`FOR KEY SHARE` : Prisma.empty}`;
    if (found.length === 0) {
      throw journalEntryErrors.rejected(`templateId: ${templateId} is not a sample entry`);
    }
  }

  /**
   * Data-design 5.1 step 3: the period of the posting date, held FOR SHARE with the others asked
   * for, in the order of their dates, and read again under the lock: FIN-02 does not lock it
   * until the save ends.
   */
  private async readPeriod(
    tx: TTx,
    companyId: string,
    postingDate: string,
    lockPeriodIds: readonly string[] | null,
  ): Promise<TPeriodLookup> {
    const lookup = await this.catalog.findPeriodByDate(tx, companyId, postingDate);
    if (lockPeriodIds === null) {
      return lookup;
    }
    const locked = await this.catalog.lockPeriods(
      tx,
      companyId,
      uniqueIds([lookup.period?.id ?? null, ...lockPeriodIds]),
    );
    if (lookup.period === null) {
      return lookup;
    }
    const { id } = lookup.period;
    const period = locked.find((row) => row.id === id) ?? lookup.period;
    return { period, issue: null };
  }

  /**
   * The rows of a file the saved lines sent back came from. Asked of an entry typed line by line
   * alone: in pairs, each line says which one it answers.
   */
  private async readFileRows(
    tx: TTx,
    companyId: string,
    { inputMode, lines }: IJournalEntryInput,
  ): Promise<ReadonlyMap<string, IFileRow>> {
    const ids = lines.flatMap(({ id }) => id ?? []);
    if (inputMode === EJournalEntryInputMode.Pair || ids.length === 0) {
      return new Map();
    }
    const rows = await tx.journalEntryLine.findMany({
      where: { id: { in: ids }, companyId, entryImportRow: { not: null } },
      select: { id: true, entryImportId: true, entryImportRow: true },
    });
    return new Map(rows.map(({ id, ...row }) => [id, row]));
  }

  private composeLines(
    header: IJournalEntryInput,
    fileRows: ReadonlyMap<string, IFileRow>,
    accounts: ReadonlyMap<string, IPostingAccount>,
    references: ILineReferences,
  ): { lines: Omit<IPreparedLine, 'suggestedBookRate'>[]; pairNos: (number | null)[] } {
    const contextOf = (line: IJournalEntryLineInput): IJournalLineContext => {
      const account = accounts.get(line.accountId);
      const fundSource =
        line.fundSourceId === null ? undefined : references.cashSources.get(line.fundSourceId);
      const expenseItem =
        line.expenseItemId === null ? undefined : references.expenseItems.get(line.expenseItemId);
      return {
        entryCurrency: header.currencyCode,
        tracksForeignCurrency: account !== undefined && takesForeignAmount(account),
        tracksFundSource: account?.requiresCashSource ?? false,
        fundSourceCurrency: fundSource?.currencyCode ?? null,
        isProjectCost: expenseItem?.isProjectCost ?? false,
        dueDateSource: account?.dueDateSource ?? null,
      };
    };
    const lines = header.lines.map((line) => normalizeLine(line, contextOf(line)));
    const paired = withFilePairs(
      lines.map((line, index) => ({
        lineNo: index + 1,
        pairNo: line.pairNo,
        debit: line.debit,
        credit: line.credit,
        accountCode: accounts.get(line.accountId)?.code ?? '',
        ...(fileRows.get(line.id ?? '') ?? NO_FILE_ROW),
      })),
    );
    const contraTexts = composeContraTexts(paired);
    return {
      lines: lines.map((line, index) => ({
        ...line,
        lineNo: index + 1,
        contraAccountText: contraTexts[index] ?? '',
      })),
      pairNos: paired.map(({ pairNo }) => pairNo),
    };
  }

  private async findIssues(
    tx: TTx,
    companyId: string,
    header: IJournalEntryInput,
    lines: readonly IPreparedLine[],
    options: IPrepareOptions,
    facts: Pick<IPreparedEntry, 'period' | 'accounts' | 'references' | 'voucherType'>,
  ): Promise<IJournalIssue[]> {
    const firstPeriodStart = await this.findFirstPeriodStart(tx, companyId);
    const draftIssues = findDraftIssues({
      entry: { ...header, lines },
      origin: options.origin,
      isReversal: false,
      period: facts.period,
      firstPeriodStart,
      accounts: facts.accounts,
      references: facts.references,
      voucherType: facts.voucherType,
      isCurrencyActive: await this.catalog.isCurrencyActive(tx, header.currencyCode),
      saved: options.saved,
    });
    const numberIssues = await this.findDocumentNumberIssues(tx, companyId, header, options, facts);
    return sortJournalIssues(
      mergeDocumentInfoIssues([
        ...draftIssues,
        ...findTextIssues(header),
        ...(await this.restatement.findIssues(tx, companyId, header, facts.accounts)),
        ...numberIssues,
      ]),
    );
  }

  /** UC 4.2 9f and the warnings of QT-09, QT-10 g, k: only with a type and a date to number by. */
  private async findDocumentNumberIssues(
    tx: TTx,
    companyId: string,
    header: IJournalEntryInput,
    options: IPrepareOptions,
    { voucherType }: Pick<IPreparedEntry, 'voucherType'>,
  ): Promise<IJournalIssue[]> {
    const { documentTypeId, documentDate } = header;
    if (documentTypeId === null || documentDate === null || voucherType === null) {
      return [];
    }
    const [lookup] = await this.catalog.resolveNumberingRules(
      tx,
      companyId,
      [{ voucherTypeId: documentTypeId, date: documentDate }],
      { lock: false },
    );
    if (lookup === undefined) {
      return [];
    }
    return this.numbering.findDocumentNumberIssues(tx, companyId, {
      entryId: options.entryId,
      origin: options.origin,
      source: header.documentNumberSource,
      documentTypeId,
      documentDate,
      documentNumber:
        header.documentNumberSource === EDocumentNumberSource.Manual ? header.documentNumber : null,
      partnerIds: uniqueIds(header.lines.map(({ partnerId }) => partnerId)),
      postedPartnerIds: options.postedPartnerIds,
      lookup,
      posting: false,
    });
  }

  private async findFirstPeriodStart(tx: TTx, companyId: string): Promise<string | null> {
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    return company.firstPeriodStart === null ? null : fromDateColumn(company.firstPeriodStart);
  }
}
