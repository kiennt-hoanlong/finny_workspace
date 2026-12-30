import { EJournalEntryStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { isCashAccount } from '../cash-flow-mappings/cash-flow-mapping.rules';
import { EmployeePostingNameService } from './employee-posting-name.service';
import { IRefusedDraft, JournalBatchCheckService } from './journal-batch-check.service';
import { IBatchFacts } from './journal-batch-facts.service';
import { IBatchNumbers, JournalBatchNumberingService } from './journal-batch-numbering.service';
import { IPostingBatch, postingValuesOf, typedNumberOf } from './journal-batch.rules';
import { JournalCashFlowService } from './journal-cash-flow.service';
import { CHECKSUM_VERSION, computeEntryChecksum } from './journal-entry-checksum.rules';
import { SAVED_ENTRY_SELECT, TSavedEntry } from './journal-entry-saved';
import { composePostAudit } from './journal-posting-audit';
import { IPostingActor } from './journal-posting.service';
import { LedgerBalanceService } from './ledger-balance.service';
import { LedgerWriteService } from './ledger-write.service';
import { PostingSuggestionStatsService } from './posting-suggestion-stats.service';
import { inOrderOf } from './unique-ids';

type TTx = Prisma.TransactionClient;

export interface IPostedDraft {
  id: string;
  entryNumber: string;
  documentNumber: string;
  /** Finny gave the number of the document; `false` for one typed or kept from a file. */
  isDocumentNumberGiven: boolean;
}

/** What came of a batch. Both lists keep the order the drafts were given in. */
export interface IBatchPosting {
  posted: IPostedDraft[];
  refused: IRefusedDraft[];
  /** One a posted entry, for the end of the transaction. */
  auditEntries: IAuditEntry[];
}

/** The columns the posting sets apart for each entry. */
interface IPostedValues extends IBatchNumbers {
  draft: TSavedEntry;
  checksum: string;
}

/**
 * The drafts of an import posted together (UC 4.16 step 6, UC 4.17, data-design 5.8), always inside
 * `LedgerWriteService.run` with `LEDGER_BATCH_TIMEOUT_MS`. The checks and the numbers are those of a
 * single posting (5.2): a draft that passes is posted, one that does not stays a draft and takes no
 * number. What is written goes one statement a table whatever the number of entries, since the books
 * of the company wait for all of it; an error undoes every one of them.
 *
 * It knows nothing of the import: the caller holds its row first, moves it to its next status, and
 * says which row of the file a refused draft comes from.
 */
@Injectable()
export class JournalBatchPostingService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly check: JournalBatchCheckService,
    private readonly numbering: JournalBatchNumberingService,
    private readonly balances: LedgerBalanceService,
    private readonly cashFlow: JournalCashFlowService,
    private readonly suggestionStats: PostingSuggestionStatsService,
    private readonly postingNames: EmployeePostingNameService,
  ) {}

  /** The drafts among these entries, held, in the order given; one posted or deleted is left out. */
  async lockDrafts(
    tx: TTx,
    companyId: string,
    entryIds: readonly string[],
  ): Promise<TSavedEntry[]> {
    await this.ledger.lockEntries(tx, companyId, entryIds);
    const rows = await tx.journalEntry.findMany({
      where: { companyId, id: { in: [...entryIds] }, status: EJournalEntryStatus.Draft },
      select: SAVED_ENTRY_SELECT,
    });
    return inOrderOf(entryIds, rows);
  }

  /** Why each of the drafts would be refused now. Writes nothing. */
  async findRefused(tx: TTx, companyId: string, batch: IPostingBatch): Promise<IRefusedDraft[]> {
    if (batch.drafts.length === 0) {
      return [];
    }
    const { refused } = await this.check.check(tx, companyId, batch);
    return refused;
  }

  async post(tx: TTx, actor: IPostingActor, batch: IPostingBatch): Promise<IBatchPosting> {
    if (batch.drafts.length === 0) {
      return { posted: [], refused: [], auditEntries: [] };
    }
    const { companyId, at } = actor;
    const { facts, passed, refused } = await this.check.check(tx, companyId, batch);
    if (passed.length === 0) {
      return { posted: [], refused, auditEntries: [] };
    }
    const numbers = await this.numbering.give(tx, actor, { batch, passed, facts });
    const values = this.composeValues(actor, passed, facts, numbers);
    const entryIds = passed.map(({ id }) => id);
    await this.keepPostingValues(tx, passed, facts);
    await this.markPosted(tx, actor, values);
    const { accounts } = facts;
    await this.balances.applyEntries(tx, { companyId, entryIds, accounts, sign: 1, at });
    await this.rebuildCashFlow(tx, actor, passed, facts);
    await this.suggestionStats.applyAll(tx, { companyId, entryIds, sign: 1, at });
    return {
      posted: values.map(({ draft, entry, document }) => ({
        id: draft.id,
        entryNumber: entry.number,
        documentNumber: document.number,
        isDocumentNumberGiven: typedNumberOf(draft) === null,
      })),
      refused,
      auditEntries: values.map((posted) => this.composeAudit(actor, posted, facts)),
    };
  }

  /** The checksum of each entry as step 7 of 5.2 is about to leave it. */
  private composeValues(
    { actorId, at }: IPostingActor,
    drafts: readonly TSavedEntry[],
    { references }: IBatchFacts,
    numbers: ReadonlyMap<string, IBatchNumbers>,
  ): IPostedValues[] {
    return drafts.map((draft) => {
      const given = numbers.get(draft.id);
      if (given === undefined) {
        throw new Error(`Entry ${draft.id} was given no number`);
      }
      const { entry, document } = given;
      const checksum = computeEntryChecksum(
        {
          ...draft,
          entryNumber: entry.number,
          entryNumberSeq: entry.seq,
          documentNumber: document.number,
          documentSequenceId: document.sequenceId,
          documentCycleKey: document.cycleKey,
          postedById: actorId,
          postedAt: at,
        },
        draft.lines.map((line) => ({ ...line, ...postingValuesOf(line, references) })),
      );
      return { draft, entry, document, checksum };
    });
  }

  /**
   * QT-05, QT-13, as `postingValuesOf` gave them to the checksums, and the name of each employee
   * (FIN-01 QT-21 l), which the checksums leave out: one statement for all the partners, one for the
   * expense items, one for the sub-items of projects and one for the names.
   */
  private async keepPostingValues(
    tx: TTx,
    drafts: readonly TSavedEntry[],
    { references: { partners, expenseItems, projectSubItems } }: IBatchFacts,
  ): Promise<void> {
    const entryIds = drafts.map(({ id }) => id);
    if (partners.size > 0) {
      const codes = [...partners.values()].map(({ code }) => code);
      await tx.$executeRaw`
        UPDATE "journal_entry_lines" AS "line"
        SET "partnerCodeAtPosting" = "partner"."code"
        FROM UNNEST(${[...partners.keys()]}::text[], ${codes}::text[]) AS "partner" ("id", "code")
        WHERE "line"."journalEntryId" = ANY(${entryIds}::text[])
          AND "line"."partnerId" = "partner"."id"`;
    }
    // Only a line of "Chi phí cho dự án" names a sub-item, which then speaks for its cost.
    const ownItems = [...expenseItems.values()].filter(({ isProjectCost }) => !isProjectCost);
    if (ownItems.length > 0) {
      const flags = ownItems.map(({ isDeductible }) => isDeductible);
      await tx.$executeRaw`
        UPDATE "journal_entry_lines" AS "line"
        SET "deductibleAtPosting" = "item"."isDeductible"
        FROM UNNEST(${ownItems.map(({ id }) => id)}::text[], ${flags}::boolean[])
          AS "item" ("id", "isDeductible")
        WHERE "line"."journalEntryId" = ANY(${entryIds}::text[])
          AND "line"."expenseItemId" = "item"."id"`;
    }
    if (projectSubItems.size > 0) {
      const flags = [...projectSubItems.values()].map(({ isDeductible }) => isDeductible);
      await tx.$executeRaw`
        UPDATE "journal_entry_lines" AS "line"
        SET "deductibleAtPosting" = "item"."isDeductible"
        FROM UNNEST(${[...projectSubItems.keys()]}::text[], ${flags}::boolean[])
          AS "item" ("id", "isDeductible")
        WHERE "line"."journalEntryId" = ANY(${entryIds}::text[])
          AND "line"."projectItemId" = "item"."id"`;
    }
    const nameChanges = await this.postingNames.findLastChanges(
      tx,
      drafts.flatMap(({ lines }) => lines.map(({ employeeId }) => employeeId)),
    );
    if (nameChanges.size > 0) {
      await tx.$executeRaw`
        UPDATE "journal_entry_lines" AS "line"
        SET "employeeNameLogSeq" = "change"."seq"
        FROM UNNEST(${[...nameChanges.keys()]}::text[], ${[...nameChanges.values()]}::integer[])
          AS "change" ("employeeId", "seq")
        WHERE "line"."journalEntryId" = ANY(${entryIds}::text[])
          AND "line"."employeeId" = "change"."employeeId"`;
    }
  }

  /** Steps 7 and 12 of 5.2 for every entry, in one UPDATE. */
  private async markPosted(
    tx: TTx,
    { companyId, actorId, at }: IPostingActor,
    values: readonly IPostedValues[],
  ): Promise<void> {
    const moved = await tx.$executeRaw`
      UPDATE "journal_entries" AS "entry"
      SET "status" = 'POSTED',
        "entryNumber" = "given"."entryNumber",
        "entryNumberSeq" = "given"."entryNumberSeq",
        "documentNumber" = "given"."documentNumber",
        "documentSequenceId" = "given"."documentSequenceId",
        "documentCycleKey" = "given"."documentCycleKey",
        "expectedDocumentNumber" = NULL,
        "checksum" = "given"."checksum",
        "checksumVersion" = ${CHECKSUM_VERSION}::smallint,
        "postedById" = ${actorId},
        "postedAt" = ${at},
        "updatedById" = ${actorId},
        "updatedAt" = ${at},
        "version" = "entry"."version" + 1
      FROM UNNEST(
        ${values.map(({ draft }) => draft.id)}::text[],
        ${values.map(({ entry }) => entry.number)}::text[],
        ${values.map(({ entry }) => entry.seq)}::integer[],
        ${values.map(({ document }) => document.number)}::text[],
        ${values.map(({ document }) => document.sequenceId)}::text[],
        ${values.map(({ document }) => document.cycleKey)}::text[],
        ${values.map(({ checksum }) => checksum)}::text[]
      ) AS "given" ("id", "entryNumber", "entryNumberSeq", "documentNumber",
        "documentSequenceId", "documentCycleKey", "checksum")
      WHERE "entry"."id" = "given"."id" AND "entry"."companyId" = ${companyId}
        AND "entry"."status" = 'DRAFT'`;
    if (moved !== values.length) {
      throw new Error(`Only ${moved} of ${values.length} locked drafts could be posted`);
    }
  }

  /** Step 9 of 5.2, for the entries that move cash: most of an import moves none. */
  private async rebuildCashFlow(
    tx: TTx,
    { companyId, actorId, at }: IPostingActor,
    drafts: readonly TSavedEntry[],
    { accounts }: IBatchFacts,
  ): Promise<void> {
    const withCash = drafts.filter(({ lines }) =>
      lines.some(({ accountId }) => isCashAccount(accounts.get(accountId)?.code ?? '')),
    );
    for (const { id, currencyCode, templateId } of withCash) {
      await this.cashFlow.rebuild(tx, companyId, id, {
        currencyCode,
        templateId,
        isReversal: false,
        choices: [],
        keepSavedChoices: true,
        actorId,
        at,
      });
    }
  }

  /** Data-design section 6: a line per entry, as a single posting leaves. */
  private composeAudit(
    { companyId, actorId }: IPostingActor,
    { draft, entry, document }: IPostedValues,
    { accounts }: IBatchFacts,
  ): IAuditEntry {
    return composePostAudit(draft, {
      companyId,
      actorId,
      entryNumber: entry.number,
      documentNumber: document.number,
      isDocumentNumberTyped: typedNumberOf(draft) !== null,
      // The file of the import stands for a file of the entry (QT-82 i).
      isAttachmentMissing: false,
      accounts,
    });
  }
}
