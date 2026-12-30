import {
  CATCH_UP_LAST_DAY,
  EApiErrorCode,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalIssue,
  INextDocumentNumber,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import {
  DocumentNumberSource,
  JournalEntryOrigin,
  JournalEntryStatus,
  NumberResetCycle,
  Prisma,
} from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { toDateColumn } from '../../database/date-column';
import {
  composeCycle,
  composeIssuedRange,
  composeNumberUse,
  composeOpeningLastIssued,
  formatSequenceNumber,
  INumberAsker,
  INumberedEntry,
  INumberHolder,
  INumberingCycle,
  INumberingLookup,
  INumberingRule,
  INumberUse,
  isNumberKept,
  readSequenceNumber,
} from './journal-numbering.rules';
import { LedgerCatalogService } from './ledger-catalog.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** What a posting numbers: its entry number, and its document unless that is still missing. */
export interface IPostingNumberingAsk {
  postingDate: string;
  documentTypeId: string | null;
  documentDate: string | null;
}

export interface IPostingNumbering {
  entry: INumberingLookup;
  /** `null` while the entry has no voucher type or document date (DOCUMENT_INFO_MISSING). */
  document: INumberingLookup | null;
}

/**
 * The document number of an entry, as the save or the posting checks it. The partners are those of
 * an entry made by hand; without them any other entry with the number refuses it.
 */
export interface IDocumentNumberCheck extends Partial<INumberAsker> {
  /** The entry itself, left out of the duplicate check; `null` for one not saved yet. */
  entryId: string | null;
  origin: JournalEntryOrigin;
  source: DocumentNumberSource;
  documentTypeId: string;
  documentDate: string;
  /** The number typed: read only for the source `MANUAL`. */
  documentNumber: string | null;
  /** `numbering.document` of `lockNumbering`, or the same read without a lock for a draft. */
  lookup: INumberingLookup;
  /**
   * Posting refuses all four issues; a draft is saved with those that only block the posting
   * (UC 4.2 step 9, data-design 5.1 step 2), and refused only for a number beyond the sequence
   * (UC 4.2 9f).
   */
  posting: boolean;
}

/** A document number, and the entry that has it or wants it. */
export interface IHeldDocumentNumber {
  /** Left out of the search; `null` for an entry not saved yet. */
  entryId: string | null;
  documentTypeId: string;
  cycleKey: string;
  documentNumber: string;
  /** Only the entries posted before then: what a posting found, for the same one sent again. */
  postedBefore?: Date;
}

/** The number an entry with these partners has, or wants. */
export interface IAskedDocumentNumber extends IHeldDocumentNumber, INumberAsker, INumberedEntry {}

export interface IIssuedDocumentNumber {
  sequenceId: string;
  cycleKey: string;
  number: string;
}

export interface IIssuedEntryNumber {
  seq: number;
  number: string;
}

export interface IAcceptedGaps {
  fiscalYearId: string;
  seqs: readonly number[];
  /** The FIN-21 incident that accepted them. */
  incidentId: string;
  at: Date;
}

/** The sequence a number is taken from, and by which rule. */
interface ISequenceToMove {
  documentTypeId: string;
  lookup: INumberingLookup;
  rule: INumberingRule;
  cycle: INumberingCycle;
  at: Date;
}

interface ISequenceState {
  id: string;
  lastIssued: number;
  firstIssuedAt: Date | null;
  closedAt: Date | null;
  closedByPeriodId: string | null;
}

/** A number just taken from a sequence, and its place there. */
interface ITakenNumber extends IIssuedDocumentNumber {
  seq: number;
}

/** How many numbers typed by hand one question passes over, when they follow each other. */
const HELD_NUMBERS_BATCH = 200;

/**
 * The entries that hold a document number: those in the books, and the reversed or cancelled ones
 * whose number the system gave. A number typed is free again once its entry is reversed or
 * cancelled: the one made again has it. Only the entries `isNumberKept` tells.
 */
const HOLDS_NUMBER = {
  AND: [
    {
      OR: [
        { origin: JournalEntryOrigin.MANUAL },
        {
          origin: JournalEntryOrigin.ENTRY_IMPORT,
          documentDate: { gt: toDateColumn(CATCH_UP_LAST_DAY) },
        },
      ],
    },
    {
      OR: [
        { status: JournalEntryStatus.POSTED },
        {
          status: { in: [JournalEntryStatus.REVERSED, JournalEntryStatus.CANCELLED] },
          documentNumberSource: DocumentNumberSource.SYSTEM,
        },
      ],
    },
  ],
} satisfies Prisma.JournalEntryWhereInput;

const issueOf = (
  code: EJournalIssueCode,
  posting: boolean,
  params: IJournalIssue['params'],
): IJournalIssue => ({
  code,
  severity: posting ? EJournalIssueSeverity.Error : EJournalIssueSeverity.Warning,
  field: 'documentNumber',
  params,
});

/**
 * Entry numbers and document numbers (D-04, D-05, QT-08, QT-10). The numbers are given in the
 * transaction that posts, so that a posting that fails gives its numbers back: no gap. Whoever gives
 * a number holds the lock of the books of the company (`LedgerWriteService.run`), and has locked the
 * numbering rules with `lockNumbering` after the periods and the accounts (D-01); the counters and
 * the sequences are then locked by the one statement that moves them.
 *
 * It returns the numbers rather than write them on the entry: the CHECK of `journal_entries` wants
 * them in the same UPDATE that moves the entry out of draft.
 */
@Injectable()
export class JournalNumberingService {
  constructor(private readonly catalog: LedgerCatalogService) {}

  /**
   * Step 3 of 5.2: the rules of the entry number and of the document number, held FOR SHARE in id
   * order so that FIN-02 changes neither until the posting ends. Call it after the accounts and
   * the fund sources are locked, before anything is numbered.
   */
  async lockNumbering(
    tx: TTx,
    companyId: string,
    ask: IPostingNumberingAsk,
  ): Promise<IPostingNumbering> {
    const { postingDate, documentTypeId, documentDate } = ask;
    const hasDocument = documentTypeId !== null && documentDate !== null;
    const [entry, document] = await this.catalog.resolveNumberingRules(
      tx,
      companyId,
      [
        { voucherTypeId: null, date: postingDate },
        ...(hasDocument ? [{ voucherTypeId: documentTypeId, date: documentDate }] : []),
      ],
      { lock: true },
    );
    if (entry === undefined) {
      throw new Error('The catalogue gave no entry numbering');
    }
    return { entry, document: document ?? null };
  }

  /**
   * The issues of a document number that only the database can tell (QT-09 c, QT-10 g and i), to
   * merge with those of `findPostingIssues` and sort with `sortJournalIssues`:
   * - a number typed on an entry `isNumberKept` tells that another one in the books of the same type
   *   and cycle carries, unless each is of other partners (`findNumberUse`):
   *   DOCUMENT_NUMBER_DUPLICATE;
   * - a number typed that has the shape of the sequence and is beyond its last number:
   *   DOCUMENT_NUMBER_EXCEEDS_SEQUENCE;
   * - a number the system has to give from a closed sequence: DOCUMENT_SEQUENCE_CLOSED;
   * - a number the system cannot give, the day being before the numbering starts (QT-10 k):
   *   DOCUMENT_INFO_MISSING for `documentNumber`. `findDocumentIssues` takes a number of the system
   *   as present: the caller adds `documentNumber` to the `missing` of its own issue if it has one.
   *
   * Reads only. In a posting, call it after `lockNumbering`; for a draft, with an unlocked lookup.
   */
  async findDocumentNumberIssues(
    tx: TTx,
    companyId: string,
    check: IDocumentNumberCheck,
  ): Promise<IJournalIssue[]> {
    const { lookup, documentDate, posting } = check;
    const cycle = composeCycle(lookup.rule?.resetCycle ?? null, documentDate, lookup.fiscalYear);
    if (check.source === DocumentNumberSource.SYSTEM) {
      return this.findSystemNumberIssues(tx, companyId, check, cycle);
    }
    const typed = check.documentNumber?.trim() ?? '';
    if (typed === '') {
      return [];
    }
    const issues: IJournalIssue[] = [];
    const { takenBy } = await this.findNumberUse(tx, companyId, {
      entryId: check.entryId,
      origin: check.origin,
      documentDate,
      documentTypeId: check.documentTypeId,
      cycleKey: cycle.key,
      documentNumber: typed,
      partnerIds: check.partnerIds ?? [],
      postedPartnerIds: check.postedPartnerIds,
    });
    if (takenBy !== null) {
      issues.push(
        issueOf(EJournalIssueCode.DocumentNumberDuplicate, posting, { cycleKey: cycle.key }),
      );
    }
    const beyond = await this.findBeyondSequence(tx, companyId, check, cycle, typed);
    if (beyond !== undefined) {
      // UC 4.2 9f: refused at the save of the draft too.
      issues.push(
        issueOf(EJournalIssueCode.DocumentNumberExceedsSequence, true, {
          lastIssuedNumber: beyond,
        }),
      );
    }
    return issues;
  }

  /**
   * Step 5 of 5.2 for a number of the system: the next number of the sequence of the type and the
   * cycle of the document date, the sequence opened on its first number (data-design 3.8). The
   * rule that gives it is locked for good (FIN-02 QT-73 a). A sequence closed since the check
   * refuses the posting with DOCUMENT_SEQUENCE_CLOSED. A number in the books already, typed on a day
   * before the numbering started (D-05), is passed over for the next one that is free (UC 4.4 5c).
   *
   * The caller holds the books and the rules (`lockNumbering`) and writes `documentNumber`,
   * `documentSequenceId` and `documentCycleKey` in the UPDATE that posts the entry.
   */
  async issueDocumentNumber(
    tx: TTx,
    companyId: string,
    ask: { documentTypeId: string; documentDate: string; lookup: INumberingLookup; at: Date },
  ): Promise<IIssuedDocumentNumber> {
    const { documentTypeId, documentDate, lookup, at } = ask;
    const { rule } = lookup;
    if (rule === null) {
      throw new Error('No document number is given on that day: check the entry first');
    }
    const cycle = composeCycle(rule.resetCycle, documentDate, lookup.fiscalYear);
    if (rule.id !== null) {
      await this.catalog.markNumberingRuleUsed(tx, rule.id, at);
    }
    await tx.$executeRaw`
      INSERT INTO "document_number_sequences"
        ("id", "companyId", "documentTypeId", "numberingRuleId", "cycleKey", "lastIssued")
      VALUES (gen_random_uuid()::text, ${companyId}, ${documentTypeId}, ${rule.id}, ${cycle.key},
        ${composeOpeningLastIssued(rule, cycle)})
      ON CONFLICT ("companyId", "documentTypeId", "cycleKey") DO NOTHING`;
    const sequence = { documentTypeId, lookup, rule, cycle, at };
    let taken = await this.takeNumber(tx, companyId, sequence, 1);
    while ((await this.countHeldFrom(tx, companyId, sequence, taken.seq, 1)) > 0) {
      // A year of them may follow each other: those right after it are passed over in one step.
      const held = await this.countHeldFrom(
        tx,
        companyId,
        sequence,
        taken.seq + 1,
        HELD_NUMBERS_BATCH,
      );
      taken = await this.takeNumber(tx, companyId, sequence, held + 1);
    }
    const { sequenceId, cycleKey, number } = taken;
    return { sequenceId, cycleKey, number };
  }

  /**
   * Step 6 of 5.2: `count` consecutive entry numbers of the fiscal year of the posting date, by one
   * INSERT ... ON CONFLICT DO UPDATE ... RETURNING (data-design 3.7, D-04). The row it moves stays
   * locked until the transaction ends, so a second posting waits and goes on from there; a posting
   * that fails gives its numbers back. The rule gives the look only (QT-75): the count starts at 1
   * every fiscal year whatever its start number.
   */
  async issueEntryNumbers(
    tx: TTx,
    companyId: string,
    ask: { postingDate: string; lookup: INumberingLookup; count: number; at: Date },
  ): Promise<IIssuedEntryNumber[]> {
    const { postingDate, lookup, count, at } = ask;
    const { rule, fiscalYear } = lookup;
    if (count < 1) {
      return [];
    }
    if (rule === null || fiscalYear === null) {
      throw new Error(`No fiscal year of the company holds ${postingDate}`);
    }
    if (rule.id !== null) {
      await this.catalog.markNumberingRuleUsed(tx, rule.id, at);
    }
    const [counter] = await tx.$queryRaw<{ lastSeq: number }[]>`
      INSERT INTO "journal_number_counters" AS "counter" ("companyId", "fiscalYearId", "lastSeq")
      VALUES (${companyId}, ${fiscalYear.id}, ${count})
      ON CONFLICT ("companyId", "fiscalYearId")
        DO UPDATE SET "lastSeq" = "counter"."lastSeq" + EXCLUDED."lastSeq"
      RETURNING "lastSeq"`;
    if (counter === undefined) {
      throw new Error('The entry number counter answered nothing');
    }
    const cycle = composeCycle(NumberResetCycle.YEARLY, postingDate, fiscalYear);
    return composeIssuedRange(counter.lastSeq, count).map((seq) => ({
      seq,
      number: formatSequenceNumber(rule, cycle, seq),
    }));
  }

  /**
   * The number a draft numbered by the system shows (QT-10 h, D-05): the next one of the sequence
   * as it is now. It reserves nothing and locks nothing: the number given at posting may differ,
   * which the posting tells with DOCUMENT_NUMBER_REASSIGNED.
   */
  async expectDocumentNumber(
    tx: TTx,
    companyId: string,
    query: { documentTypeId: string; documentDate: string },
  ): Promise<INextDocumentNumber> {
    const { documentTypeId, documentDate } = query;
    const [lookup] = await this.catalog.resolveNumberingRules(
      tx,
      companyId,
      [{ voucherTypeId: documentTypeId, date: documentDate }],
      { lock: false },
    );
    const rule = lookup?.rule ?? null;
    if (lookup === undefined || rule === null) {
      return { number: null, cycleKey: null, sequenceClosed: false, lastIssuedNumber: null };
    }
    const cycle = composeCycle(rule.resetCycle, documentDate, lookup.fiscalYear);
    const state = await this.readSequence(tx, companyId, documentTypeId, cycle.key);
    const lastIssued = state?.lastIssued ?? composeOpeningLastIssued(rule, cycle);
    return {
      number: formatSequenceNumber(rule, cycle, lastIssued + 1),
      cycleKey: cycle.key,
      sequenceClosed: (state?.closedAt ?? null) !== null,
      lastIssuedNumber: this.lastIssuedNumber(rule, cycle, state),
    };
  }

  /**
   * The entry numbers of a fiscal year that no entry carries and no resolved incident accepted
   * (FIN-21 QT-33.1): what the integrity check reports. Entries keep their number once given,
   * cancelled ones included, so a gap means a number was lost.
   */
  async findEntryNumberGaps(tx: TTx, companyId: string, fiscalYearId: string): Promise<number[]> {
    const rows = await tx.$queryRaw<{ seq: number }[]>`
      SELECT "series"."seq"
      FROM "journal_number_counters" AS "counter"
      CROSS JOIN LATERAL generate_series(1, "counter"."lastSeq") AS "series"("seq")
      WHERE "counter"."companyId" = ${companyId} AND "counter"."fiscalYearId" = ${fiscalYearId}
        AND NOT EXISTS (
          SELECT 1 FROM "journal_entries" AS "entry"
          WHERE "entry"."companyId" = "counter"."companyId"
            AND "entry"."fiscalYearId" = "counter"."fiscalYearId"
            AND "entry"."entryNumberSeq" = "series"."seq")
        AND NOT EXISTS (
          SELECT 1 FROM "journal_number_accepted_gaps" AS "gap"
          WHERE "gap"."companyId" = "counter"."companyId"
            AND "gap"."fiscalYearId" = "counter"."fiscalYearId"
            AND "gap"."seq" = "series"."seq")
      ORDER BY "series"."seq"`;
    return rows.map(({ seq }) => seq);
  }

  /**
   * FIN-21 QT-33.1 c: the missing numbers an incident accepted, which the next check passes over.
   * Accepting a number twice keeps the first acceptance. Answers how many were added.
   */
  async acceptEntryNumberGaps(tx: TTx, companyId: string, gaps: IAcceptedGaps): Promise<number> {
    if (gaps.seqs.length === 0) {
      return 0;
    }
    const { count } = await tx.journalNumberAcceptedGap.createMany({
      data: gaps.seqs.map((seq) => ({
        companyId,
        fiscalYearId: gaps.fiscalYearId,
        seq,
        incidentId: gaps.incidentId,
        acceptedAt: gaps.at,
      })),
      skipDuplicates: true,
    });
    return count;
  }

  /** Moves the sequence on by `step`, to the number it answers. */
  private async takeNumber(
    tx: TTx,
    companyId: string,
    { documentTypeId, lookup, rule, cycle, at }: ISequenceToMove,
    step: number,
  ): Promise<ITakenNumber> {
    // A NEVER rule that follows a NEVER rule goes on in the same row: the rule is the one that
    // gives the number, the count goes on (data-design 3.8).
    const [issued] = await tx.$queryRaw<{ id: string; lastIssued: number }[]>`
      UPDATE "document_number_sequences"
      SET "lastIssued" = "lastIssued" + ${step}, "numberingRuleId" = ${rule.id},
        "firstIssuedAt" = COALESCE("firstIssuedAt", ${at})
      WHERE "companyId" = ${companyId} AND "documentTypeId" = ${documentTypeId}
        AND "cycleKey" = ${cycle.key} AND "closedAt" IS NULL
      RETURNING "id", "lastIssued"`;
    if (issued === undefined) {
      const closed = await this.closedIssue(tx, companyId, documentTypeId, lookup, cycle, true);
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        EApiErrorCode.JournalEntryPostBlocked,
        `The document numbers of cycle ${cycle.key} are closed`,
        { details: [closed] },
      );
    }
    return {
      sequenceId: issued.id,
      cycleKey: cycle.key,
      number: formatSequenceNumber(rule, cycle, issued.lastIssued),
      seq: issued.lastIssued,
    };
  }

  /** Of `limit` numbers from the one at `seq` on, how many are held before the first free one. */
  private async countHeldFrom(
    tx: TTx,
    companyId: string,
    { documentTypeId, rule, cycle }: ISequenceToMove,
    seq: number,
    limit: number,
  ): Promise<number> {
    const numbers = Array.from({ length: limit }, (_number, index) =>
      formatSequenceNumber(rule, cycle, seq + index),
    );
    const holders = await tx.journalEntry.findMany({
      where: {
        companyId,
        documentTypeId,
        documentCycleKey: cycle.key,
        documentNumber: { in: numbers },
        ...HOLDS_NUMBER,
      },
      select: { documentNumber: true },
    });
    const held = new Set(holders.map(({ documentNumber }) => documentNumber));
    const freeAt = numbers.findIndex((number) => !held.has(number));
    return freeAt === -1 ? limit : freeAt;
  }

  private async findSystemNumberIssues(
    tx: TTx,
    companyId: string,
    { documentTypeId, lookup, posting }: IDocumentNumberCheck,
    cycle: INumberingCycle,
  ): Promise<IJournalIssue[]> {
    if (lookup.rule === null) {
      return [
        issueOf(EJournalIssueCode.DocumentInfoMissing, posting, { missing: ['documentNumber'] }),
      ];
    }
    const state = await this.readSequence(tx, companyId, documentTypeId, cycle.key);
    if (state === null || state.closedAt === null) {
      return [];
    }
    return [await this.closedIssue(tx, companyId, documentTypeId, lookup, cycle, posting, state)];
  }

  /**
   * QT-09 c: who refuses the number to the entry, or whom to tell of. Only the entries `isNumberKept`
   * tells take part. The database holds apart only the numbers the system gave to those made by hand
   * (`journal_entries_system_document_number_key`): a write asks this under the lock of the books,
   * where no other entry takes the number meanwhile.
   */
  async findNumberUse(
    tx: TTx,
    companyId: string,
    { origin, documentDate, partnerIds, postedPartnerIds, ...held }: IAskedDocumentNumber,
  ): Promise<INumberUse> {
    const holders = isNumberKept({ origin, documentDate })
      ? await this.findNumberHolders(tx, companyId, held)
      : [];
    if (holders.length === 0) {
      return { takenBy: null, repeats: null };
    }
    const named = [partnerIds, postedPartnerIds ?? [], ...holders.map((held) => held.partnerIds)];
    const keptIds = await this.catalog.readKeptPartnerIds(tx, uniqueIds(named.flat()));
    const keep = (ids: readonly string[]): string[] =>
      uniqueIds(ids.map((id) => keptIds.get(id) ?? id));
    return composeNumberUse(
      holders.map((holder) => ({ ...holder, partnerIds: keep(holder.partnerIds) })),
      {
        partnerIds: keep(partnerIds),
        postedPartnerIds: postedPartnerIds && keep(postedPartnerIds),
      },
    );
  }

  /** The other entries that hold the number, the last posted first, with the partners they name. */
  private async findNumberHolders(
    tx: TTx,
    companyId: string,
    { entryId, documentTypeId, cycleKey, documentNumber, postedBefore }: IHeldDocumentNumber,
  ): Promise<INumberHolder[]> {
    const holders = await tx.journalEntry.findMany({
      where: {
        companyId,
        documentTypeId,
        documentCycleKey: cycleKey,
        documentNumber,
        ...HOLDS_NUMBER,
        ...(entryId === null ? {} : { id: { not: entryId } }),
        ...(postedBefore === undefined ? {} : { postedAt: { lt: postedBefore } }),
      },
      orderBy: { postedAt: 'desc' },
      select: {
        entryNumber: true,
        documentNumberSource: true,
        lines: {
          where: { partnerId: { not: null } },
          distinct: ['partnerId'],
          select: { partnerId: true },
        },
      },
    });
    return holders.map(({ entryNumber, documentNumberSource, lines }) => ({
      entryNumber,
      isGivenBySystem: documentNumberSource === DocumentNumberSource.SYSTEM,
      partnerIds: uniqueIds(lines.map(({ partnerId }) => partnerId)),
    }));
  }

  /**
   * QT-10 i: `undefined` when the typed number is not refused; else the last number of the
   * sequence, `null` when it has given none, since then every number of its shape is refused.
   * Not for a day the system gives no number (QT-10 k).
   */
  private async findBeyondSequence(
    tx: TTx,
    companyId: string,
    { documentTypeId, lookup }: IDocumentNumberCheck,
    cycle: INumberingCycle,
    typed: string,
  ): Promise<string | null | undefined> {
    const { rule } = lookup;
    const seq = rule === null ? null : readSequenceNumber(rule, cycle, typed);
    if (rule === null || seq === null) {
      return undefined;
    }
    const state = await this.readSequence(tx, companyId, documentTypeId, cycle.key);
    const lastIssuedNumber = this.lastIssuedNumber(rule, cycle, state);
    const refused = lastIssuedNumber === null || seq > (state?.lastIssued ?? 0);
    return refused ? lastIssuedNumber : undefined;
  }

  /** The last number given, as printed; `null` when the sequence has given none. */
  private lastIssuedNumber(
    rule: INumberingRule,
    cycle: INumberingCycle,
    state: ISequenceState | null,
  ): string | null {
    return state === null || state.firstIssuedAt === null
      ? null
      : formatSequenceNumber(rule, cycle, state.lastIssued);
  }

  private async closedIssue(
    tx: TTx,
    companyId: string,
    documentTypeId: string,
    lookup: INumberingLookup,
    cycle: INumberingCycle,
    posting: boolean,
    known?: ISequenceState,
  ): Promise<IJournalIssue> {
    const state = known ?? (await this.readSequence(tx, companyId, documentTypeId, cycle.key));
    const periodId = state?.closedByPeriodId ?? null;
    return issueOf(EJournalIssueCode.DocumentSequenceClosed, posting, {
      documentTypeName: lookup.voucherTypeName,
      cycleKey: cycle.key,
      lockedPeriod:
        periodId === null ? null : await this.catalog.findPeriodMonth(tx, companyId, periodId),
    });
  }

  private readSequence(
    tx: TTx,
    companyId: string,
    documentTypeId: string,
    cycleKey: string,
  ): Promise<ISequenceState | null> {
    return tx.documentNumberSequence.findUnique({
      where: { companyId_documentTypeId_cycleKey: { companyId, documentTypeId, cycleKey } },
      select: {
        id: true,
        lastIssued: true,
        firstIssuedAt: true,
        closedAt: true,
        closedByPeriodId: true,
      },
    });
  }
}
