import {
  CATCH_UP_LAST_DAY,
  composeSuggestedNumbering,
  ECatalogStatus,
  ENumberingRowFilter,
  INumberingRow,
  INumberingScreen,
  matchesRowFilter,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { DEFAULT_ENTRY_NUMBERING, INumberingYear } from '../journal/journal-numbering.rules';
import {
  composeLastIssued,
  composeRuleViews,
  INumberingRowFacts,
  isCatchUpCycle,
} from './numbering-rule.rules';
import {
  NUMBERING_RULE_SELECT,
  toStoredRule,
  TVoucherTypeNumberingRow,
  VOUCHER_TYPE_NUMBERING_SELECT,
} from './numbering-rule.view';

type TClient = Prisma.TransactionClient;

/** A row of the screen with what a write needs besides. */
export interface INumberingRowState extends INumberingRowFacts {
  /** `null` for the entry numbers. */
  voucherType: TVoucherTypeNumberingRow | null;
  /** When the suggestion gave its first number after the catch-up; `null` while it gave none. */
  suggestionLockedAt: Date | null;
}

interface ISequenceRow {
  documentTypeId: string;
  cycleKey: string;
  lastIssued: number;
  numberingRuleId: string | null;
  firstIssuedAt: Date | null;
}

const AFTER_CATCH_UP = { gt: toDateColumn(CATCH_UP_LAST_DAY) };

const earliest = (moments: readonly Date[]): Date | null =>
  moments.reduce<Date | null>((first, at) => (first === null || at < first ? at : first), null);

/** The rows of the journal entry numbers, read like a type with no voucher (QT-75). */
const JOURNAL_SUGGESTION = {
  prefix: DEFAULT_ENTRY_NUMBERING.prefix,
  pattern: DEFAULT_ENTRY_NUMBERING.pattern,
  seqLength: DEFAULT_ENTRY_NUMBERING.seqLength,
  resetCycle: DEFAULT_ENTRY_NUMBERING.resetCycle,
};

export const composeNumberingRow = (state: INumberingRowState): INumberingRow => ({
  voucherType:
    state.voucherType === null
      ? null
      : { id: state.voucherType.id, code: state.voucherType.code, name: state.voucherType.name },
  rules: composeRuleViews(state),
  ...composeLastIssued(state),
});

/**
 * "Danh mục › Đánh số chứng từ" (FIN-02 UC 4.17 bước 1) of the working company: one row per voucher
 * type in use, sorted by name, then the entry numbers. A type the company set no rule for shows its
 * suggestion, locked once FIN-13 gave a number by it after the catch-up (QT-73 a, h): FIN-13 gives
 * such numbers without writing a rule, so the lock is read from its sequences and counters.
 */
@Injectable()
export class NumberingReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async findScreen(user: IAuthUser, filter: ENumberingRowFilter): Promise<INumberingScreen> {
    const companyId = workingCompanyOf(user);
    const today = calendarDateOf(new Date());
    const types = await this.prisma.voucherType.findMany({
      where: { status: ECatalogStatus.Active },
      select: VOUCHER_TYPE_NUMBERING_SELECT,
    });
    types.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
    const [states, hasNumberedEntry] = await Promise.all([
      this.readStates(this.prisma, companyId, [...types, null], today),
      this.hasNumberedEntry(this.prisma, companyId),
    ]);
    const unset = states.filter(
      (state) =>
        state.voucherType !== null && state.rules.length === 0 && !state.isSuggestionLocked,
    );
    return {
      rows: states
        .map(composeNumberingRow)
        .filter((row) => matchesRowFilter(row.rules, filter, today)),
      suggestedTypeCount: hasNumberedEntry ? null : unset.length,
    };
  }

  /**
   * One row, as a write of the row reads it in its transaction. A voucher type that does not
   * exist is not found, nor one out of use unless `isActiveOnly` is false (the row a delete leaves).
   */
  async readRowState(
    tx: TClient,
    companyId: string,
    voucherTypeId: string | null,
    today: string,
    { isActiveOnly }: { isActiveOnly: boolean } = { isActiveOnly: true },
  ): Promise<INumberingRowState> {
    const type =
      voucherTypeId === null
        ? null
        : await tx.voucherType.findFirst({
            where: {
              id: voucherTypeId,
              ...(isActiveOnly ? { status: ECatalogStatus.Active } : {}),
            },
            select: VOUCHER_TYPE_NUMBERING_SELECT,
          });
    if (voucherTypeId !== null && type === null) {
      throw new NotFoundException('Voucher type not found');
    }
    const [state] = await this.readStates(tx, companyId, [type], today);
    if (state === undefined) {
      throw new Error('No numbering row was read');
    }
    return state;
  }

  /** The name 5g quotes, read after the transaction that clashed. */
  async findTypeName(voucherTypeId: string): Promise<string> {
    const type = await this.prisma.voucherType.findUnique({
      where: { id: voucherTypeId },
      select: { name: true },
    });
    return type?.name ?? '';
  }

  private async readStates(
    client: TClient,
    companyId: string,
    types: readonly (TVoucherTypeNumberingRow | null)[],
    today: string,
  ): Promise<INumberingRowState[]> {
    const typeIds = types.flatMap((type) => (type === null ? [] : [type.id]));
    const asksJournal = types.includes(null);
    const [rules, years, sequences, journalLockedAt, journalCounters] = await Promise.all([
      client.numberingRule.findMany({
        where: {
          companyId,
          OR: [
            { voucherTypeId: { in: typeIds } },
            ...(asksJournal ? [{ voucherTypeId: null }] : []),
          ],
        },
        orderBy: { effectiveFrom: 'desc' },
        select: NUMBERING_RULE_SELECT,
      }),
      client.fiscalYear.findMany({
        where: { companyId },
        orderBy: { startDate: 'asc' },
        select: { id: true, year: true, startDate: true, endDate: true },
      }),
      client.documentNumberSequence.findMany({
        where: { companyId, documentTypeId: { in: typeIds } },
        select: {
          documentTypeId: true,
          cycleKey: true,
          lastIssued: true,
          numberingRuleId: true,
          firstIssuedAt: true,
        },
      }),
      asksJournal ? this.findJournalLockedAt(client, companyId) : Promise.resolve(null),
      asksJournal
        ? client.journalNumberCounter.findMany({
            where: { companyId },
            select: { lastSeq: true, fiscalYear: { select: { year: true } } },
          })
        : Promise.resolve([]),
    ]);
    const fiscalYears: INumberingYear[] = years.map((year) => ({
      id: year.id,
      year: year.year,
      startDate: fromDateColumn(year.startDate),
      endDate: fromDateColumn(year.endDate),
    }));
    return types.map((type) => {
      const typeId = type?.id ?? null;
      const own = sequences.filter((sequence) => sequence.documentTypeId === typeId);
      const suggestionLockedAt = type === null ? journalLockedAt : this.suggestionLockedAt(own);
      return {
        voucherType: type,
        rules: rules.filter((rule) => rule.voucherTypeId === typeId).map(toStoredRule),
        suggestion: type === null ? JOURNAL_SUGGESTION : composeSuggestedNumbering(type),
        isSuggestionLocked: suggestionLockedAt !== null,
        suggestionLockedAt,
        isJournal: type === null,
        years: fiscalYears,
        // Entry numbers count by fiscal year (QT-75), keyed as their yearly cycle is.
        lastIssuedByCycle:
          type === null
            ? new Map(
                journalCounters.map(({ lastSeq, fiscalYear }) => [
                  String(fiscalYear.year),
                  lastSeq,
                ]),
              )
            : new Map(own.map(({ cycleKey, lastIssued }) => [cycleKey, lastIssued])),
        today,
      };
    });
  }

  /** The first number the suggestion gave after the catch-up, when no rule gave it. */
  private suggestionLockedAt(sequences: readonly ISequenceRow[]): Date | null {
    return earliest(
      sequences.flatMap(({ numberingRuleId, firstIssuedAt, cycleKey }) =>
        numberingRuleId === null && firstIssuedAt !== null && !isCatchUpCycle(cycleKey)
          ? [firstIssuedAt]
          : [],
      ),
    );
  }

  /**
   * The default entry numbers are locked once a fiscal year ending after the catch-up gave one
   * (QT-73 h: entries caught up count in the years before). The counter keeps no time: the first
   * posting of those years stands for it.
   */
  private async findJournalLockedAt(client: TClient, companyId: string): Promise<Date | null> {
    const counter = await client.journalNumberCounter.findFirst({
      where: { companyId, lastSeq: { gt: 0 }, fiscalYear: { endDate: AFTER_CATCH_UP } },
      select: { fiscalYearId: true },
    });
    if (counter === null) {
      return null;
    }
    const first = await client.journalEntry.aggregate({
      where: {
        companyId,
        entryNumber: { not: null },
        fiscalYear: { endDate: AFTER_CATCH_UP },
      },
      _min: { postedAt: true },
    });
    return first._min.postedAt ?? new Date();
  }

  /** 1a: the reminder shows until the company has an entry with a number. */
  private async hasNumberedEntry(client: TClient, companyId: string): Promise<boolean> {
    const entry = await client.journalEntry.findFirst({
      where: { companyId, entryNumber: { not: null } },
      select: { id: true },
    });
    return entry !== null;
  }
}
