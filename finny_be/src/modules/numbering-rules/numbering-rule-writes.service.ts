import {
  composeSuggestedNumbering,
  EApiErrorCode,
  EAuditAction,
  ENumberingChoiceStatus,
  INumberingRow,
  INumberingRuleInput,
  IVoucherTypeNumberingDefault,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { addDays, calendarDateOf } from '../../common/rules/calendar';
import { toDateColumn } from '../../database/date-column';
import { isUniqueViolation } from '../../database/prisma-errors';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { ILedgerWriteOutcome, LedgerWriteService } from '../journal/ledger-write.service';
import {
  composeNumberingRow,
  INumberingRowState,
  NumberingReadsService,
} from './numbering-reads.service';
import {
  composeFirstNumber,
  findChangeDateRefusal,
  findDraftRefusal,
  FIRST_NUMBERED_DAY,
  formatDisplayDay,
  IChangeBase,
  INumberingRefusal,
  IStoredNumberingRule,
  pickKeptSuggestions,
} from './numbering-rule.rules';
import {
  composeNumberingRuleEntry,
  NUMBERING_RULE_SELECT,
  TLoggedRule,
  toStoredRule,
} from './numbering-rule.view';

type TClient = Prisma.TransactionClient;

/** Refusals about the state of the row rather than what was typed. */
const CONFLICT_CODES: ReadonlySet<EApiErrorCode> = new Set([
  EApiErrorCode.NumberingEffectiveDateTaken,
  EApiErrorCode.NumberingRuleLocked,
  EApiErrorCode.NumberingRuleInUse,
  EApiErrorCode.NumberingRuleNotLocked,
]);

const refuse = ({ code, mentions }: INumberingRefusal): AppException =>
  new AppException(
    CONFLICT_CODES.has(code) ? HttpStatus.CONFLICT : HttpStatus.BAD_REQUEST,
    code,
    `The numbering rule was refused: ${code}`,
    { mentions },
  );

const throwIf = (refusal: INumberingRefusal | null): void => {
  if (refusal !== null) {
    throw refuse(refusal);
  }
};

const locked = (): AppException =>
  refuse({ code: EApiErrorCode.NumberingRuleLocked, mentions: [] });

const dateTaken = (typeName: string, day: string): AppException =>
  refuse({
    code: EApiErrorCode.NumberingEffectiveDateTaken,
    mentions: [typeName, formatDisplayDay(day)],
  });

/** The values a rule is stored with, as typed. */
const storedValues = (input: INumberingRuleInput) => ({
  prefix: input.prefix?.trim() || null,
  pattern: input.pattern,
  seqLength: input.seqLength,
  resetCycle: input.resetCycle,
  startNumber: input.startNumber,
  effectiveFrom: toDateColumn(input.effectiveFrom),
  choiceStatus: ENumberingChoiceStatus.Custom,
});

const isLatestLocked = (state: INumberingRowState): boolean => {
  const [latest] = state.rules;
  return latest === undefined ? state.isSuggestionLocked : latest.lockedAt !== null;
};

const typeNameOf = (state: INumberingRowState): string => state.voucherType?.name ?? '';

/**
 * Thiết lập, Đổi từ ngày and Xóa of "Đánh số chứng từ" (FIN-02 UC 4.17), always of the working
 * company. Each runs in `LedgerWriteService.run`, holding the books as FIN-13 does when it gives a
 * number, and reads whether the rule is locked under that hold: a number given by the suggestion
 * before the write is seen, and none is given while it runs (QT-73 a, E28).
 */
@Injectable()
export class NumberingRuleWritesService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly reads: NumberingReadsService,
  ) {}

  /**
   * Thiết lập: replaces the latest rule of the row while it gave no number, or sets the first one.
   * A rule that follows a locked one (made by Đổi từ ngày) keeps to the checks of Đổi từ ngày.
   */
  async setup(
    user: IAuthUser,
    input: INumberingRuleInput,
    context: IAuditContext,
  ): Promise<INumberingRow> {
    const companyId = workingCompanyOf(user);
    const today = calendarDateOf(new Date());
    return this.runGuarded(companyId, input, context, async (tx) => {
      await this.holdSuggestion(tx, input.voucherTypeId);
      const state = await this.reads.readRowState(tx, companyId, input.voucherTypeId, today);
      if (isLatestLocked(state)) {
        throw locked();
      }
      const [latest, previous] = state.rules;
      if (previous === undefined) {
        throwIf(findDraftRefusal(input, { isJournal: state.isJournal, isFirstRule: true }));
      } else {
        await this.checkChange(tx, companyId, state, previous, input);
      }
      const auditEntries: IAuditEntry[] = [];
      if (latest === undefined) {
        const created = await this.create(tx, companyId, input.voucherTypeId, storedValues(input));
        auditEntries.push(composeNumberingRuleEntry(EAuditAction.Create, companyId, null, created));
      } else {
        const { count } = await tx.numberingRule.updateMany({
          where: { id: latest.id, lockedAt: null },
          data: storedValues(input),
        });
        if (count === 0) {
          throw locked();
        }
        const before = { ...latest, voucherTypeId: input.voucherTypeId };
        const after = { ...before, ...storedValues(input), effectiveFrom: input.effectiveFrom };
        auditEntries.push(composeNumberingRuleEntry(EAuditAction.Update, companyId, before, after));
      }
      if (previous !== undefined) {
        auditEntries.push(
          await this.endOn(tx, companyId, input, previous, addDays(input.effectiveFrom, -1)),
        );
      }
      return this.answer(tx, companyId, input.voucherTypeId, today, auditEntries);
    });
  }

  /**
   * Đổi từ ngày: a rule that gave a number stays as it is up to the day before the new one
   * (QT-73 b). A suggestion that gave numbers without a row is written down first, so that FIN-13
   * goes on numbering the days before by it. With `isCheckOnly` it runs every check of bước 3
   * under the same hold and answers the row as it is, writing nothing: the question comes after
   * the checks.
   */
  async changeFromDate(
    user: IAuthUser,
    input: INumberingRuleInput,
    context: IAuditContext,
    { isCheckOnly }: { isCheckOnly: boolean } = { isCheckOnly: false },
  ): Promise<INumberingRow> {
    const companyId = workingCompanyOf(user);
    const today = calendarDateOf(new Date());
    return this.runGuarded(companyId, input, context, async (tx) => {
      await this.holdSuggestion(tx, input.voucherTypeId);
      const state = await this.reads.readRowState(tx, companyId, input.voucherTypeId, today);
      const [latest] = state.rules;
      if (!isLatestLocked(state)) {
        // A second Đổi từ ngày to the same day, sent while the first was saved (E29).
        if (latest?.effectiveFrom === input.effectiveFrom) {
          throw dateTaken(typeNameOf(state), input.effectiveFrom);
        }
        throw refuse({ code: EApiErrorCode.NumberingRuleNotLocked, mentions: [] });
      }
      const base: IChangeBase = latest ?? {
        resetCycle: state.suggestion.resetCycle,
        effectiveFrom: FIRST_NUMBERED_DAY,
      };
      await this.checkChange(tx, companyId, state, base, input);
      if (isCheckOnly) {
        return { result: composeNumberingRow(state), auditEntries: [] };
      }
      const dayBefore = addDays(input.effectiveFrom, -1);
      const auditEntries: IAuditEntry[] = [];
      if (latest === undefined) {
        const kept = await this.create(tx, companyId, input.voucherTypeId, {
          prefix: state.suggestion.prefix || null,
          pattern: state.suggestion.pattern,
          seqLength: state.suggestion.seqLength,
          resetCycle: state.suggestion.resetCycle,
          startNumber: 1,
          effectiveFrom: toDateColumn(FIRST_NUMBERED_DAY),
          effectiveTo: toDateColumn(dayBefore),
          choiceStatus: ENumberingChoiceStatus.Suggested,
          lockedAt: state.suggestionLockedAt,
        });
        auditEntries.push(composeNumberingRuleEntry(EAuditAction.Create, companyId, null, kept));
      } else {
        auditEntries.push(await this.endOn(tx, companyId, input, latest, dayBefore));
      }
      const created = await this.create(tx, companyId, input.voucherTypeId, storedValues(input));
      auditEntries.push(composeNumberingRuleEntry(EAuditAction.Create, companyId, null, created));
      return this.answer(tx, companyId, input.voucherTypeId, today, auditEntries);
    });
  }

  /**
   * Xóa: a rule that gave no number. The rule it replaced, if any, ends no more (Xóa bước 2); else
   * the type goes back to its suggestion.
   */
  async remove(user: IAuthUser, id: string, context: IAuditContext): Promise<INumberingRow> {
    const companyId = workingCompanyOf(user);
    const today = calendarDateOf(new Date());
    return this.ledger.run(companyId, { audit: context }, async (tx) => {
      // The type is held before the rule is read, as in Thiết lập: types before numbering rules.
      await tx.$queryRaw`
        SELECT t."id" FROM "voucher_types" t
        JOIN "numbering_rules" r ON r."voucherTypeId" = t."id"
        WHERE r."id" = ${id} AND r."companyId" = ${companyId}
        FOR SHARE OF t`;
      const row = await tx.numberingRule.findFirst({
        where: { id, companyId },
        select: NUMBERING_RULE_SELECT,
      });
      if (row === null) {
        throw new NotFoundException('Numbering rule not found');
      }
      const rule = { ...toStoredRule(row), voucherTypeId: row.voucherTypeId };
      const inUse = refuse({ code: EApiErrorCode.NumberingRuleInUse, mentions: [] });
      if (rule.lockedAt !== null) {
        throw inUse;
      }
      const { count } = await tx.numberingRule.deleteMany({ where: { id, lockedAt: null } });
      if (count === 0) {
        throw inUse;
      }
      const auditEntries = [composeNumberingRuleEntry(EAuditAction.Delete, companyId, rule, null)];
      const replaced = await tx.numberingRule.findFirst({
        where: {
          companyId,
          voucherTypeId: rule.voucherTypeId,
          effectiveTo: toDateColumn(addDays(rule.effectiveFrom, -1)),
        },
        select: NUMBERING_RULE_SELECT,
      });
      if (replaced !== null) {
        await tx.numberingRule.update({ where: { id: replaced.id }, data: { effectiveTo: null } });
        const before = { ...toStoredRule(replaced), voucherTypeId: replaced.voucherTypeId };
        auditEntries.push(
          composeNumberingRuleEntry(EAuditAction.Update, companyId, before, {
            ...before,
            effectiveTo: null,
          }),
        );
      }
      const state = await this.reads.readRowState(tx, companyId, rule.voucherTypeId, today, {
        isActiveOnly: false,
      });
      return { result: composeNumberingRow(state), auditEntries };
    });
  }

  /** Runs a save, a clash on (company, type, effective date) answered as 5g (QT-70 c). */
  private async runGuarded(
    companyId: string,
    input: INumberingRuleInput,
    context: IAuditContext,
    work: (tx: TClient) => Promise<ILedgerWriteOutcome<INumberingRow>>,
  ): Promise<INumberingRow> {
    try {
      return await this.ledger.run(companyId, { audit: context }, work);
    } catch (error) {
      if (!isUniqueViolation(error)) {
        throw error;
      }
      const typeName =
        input.voucherTypeId === null ? '' : await this.reads.findTypeName(input.voucherTypeId);
      throw dateTaken(typeName, input.effectiveFrom);
    }
  }

  /** Đổi từ ngày 3b, 3a, 5g, then 5a to 5h with the start number fixed at 1, then 3c. */
  private async checkChange(
    tx: TClient,
    companyId: string,
    state: INumberingRowState,
    base: IChangeBase,
    input: INumberingRuleInput,
  ): Promise<void> {
    throwIf(
      findChangeDateRefusal({
        base,
        day: input.effectiveFrom,
        today: state.today,
        years: state.years,
        typeName: typeNameOf(state),
      }),
    );
    throwIf(findDraftRefusal(input, { isJournal: state.isJournal, isFirstRule: false }));
    const first = composeFirstNumber(
      { ...input, prefix: input.prefix ?? '' },
      input.effectiveFrom,
      state.years,
      // Entry numbers start at 1 every fiscal year (QT-75).
      state.isJournal ? new Map() : state.lastIssuedByCycle,
    );
    const given = await tx.journalEntry.findFirst({
      where:
        input.voucherTypeId === null
          ? { companyId, entryNumber: first }
          : { companyId, documentTypeId: input.voucherTypeId, documentNumber: first },
      select: { id: true },
    });
    if (given !== null) {
      throw refuse({ code: EApiErrorCode.NumberingNumberIssued, mentions: [first] });
    }
  }

  /**
   * 4.10 3e, QT-73 a: before the suggestion of a type changes, every company that gave a number by
   * it and set no rule keeps it as a locked SUGGESTED rule from the first numbered day, so FIN-13
   * goes on numbering it the old way. Call it in the transaction that changes the type, before the
   * change. Answers the audit lines of the rules written.
   */
  async keepLockedSuggestions(
    tx: TClient,
    type: IVoucherTypeNumberingDefault & { id: string },
  ): Promise<IAuditEntry[]> {
    const [sequences, ruled] = await Promise.all([
      tx.documentNumberSequence.findMany({
        where: { documentTypeId: type.id },
        select: { companyId: true, numberingRuleId: true, firstIssuedAt: true, cycleKey: true },
      }),
      tx.numberingRule.findMany({
        where: { voucherTypeId: type.id },
        distinct: ['companyId'],
        select: { companyId: true },
      }),
    ]);
    const suggestion = composeSuggestedNumbering(type);
    const kept = pickKeptSuggestions(sequences, new Set(ruled.map((rule) => rule.companyId)));
    return Promise.all(
      kept.map(async ({ companyId, lockedAt }) => {
        const row = await this.create(tx, companyId, type.id, {
          prefix: suggestion.prefix || null,
          pattern: suggestion.pattern,
          seqLength: suggestion.seqLength,
          resetCycle: suggestion.resetCycle,
          startNumber: 1,
          effectiveFrom: toDateColumn(FIRST_NUMBERED_DAY),
          choiceStatus: ENumberingChoiceStatus.Suggested,
          lockedAt,
        });
        return composeNumberingRuleEntry(EAuditAction.Create, companyId, null, row);
      }),
    );
  }

  /**
   * FOR SHARE on the type, as FIN-13 holds it while numbering: its suggestion does not change
   * (4.10 3e keeps it as a rule) between the read of the row and the write.
   */
  private async holdSuggestion(tx: TClient, voucherTypeId: string | null): Promise<void> {
    if (voucherTypeId !== null) {
      await tx.$queryRaw`SELECT "id" FROM "voucher_types" WHERE "id" = ${voucherTypeId} FOR SHARE`;
    }
  }

  private async create(
    tx: TClient,
    companyId: string,
    voucherTypeId: string | null,
    data: Omit<Prisma.NumberingRuleUncheckedCreateInput, 'companyId' | 'voucherTypeId'>,
  ): Promise<TLoggedRule> {
    const row = await tx.numberingRule.create({
      data: { companyId, voucherTypeId, ...data },
      select: NUMBERING_RULE_SELECT,
    });
    return { ...toStoredRule(row), voucherTypeId: row.voucherTypeId };
  }

  /** The old rule now ends the day before the new one (QT-73 b). */
  private async endOn(
    tx: TClient,
    companyId: string,
    input: INumberingRuleInput,
    rule: IStoredNumberingRule,
    effectiveTo: string,
  ): Promise<IAuditEntry> {
    await tx.numberingRule.update({
      where: { id: rule.id },
      data: { effectiveTo: toDateColumn(effectiveTo) },
    });
    const before = { ...rule, voucherTypeId: input.voucherTypeId };
    return composeNumberingRuleEntry(EAuditAction.Update, companyId, before, {
      ...before,
      effectiveTo,
    });
  }

  private async answer(
    tx: TClient,
    companyId: string,
    voucherTypeId: string | null,
    today: string,
    auditEntries: IAuditEntry[],
  ): Promise<ILedgerWriteOutcome<INumberingRow>> {
    const state = await this.reads.readRowState(tx, companyId, voucherTypeId, today);
    return { result: composeNumberingRow(state), auditEntries };
  }
}
