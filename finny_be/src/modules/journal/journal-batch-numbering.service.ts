import {
  EDocumentNumberSource,
  EJournalIssueCode,
  EJournalIssueSeverity,
  IJournalIssue,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { IBatchFacts } from './journal-batch-facts.service';
import {
  CATCH_UP_DOCUMENT_FORMAT,
  composeCatchUpNumbers,
  documentKeyOf,
  IDocumentNumber,
  IPostingBatch,
  isSequenceNumbered,
  splitIntoNumberRuns,
  typedNumberOf,
} from './journal-batch.rules';
import type { TSavedEntry } from './journal-entry-saved';
import {
  composeCycle,
  composeNumberUse,
  INumberingCycle,
  isNumberKept,
} from './journal-numbering.rules';
import { IIssuedEntryNumber, JournalNumberingService } from './journal-numbering.service';
import type { IPostingActor } from './journal-posting.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** What steps 5 and 6 of 5.2 give a draft. */
export interface IBatchNumbers {
  entry: IIssuedEntryNumber;
  document: IDocumentNumber;
}

/** The drafts of a batch that passed the checks, in its order: all of them, or those so far. */
export interface IPassedDrafts {
  batch: IPostingBatch;
  passed: readonly TSavedEntry[];
  facts: IBatchFacts;
}

const partnerIdsOf = ({ lines }: TSavedEntry): string[] =>
  uniqueIds(lines.map(({ partnerId }) => partnerId));

const isDraftNumberKept = ({ origin, documentDate }: TSavedEntry): boolean =>
  isNumberKept({
    origin,
    documentDate: documentDate === null ? null : fromDateColumn(documentDate),
  });

/** The drafts that wait for a number of one document type and cycle. */
interface IWaitingCycle {
  documentTypeId: string;
  cycle: INumberingCycle;
  draftIds: string[];
}

/** The numbers of the entries posted together (data-design 5.8), given while the books are held. */
@Injectable()
export class JournalBatchNumberingService {
  constructor(private readonly numbering: JournalNumberingService) {}

  /**
   * What only the database can say against the number of a document. A number kept from a file is
   * asked nothing: the same number there, or one beyond the sequence, is what the old books had. One
   * dated after them is asked as any other is (`isNumberKept`). `passed`: the drafts before this one,
   * whose numbers are not in the books yet.
   */
  async findDocumentIssues(
    tx: TTx,
    companyId: string,
    draft: TSavedEntry,
    { batch, passed, facts }: IPassedDrafts,
  ): Promise<IJournalIssue[]> {
    const lookup = facts.documentNumbering.get(documentKeyOf(draft) ?? '');
    const { documentTypeId, documentDate } = draft;
    if (lookup === undefined || documentTypeId === null || documentDate === null) return [];
    const isTypedAndChecked =
      typedNumberOf(draft) !== null && (batch.givesDocumentNumbers || isDraftNumberKept(draft));
    const isOfSequence = isSequenceNumbered(draft, lookup, batch);
    if (!isOfSequence && !isTypedAndChecked) return [];
    const issues = await this.numbering.findDocumentNumberIssues(tx, companyId, {
      entryId: draft.id,
      origin: draft.origin,
      source: isOfSequence ? EDocumentNumberSource.System : draft.documentNumberSource,
      documentTypeId,
      documentDate: fromDateColumn(documentDate),
      documentNumber: draft.documentNumber,
      partnerIds: partnerIdsOf(draft),
      lookup,
      posting: true,
    });
    const isTold = issues.some(({ code }) => code === EJournalIssueCode.DocumentNumberDuplicate);
    return isTold ? issues : [...issues, ...this.findRepeatsInBatch(draft, passed, facts)];
  }

  /** QT-09 c, of a number two drafts of the batch have: the first one takes it. */
  private findRepeatsInBatch(
    draft: TSavedEntry,
    passed: readonly TSavedEntry[],
    { documentNumbering }: IBatchFacts,
  ): IJournalIssue[] {
    const placeOf = (entry: TSavedEntry): { cycleKey: string; place: string } | null => {
      const typed = typedNumberOf(entry);
      const lookup = documentNumbering.get(documentKeyOf(entry) ?? '');
      const { documentTypeId, documentDate } = entry;
      if (typed === null || lookup === undefined || documentDate === null) return null;
      if (!isDraftNumberKept(entry)) return null;
      const day = fromDateColumn(documentDate);
      const { key } = composeCycle(lookup.rule?.resetCycle ?? null, day, lookup.fiscalYear);
      return { cycleKey: key, place: [documentTypeId, key, typed].join(':') };
    };
    const own = placeOf(draft);
    if (own === null) return [];
    const holders = passed
      .filter((entry) => placeOf(entry)?.place === own.place)
      .map((entry) => ({
        entryNumber: null,
        isGivenBySystem: false,
        partnerIds: partnerIdsOf(entry),
      }));
    const { takenBy } = composeNumberUse(holders, { partnerIds: partnerIdsOf(draft) });
    return takenBy === null
      ? []
      : [
          {
            code: EJournalIssueCode.DocumentNumberDuplicate,
            severity: EJournalIssueSeverity.Error,
            field: 'documentNumber',
            params: { cycleKey: own.cycleKey },
          },
        ];
  }

  /**
   * The numbers of the drafts that passed the checks, by draft id: a draft left out takes none, so
   * that neither the entries nor the documents have a gap.
   */
  async give(
    tx: TTx,
    actor: IPostingActor,
    ask: IPassedDrafts,
  ): Promise<Map<string, IBatchNumbers>> {
    const documents = await this.giveDocumentNumbers(tx, actor, ask);
    const entryNumbers = await this.giveEntryNumbers(tx, actor, ask);
    return new Map(
      ask.passed.map((draft, index) => {
        const document = documents.get(draft.id);
        const entry = entryNumbers[index];
        if (document === undefined || entry === undefined) {
          throw new Error(`Entry ${draft.id} passed the checks without its numbers`);
        }
        return [draft.id, { entry, document }];
      }),
    );
  }

  private async giveDocumentNumbers(
    tx: TTx,
    { companyId, at }: IPostingActor,
    { batch, passed, facts }: IPassedDrafts,
  ): Promise<ReadonlyMap<string, IDocumentNumber>> {
    const given = new Map<string, IDocumentNumber>();
    const waiting = new Map<string, IWaitingCycle>();
    for (const draft of passed) {
      const lookup = facts.documentNumbering.get(documentKeyOf(draft) ?? '');
      const { documentTypeId, documentDate } = draft;
      if (lookup === undefined || documentTypeId === null || documentDate === null) continue;
      const day = fromDateColumn(documentDate);
      if (isSequenceNumbered(draft, lookup, batch)) {
        const ask = { documentTypeId, documentDate: day, lookup, at };
        given.set(draft.id, await this.numbering.issueDocumentNumber(tx, companyId, ask));
        continue;
      }
      const cycle = composeCycle(lookup.rule?.resetCycle ?? null, day, lookup.fiscalYear);
      const typed = typedNumberOf(draft);
      if (typed !== null) {
        given.set(draft.id, { number: typed, sequenceId: null, cycleKey: cycle.key });
        continue;
      }
      const key = `${documentTypeId}:${cycle.key}`;
      const group = waiting.get(key) ?? { documentTypeId, cycle, draftIds: [] };
      group.draftIds.push(draft.id);
      waiting.set(key, group);
    }
    // Those of the drafts left out too: they will want the numbers they show.
    const typedNumbers = new Set([
      ...(batch.typedElsewhere ?? []),
      ...uniqueIds(batch.drafts.map(typedNumberOf)),
    ]);
    for (const { documentTypeId, cycle, draftIds } of waiting.values()) {
      const lastSeq = await this.findLastCatchUpSeq(tx, companyId, documentTypeId, cycle);
      composeCatchUpNumbers(draftIds.length, cycle, lastSeq, typedNumbers).forEach(
        (number, index) => {
          const draftId = draftIds[index];
          if (draftId !== undefined) {
            given.set(draftId, { number, sequenceId: null, cycleKey: cycle.key });
          }
        },
      );
    }
    return given;
  }

  /**
   * The last number with the look of Finny's among the documents of the cycle in the books, given or
   * typed, cancelled since or not: the next ones go on from there, and fill no number left before it.
   */
  private async findLastCatchUpSeq(
    tx: TTx,
    companyId: string,
    documentTypeId: string,
    cycle: INumberingCycle,
  ): Promise<number> {
    const { prefix, seqLength } = CATCH_UP_DOCUMENT_FORMAT;
    const start = `${prefix}-${String(cycle.year).padStart(4, '0')}-`;
    const [last] = await tx.$queryRaw<{ seq: number | null }[]>`
      SELECT MAX(substr("documentNumber", ${start.length + 1}::integer)::integer) AS "seq"
      FROM "journal_entries"
      WHERE "companyId" = ${companyId} AND "documentTypeId" = ${documentTypeId}
        AND "documentCycleKey" = ${cycle.key}
        AND "documentNumber" ~ ${`^${start}[0-9]{${seqLength},8}$`}`;
    return last?.seq ?? 0;
  }

  /** In the order of `passed`. */
  private async giveEntryNumbers(
    tx: TTx,
    { companyId, at }: IPostingActor,
    { passed, facts }: IPassedDrafts,
  ): Promise<IIssuedEntryNumber[]> {
    const runs = splitIntoNumberRuns(passed, (draft) => {
      const postingDate = fromDateColumn(draft.postingDate);
      const lookup = facts.entryNumbering.get(postingDate);
      if (lookup === undefined) {
        throw new Error(`The catalogue gave no entry numbering on ${postingDate}`);
      }
      return { postingDate, lookup };
    });
    const numbers: IIssuedEntryNumber[] = [];
    for (const { postingDate, lookup, drafts } of runs) {
      const ask = { postingDate, lookup, count: drafts.length, at };
      numbers.push(...(await this.numbering.issueEntryNumbers(tx, companyId, ask)));
    }
    return numbers;
  }
}
