import { EDocumentNumberSource, EJournalIssueSeverity, IJournalIssue } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IBatchFacts, JournalBatchFactsService } from './journal-batch-facts.service';
import { JournalBatchNumberingService } from './journal-batch-numbering.service';
import { IPostingBatch, typedNumberOf } from './journal-batch.rules';
import { mergeDocumentInfoIssues } from './journal-entry-draft.rules';
import { toLineInput, toSavedReferences, TSavedEntry } from './journal-entry-saved';
import { findPostingIssues, sortJournalIssues } from './journal-issue.rules';
import { JournalPostingService } from './journal-posting.service';
import { JournalRestatementService } from './journal-restatement.service';

type TTx = Prisma.TransactionClient;

export interface IRefusedDraft {
  id: string;
  /** Every one of them, as the posting of the draft alone lists them. */
  issues: IJournalIssue[];
}

/** The drafts of a batch told apart, with what the catalogues said of them. */
export interface ICheckedBatch {
  facts: IBatchFacts;
  passed: TSavedEntry[];
  refused: IRefusedDraft[];
}

/** Steps 2 to 4 of 5.2 for many drafts at once. */
@Injectable()
export class JournalBatchCheckService {
  constructor(
    private readonly facts: JournalBatchFactsService,
    private readonly numbering: JournalBatchNumberingService,
    private readonly posting: JournalPostingService,
    private readonly restatement: JournalRestatementService,
  ) {}

  /**
   * Refuses the whole batch only for what no draft can help: a company stopped, or without its chief
   * accountant. A locked period is an issue of its drafts, as any other.
   */
  async check(tx: TTx, companyId: string, batch: IPostingBatch): Promise<ICheckedBatch> {
    await this.posting.assertCompanyCanPost(tx, companyId);
    const facts = await this.facts.lock(tx, companyId, batch.drafts);
    const passed: TSavedEntry[] = [];
    const refused: IRefusedDraft[] = [];
    for (const draft of batch.drafts) {
      const issues = await this.findIssues(tx, companyId, draft, facts, batch);
      if (issues.length === 0) {
        passed.push(draft);
      } else {
        refused.push({ id: draft.id, issues });
      }
    }
    return { facts, passed, refused };
  }

  /** The checks of a single posting (UC 4.4 steps 3 to 6), then what the import adds. */
  private async findIssues(
    tx: TTx,
    companyId: string,
    draft: TSavedEntry,
    facts: IBatchFacts,
    batch: IPostingBatch,
  ): Promise<IJournalIssue[]> {
    const period = facts.periods.get(draft.periodId);
    if (period === undefined) {
      throw new Error(`The period of entry ${draft.id} is not of its company`);
    }
    // A number Finny gives when it posts is not one the draft lacks.
    const isNumberGiven = batch.givesDocumentNumbers && typedNumberOf(draft) === null;
    const entryIssues = findPostingIssues({
      entry: {
        postingDate: fromDateColumn(draft.postingDate),
        documentDate: draft.documentDate === null ? null : fromDateColumn(draft.documentDate),
        documentTypeId: draft.documentTypeId,
        documentNumberSource: isNumberGiven
          ? EDocumentNumberSource.System
          : draft.documentNumberSource,
        documentNumber: draft.documentNumber,
        currencyCode: draft.currencyCode,
        inputMode: draft.inputMode,
        lines: draft.lines.map(toLineInput),
      },
      origin: draft.origin,
      isReversal: false,
      period: { period, issue: null },
      firstPeriodStart: facts.firstPeriodStart,
      accounts: facts.accounts,
      references: facts.references,
      voucherType: facts.voucherTypes.get(draft.documentTypeId ?? '') ?? null,
      isCurrencyActive: facts.activeCurrencies.has(draft.currencyCode),
      saved: toSavedReferences(draft),
    });
    const restatementIssues = await this.restatement.findIssues(
      tx,
      companyId,
      draft,
      facts.accounts,
    );
    const numberIssues = await this.numbering.findDocumentIssues(
      tx,
      companyId,
      draft,
      facts,
      batch,
    );
    return sortJournalIssues(
      mergeDocumentInfoIssues([
        ...entryIssues,
        ...restatementIssues.map((issue) => ({ ...issue, severity: EJournalIssueSeverity.Error })),
        ...numberIssues,
        ...(batch.extraIssues?.get(draft.id) ?? []),
      ]),
    );
  }
}
