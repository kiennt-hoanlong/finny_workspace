import {
  CASH_FLOW_REASON_MAX_LENGTH,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECashFlowClassification,
  ECashFlowIndicatorSource,
  ECashFlowSkipReason,
  ECompanyStatus,
  EJournalEntryKind,
  EJournalEntryStatus,
  IBulkAssignCashFlowInput,
  IBulkAssignCashFlowResult,
  ICashFlowIndicatorChoice,
  ICashFlowLineRef,
  ICashFlowLineView,
  ICashFlowSkippedLine,
  ICashFlowSplitPartInput,
  ISplitCashFlowLineInput,
  IUpdateCashFlowLineInput,
  TCashFlowPeriod,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { limitText } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import {
  ICashFlowEntryChange,
  ICashFlowSave,
  isAssignedBy,
  isSplitBy,
  lastChangeOf,
} from './cash-flow-line-changes.rules';
import { CashFlowLineChangesService } from './cash-flow-line-changes.service';
import {
  CASH_FLOW_GROUP_LINE_SELECT,
  cashFlowGroupKey,
  copyOfGroup,
  TCashFlowGroupLine,
  toCashFlowGroups,
} from './cash-flow-line-group';
import { CashFlowLineReadService } from './cash-flow-line-read.service';
import { cashFlowLineErrors } from './cash-flow-line.errors';
import {
  findCashFlowEditRefusal,
  ICashFlowEditFacts,
  isChoiceComplete,
  isGroupAsRead,
  sumAmounts,
  TCashFlowEditRefusal,
} from './cash-flow-line.rules';
import { CashFlowMirrorService, TCashFlowMirrors } from './cash-flow-mirror.service';
import { journalEntryErrors } from './journal-entry.errors';
import { IPostingPeriod, LedgerCatalogService } from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';

type TTx = Prisma.TransactionClient;

/** The entry of a cash line, read under its lock, with its period read under the period's own. */
interface ILockedEntry extends ICashFlowEntryChange {
  id: string;
  entryNumber: string | null;
  period: IPostingPeriod;
  /** Whether its lines may change, but for whose each of them is. */
  facts: Omit<ICashFlowEditFacts, 'isOfOriginal'>;
  isReversal: boolean;
  /** The posted reversal, which follows the entry (M-18). */
  reversal: { id: string; entryNumber: string | null; period: IPostingPeriod } | null;
}

interface ILockedLines {
  /** Every line of the entries, by id. */
  lines: Map<string, TCashFlowGroupLine>;
  /** The whole group of each of them, by part number. */
  groups: Map<string, readonly TCashFlowGroupLine[]>;
  entries: Map<string, ILockedEntry>;
  /** `CashFlowMirrorService.findOwnLines` of the entries. */
  ownLines: ReadonlySet<string>;
  /** The groups of the reversals of the entries, which follow a change on them (M-18). */
  mirrors: TCashFlowMirrors;
}

/** A choice checked against B03, with the code of the indicator, which the log names it by. */
type TResolved<TChoice extends ICashFlowIndicatorChoice> = TChoice & {
  indicatorCode: string | null;
};

/** Who changes a line, when and why (QT-79 d, e). */
interface IEdit extends ICashFlowSave {
  at: Date;
}

/** A group a write changed, which the reversal of its entry follows (M-18). */
interface IChangedGroup {
  companyId: string;
  entry: ILockedEntry;
  journalLineId: string;
  lineNo: number;
  groupNo: number;
}

const unique = (ids: readonly string[]): string[] => [...new Set(ids)];

/** 3c: a "Lý do" longer than its box takes is refused before anything is read. */
const composeEdit = (user: IAuthUser, reason: string | null): IEdit => ({
  actorId: user.id,
  at: new Date(),
  reason: limitText('reason', reason, CASH_FLOW_REASON_MAX_LENGTH),
});

const toPeriod = (period: IPostingPeriod): TCashFlowPeriod => ({
  id: period.id,
  startDate: period.startDate,
  endDate: period.endDate,
  isLocked: !period.isOpen,
});

/** The period a `PERIOD_LOCKED` names: the entry's, else the one of its reversal. */
const lockedPeriodOf = (entry: ILockedEntry): IPostingPeriod =>
  entry.period.isOpen && entry.reversal !== null ? entry.reversal.period : entry.period;

/** The parts of a group as the log keeps them before and after. */
const logParts = (parts: readonly TCashFlowGroupLine[]) =>
  parts.map((part) => ({
    partNo: part.partNo,
    amount: part.amount.toNumber(),
    classification: part.classification,
    indicatorCode: part.indicator?.code ?? null,
  }));

/**
 * Routes 6.2 to 6.4 (UC 4.14, QT-79, data-design 5.7): the indicator of cash lines changed by an
 * accountant. Nothing of the books moves, so the books of the company are not held: the entries
 * are locked, then their periods (D-01), and every check reads what is under those locks. A change
 * on a reversed entry is made on its reversal in the same transaction (M-18). The amounts, the
 * checksum and the revisions of the entry stay as they are. A save sent again, whose first answer
 * never came, is told as saved and writes nothing, whatever became of the period meanwhile.
 */
@Injectable()
export class CashFlowLineWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerWriteService,
    private readonly catalog: LedgerCatalogService,
    private readonly reads: CashFlowLineReadService,
    private readonly mirrors: CashFlowMirrorService,
    private readonly changes: CashFlowLineChangesService,
  ) {}

  /** Route 6.2: an indicator, or "Không tính", for one line. */
  async update(
    user: IAuthUser,
    id: string,
    input: IUpdateCashFlowLineInput,
    audit: IAuditContext,
  ): Promise<ICashFlowLineView> {
    const companyId = workingCompanyOf(user);
    const edit = composeEdit(user, input.reason);
    const choice = await this.resolveChoice(input);
    await this.ledger.run(companyId, { audit, holdBooks: false }, async (tx) => {
      const locked = await this.lockLines(tx, companyId, [id]);
      const found = locked.lines.get(id);
      const isAsRead = found?.version === input.version;
      const asked = { group: this.partsOf(locked, found), askedIds: [id] };
      if (found !== undefined && !isAsRead && isAssignedBy(found, asked, choice, edit)) {
        return { result: undefined, auditEntries: [] };
      }
      const line = this.requireEditable(locked, found);
      const entry = this.entryOf(locked, line);
      if (!isAsRead) {
        throw await this.changes.describeChange(tx, entry, [line], user.id);
      }
      if (!(await this.setChoice(tx, line, choice, edit))) {
        throw cashFlowLineErrors.stale();
      }
      const auditEntries = [
        this.composeLineAudit(entry, line, choice, edit),
        ...(await this.followOnReversal(tx, locked, this.groupOf(entry, line))),
      ];
      return { result: undefined, auditEntries };
    });
    const [view] = await this.reads.readViews(user, [id]);
    if (view === undefined) {
      throw cashFlowLineErrors.notFound();
    }
    return view;
  }

  /**
   * Route 6.3: the parts replace the whole group the line is in (QT-79 c); one part undoes the split
   * (chốt 6b A13). A part keeps the id of the part of the same number it replaces.
   */
  async split(
    user: IAuthUser,
    id: string,
    input: ISplitCashFlowLineInput,
    audit: IAuditContext,
  ): Promise<ICashFlowLineView[]> {
    const companyId = workingCompanyOf(user);
    const edit = composeEdit(user, input.reason);
    const parts = await this.resolveChoices(input.parts, 'parts');
    // The part it is asked from may be gone, joined since with those read with it: any of these
    // then leads to what the group became.
    const readIds = unique([id, ...input.current.map((part) => part.id)]);
    const partIds = await this.ledger.run(companyId, { audit, holdBooks: false }, async (tx) => {
      const locked = await this.lockLines(tx, companyId, readIds);
      const [found] = readIds.flatMap((readId) => locked.lines.get(readId) ?? []);
      const group = this.partsOf(locked, found);
      const isAsRead = isGroupAsRead(group, input.current);
      if (!isAsRead && isSplitBy(group, parts, edit)) {
        return { result: group.map((part) => part.id), auditEntries: [] };
      }
      const line = this.requireEditable(locked, found);
      if (!isAsRead) {
        throw await this.changes.describeChange(tx, this.entryOf(locked, line), group, user.id);
      }
      const lineAmount = sumAmounts(group.map(({ amount }) => ({ amount: amount.toNumber() })));
      const partsTotal = sumAmounts(parts);
      if (partsTotal !== lineAmount) {
        throw cashFlowLineErrors.splitMismatch(partsTotal, lineAmount);
      }
      const ids = await this.replaceGroup(tx, group, parts, edit);
      const changed = this.groupOf(this.entryOf(locked, line), line);
      const auditEntries = [
        await this.composeGroupAudit(tx, changed, group, line.id, edit.reason),
        ...(await this.followOnReversal(tx, locked, changed)),
      ];
      return { result: ids, auditEntries };
    });
    return this.reads.readViews(user, partIds);
  }

  /**
   * Route 6.4 (chốt 6b A9, A10): one choice for every line sent. A line that cannot change is told
   * in `skipped` with the code it alone would get, and the others still change (UC 4.14, 5a).
   */
  async bulkAssign(
    user: IAuthUser,
    input: IBulkAssignCashFlowInput,
    audit: IAuditContext,
  ): Promise<IBulkAssignCashFlowResult> {
    const companyId = workingCompanyOf(user);
    const edit = composeEdit(user, input.reason);
    const choice = await this.resolveChoice(input);
    // A line sent twice is changed once, at the version it was first sent with.
    const items = input.items.filter(
      (item, index) => input.items.findIndex(({ id }) => id === item.id) === index,
    );
    const askedIds = items.map(({ id }) => id);
    return this.ledger.run(companyId, { audit, holdBooks: false }, async (tx) => {
      const locked = await this.lockLines(tx, companyId, askedIds);
      const updated: ICashFlowLineRef[] = [];
      const skipped: ICashFlowSkippedLine[] = [];
      const auditEntries: IAuditEntry[] = [];
      const changed = new Map<string, IChangedGroup>();
      for (const item of items) {
        const line = locked.lines.get(item.id);
        if (line === undefined) {
          skipped.push({
            id: item.id,
            reason: ECashFlowSkipReason.LineNotFound,
            entryNumber: null,
            period: null,
            changedByYou: false,
          });
          continue;
        }
        const isAsRead = line.version === item.version;
        const asked = { group: this.partsOf(locked, line), askedIds };
        if (!isAsRead && isAssignedBy(line, asked, choice, edit)) {
          updated.push({ id: line.id, version: line.version });
          continue;
        }
        const entry = this.entryOf(locked, line);
        const skip = (reason: ICashFlowSkippedLine['reason'], period: IPostingPeriod): void => {
          skipped.push({
            id: item.id,
            reason,
            entryNumber: entry.entryNumber,
            period: toPeriod(period),
            changedByYou:
              reason === ECashFlowSkipReason.LineStale &&
              lastChangeOf(entry, [line]).actorId === user.id,
          });
        };
        const refusal = this.refusalOf(locked, line);
        if (refusal !== null) {
          const isLocked = refusal === ECashFlowSkipReason.PeriodLocked;
          skip(refusal, isLocked ? lockedPeriodOf(entry) : entry.period);
          continue;
        }
        if (!isAsRead || !(await this.setChoice(tx, line, choice, edit))) {
          skip(ECashFlowSkipReason.LineStale, entry.period);
          continue;
        }
        updated.push({ id: item.id, version: line.version + 1 });
        auditEntries.push(this.composeLineAudit(entry, line, choice, edit));
        const group = this.groupOf(entry, line);
        changed.set(cashFlowGroupKey(group.journalLineId, group.groupNo), group);
      }
      for (const group of changed.values()) {
        auditEntries.push(...(await this.followOnReversal(tx, locked, group)));
      }
      return { result: { updated, skipped }, auditEntries };
    });
  }

  private async resolveChoice<TChoice extends ICashFlowIndicatorChoice>(
    choice: TChoice,
  ): Promise<TResolved<TChoice>> {
    const [resolved] = await this.resolveChoices([choice], null);
    if (resolved === undefined) {
      throw new Error('One choice resolves to one');
    }
    return resolved;
  }

  /**
   * QT-79: "Không tính", or a detail line of B03; never "Chưa phân loại" again (the DTO lets only
   * the two through). An indicator that is no line of B03 is a body the screens never send.
   */
  private async resolveChoices<TChoice extends ICashFlowIndicatorChoice>(
    choices: readonly TChoice[],
    field: string | null,
  ): Promise<TResolved<TChoice>[]> {
    choices.forEach((choice, index) => {
      if (!isChoiceComplete(choice)) {
        const at = field === null ? '' : `${field}.${index}.`;
        throw journalEntryErrors.rejected(
          `${at}indicatorId: given exactly when classification is ${ECashFlowClassification.Classified}`,
        );
      }
    });
    const ids = unique(
      choices.flatMap(({ indicatorId }) => (indicatorId === null ? [] : [indicatorId])),
    );
    const found = await this.catalog.readCashFlowIndicators(this.prisma, ids);
    const unknown = ids.filter((id) => !found.has(id));
    if (unknown.length > 0) {
      throw journalEntryErrors.rejected(`indicatorId: ${unknown.join(', ')} is no line of B03`);
    }
    const total = ids.flatMap((id) => found.get(id) ?? []).find(({ isTotal }) => isTotal);
    if (total !== undefined) {
      throw cashFlowLineErrors.indicatorIsTotal(total.code);
    }
    return choices.map((choice) => ({
      ...choice,
      indicatorCode:
        choice.indicatorId === null ? null : (found.get(choice.indicatorId)?.code ?? null),
    }));
  }

  /**
   * Data-design 5.7: the entries of the lines and their reversals FOR UPDATE, in id order, so that
   * no amendment builds the lines again meanwhile; then their periods FOR SHARE, so that none is
   * locked meanwhile (D-01). The lines are read again under those locks.
   */
  private async lockLines(
    tx: TTx,
    companyId: string,
    ids: readonly string[],
  ): Promise<ILockedLines> {
    const located = await tx.cashFlowLine.findMany({
      where: { companyId, id: { in: [...ids] } },
      select: { journalEntryId: true },
    });
    const entryIds = unique(located.map(({ journalEntryId }) => journalEntryId));
    const reversals = await tx.journalEntry.findMany({
      where: { companyId, reversesEntryId: { in: entryIds } },
      select: { id: true },
    });
    const lockedIds = new Set(
      await this.ledger.lockEntries(tx, companyId, [...entryIds, ...reversals.map(({ id }) => id)]),
    );
    const entryRows = await tx.journalEntry.findMany({
      where: { companyId, id: { in: entryIds } },
      select: {
        id: true,
        entryNumber: true,
        status: true,
        kind: true,
        revisionCount: true,
        reversesEntryId: true,
        periodId: true,
        updatedAt: true,
        updatedById: true,
        reversedBy: {
          where: { status: EJournalEntryStatus.Posted },
          select: { id: true, entryNumber: true, periodId: true },
        },
      },
    });
    // A reversal made and posted between the two reads above: locked out of id order. Rare; the
    // database breaks a deadlock it may cause, and `run` tries again.
    const late = entryRows.flatMap(({ reversedBy }) =>
      reversedBy.flatMap(({ id }) => (lockedIds.has(id) ? [] : [id])),
    );
    await this.ledger.lockEntries(tx, companyId, late);
    const periods = await this.catalog.lockPeriods(
      tx,
      companyId,
      unique(entryRows.flatMap((row) => [row.periodId, ...row.reversedBy.map((r) => r.periodId)])),
    );
    await this.assertCompanyActive(tx, companyId);
    const periodById = new Map(periods.map((period) => [period.id, period]));
    const periodOf = (periodId: string): IPostingPeriod => {
      const period = periodById.get(periodId);
      if (period === undefined) {
        throw new Error(`The period ${periodId} of an entry is not of its company`);
      }
      return period;
    };
    const entries = new Map(
      entryRows.map((row): [string, ILockedEntry] => {
        const [posted] = row.reversedBy;
        const period = periodOf(row.periodId);
        const reversal =
          posted === undefined
            ? null
            : { id: posted.id, entryNumber: posted.entryNumber, period: periodOf(posted.periodId) };
        const facts = {
          status: row.status,
          periodIsOpen: period.isOpen,
          reversalPeriodIsOpen: reversal === null ? null : reversal.period.isOpen,
        };
        const isReversal = row.kind === EJournalEntryKind.Reversal;
        const { id, entryNumber, updatedAt, updatedById } = row;
        return [
          id,
          { id, entryNumber, updatedAt, updatedById, period, facts, isReversal, reversal },
        ];
      }),
    );
    const lines = await tx.cashFlowLine.findMany({
      where: { companyId, journalEntryId: { in: entryIds } },
      orderBy: { partNo: 'asc' },
      select: CASH_FLOW_GROUP_LINE_SELECT,
    });
    return {
      lines: new Map(lines.map((line) => [line.id, line])),
      groups: new Map(
        toCashFlowGroups(lines).flatMap(({ parts }) => parts.map((part) => [part.id, parts])),
      ),
      entries,
      ownLines: await this.mirrors.findOwnLines(tx, entryRows),
      mirrors: await this.mirrors.findMirrors(
        tx,
        [...entries.values()].flatMap(({ id, reversal }) =>
          reversal === null ? [] : [{ originalId: id, reversalId: reversal.id }],
        ),
      ),
    };
  }

  /** Api-catalogue section 0: an inactive company is only looked at. */
  private async assertCompanyActive(tx: TTx, companyId: string): Promise<void> {
    const company = await tx.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { status: true },
    });
    if (company.status !== ECompanyStatus.Active) {
      throw journalEntryErrors.companyInactive();
    }
  }

  /** The parts of the group the line is in, itself among them; none for a line that is not there. */
  private partsOf(
    locked: ILockedLines,
    line: TCashFlowGroupLine | undefined,
  ): readonly TCashFlowGroupLine[] {
    return (line && locked.groups.get(line.id)) ?? [];
  }

  private entryOf(locked: ILockedLines, line: TCashFlowGroupLine): ILockedEntry {
    const entry = locked.entries.get(line.journalEntryId);
    if (entry === undefined) {
      throw new Error(`The entry ${line.journalEntryId} of a cash line was not read`);
    }
    return entry;
  }

  private refusalOf(locked: ILockedLines, line: TCashFlowGroupLine): TCashFlowEditRefusal | null {
    const { facts, isReversal } = this.entryOf(locked, line);
    return findCashFlowEditRefusal({
      ...facts,
      isOfOriginal: isReversal && !locked.ownLines.has(line.id),
    });
  }

  /** The line a write on one line changes, or the refusal it gets (data-design 5.7). */
  private requireEditable(
    locked: ILockedLines,
    line: TCashFlowGroupLine | undefined,
  ): TCashFlowGroupLine {
    if (line === undefined) {
      throw cashFlowLineErrors.notFound();
    }
    switch (this.refusalOf(locked, line)) {
      case null:
        return line;
      case ECashFlowSkipReason.EntryNotPosted:
        throw cashFlowLineErrors.entryNotPosted();
      case ECashFlowSkipReason.EntryIsReversal:
        throw cashFlowLineErrors.entryIsReversal();
      case ECashFlowSkipReason.PeriodLocked:
        throw journalEntryErrors.periodLocked(
          lockedPeriodOf(this.entryOf(locked, line)).startDate.slice(0, 7),
        );
    }
  }

  private groupOf(entry: ILockedEntry, line: TCashFlowGroupLine): IChangedGroup {
    return {
      companyId: line.companyId,
      entry,
      journalLineId: line.journalLineId,
      lineNo: line.journalLine.lineNo,
      groupNo: line.groupNo,
    };
  }

  private readGroup(
    tx: TTx,
    journalLineId: string,
    groupNo: number,
  ): Promise<TCashFlowGroupLine[]> {
    return tx.cashFlowLine.findMany({
      where: { journalLineId, groupNo },
      orderBy: { partNo: 'asc' },
      select: CASH_FLOW_GROUP_LINE_SELECT,
    });
  }

  /**
   * One line set to the choice, as the accountant's (QT-79 d), on the version read. `false`: the line
   * moved meanwhile, which the lock of its entry should have ruled out.
   */
  private async setChoice(
    tx: TTx,
    line: TCashFlowGroupLine,
    choice: ICashFlowIndicatorChoice,
    edit: IEdit,
  ): Promise<boolean> {
    const { count } = await tx.cashFlowLine.updateMany({
      where: { id: line.id, version: line.version },
      data: {
        classification: choice.classification,
        indicatorId: choice.indicatorId,
        source: ECashFlowIndicatorSource.Accountant,
        editedById: edit.actorId,
        editedAt: edit.at,
        editReason: edit.reason,
        version: { increment: 1 },
      },
    });
    return count === 1;
  }

  /**
   * The group made of `parts`, by number: the part of the same number is changed where it is, the
   * parts past the last are deleted, a new part copies what the group shares from its first part.
   * Answers the ids of the parts, by number.
   */
  private async replaceGroup(
    tx: TTx,
    group: readonly TCashFlowGroupLine[],
    parts: readonly ICashFlowSplitPartInput[],
    edit: IEdit,
  ): Promise<string[]> {
    const [first] = group;
    if (first === undefined) {
      throw new Error('A cash line is in a group of at least itself');
    }
    const extra = group.filter(({ partNo }) => partNo > parts.length).map(({ id }) => id);
    if (extra.length > 0) {
      await tx.cashFlowLine.deleteMany({ where: { id: { in: extra } } });
    }
    const ids: string[] = [];
    for (const [index, part] of parts.entries()) {
      const partNo = index + 1;
      const chosen = {
        amount: part.amount,
        classification: part.classification,
        indicatorId: part.indicatorId,
        source: ECashFlowIndicatorSource.Accountant,
        editedById: edit.actorId,
        editedAt: edit.at,
        editReason: edit.reason,
      };
      const existing = group.find((line) => line.partNo === partNo);
      if (existing === undefined) {
        const created = await tx.cashFlowLine.create({
          data: { ...copyOfGroup(first), partNo, ...chosen },
          select: { id: true },
        });
        ids.push(created.id);
        continue;
      }
      const { count } = await tx.cashFlowLine.updateMany({
        where: { id: existing.id, version: existing.version },
        data: { ...chosen, version: { increment: 1 } },
      });
      if (count !== 1) {
        throw cashFlowLineErrors.stale();
      }
      ids.push(existing.id);
    }
    return ids;
  }

  /**
   * M-18, data-design 5.7: the reversal, locked with its original, follows the group just changed. One
   * amended to move other money has none that does, and is left as it is. One log line.
   */
  private async followOnReversal(
    tx: TTx,
    { mirrors }: ILockedLines,
    changed: IChangedGroup,
  ): Promise<IAuditEntry[]> {
    const { id: originalId, reversal } = changed.entry;
    const before = mirrors.get(cashFlowGroupKey(changed.journalLineId, changed.groupNo));
    if (reversal === null || before === undefined) {
      return [];
    }
    const { original, ids } = await this.mirrors.follow(tx, before, changed);
    const where = {
      journalEntryId: reversal.id,
      entryNumber: reversal.entryNumber,
      lineNo: before.lineNo,
      groupNo: before.groupNo,
    };
    return [
      {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.CashFlowLine,
        module: EAuditModule.Fin13,
        objectId: ids[0] ?? null,
        companyId: changed.companyId,
        before: { ...where, parts: logParts(before.parts) },
        after: { ...where, parts: logParts(original.parts), followsEntryId: originalId },
      },
    ];
  }

  /** Data-design 5.7, 8: the entry, the cash account, the contra side, the choice before and after. */
  private composeLineAudit(
    entry: ILockedEntry,
    line: TCashFlowGroupLine,
    choice: TResolved<ICashFlowIndicatorChoice>,
    edit: IEdit,
  ): IAuditEntry {
    const where = {
      journalEntryId: entry.id,
      entryNumber: entry.entryNumber,
      lineNo: line.journalLine.lineNo,
      groupNo: line.groupNo,
      partNo: line.partNo,
      cashAccountCode: line.journalLine.account.code,
      contraAccountText: line.contraAccountText,
    };
    return {
      action: EAuditAction.Update,
      objectType: EAuditObjectType.CashFlowLine,
      module: EAuditModule.Fin13,
      objectId: line.id,
      companyId: line.companyId,
      before: {
        ...where,
        classification: line.classification,
        indicatorCode: line.indicator?.code ?? null,
        source: line.source,
      },
      after: {
        ...where,
        classification: choice.classification,
        indicatorCode: choice.indicatorCode,
        source: ECashFlowIndicatorSource.Accountant,
        reason: edit.reason,
      },
    };
  }

  /** One log line for a split, with every part before and after (data-design 5.7). */
  private async composeGroupAudit(
    tx: TTx,
    changed: IChangedGroup,
    before: readonly TCashFlowGroupLine[],
    pressedId: string,
    reason: string | null,
  ): Promise<IAuditEntry> {
    const after = await this.readGroup(tx, changed.journalLineId, changed.groupNo);
    const [first] = before;
    const where = {
      journalEntryId: changed.entry.id,
      entryNumber: changed.entry.entryNumber,
      lineNo: changed.lineNo,
      groupNo: changed.groupNo,
      cashAccountCode: first?.journalLine.account.code ?? null,
      contraAccountText: first?.contraAccountText ?? null,
    };
    return {
      action: EAuditAction.Update,
      objectType: EAuditObjectType.CashFlowLine,
      module: EAuditModule.Fin13,
      objectId: pressedId,
      companyId: changed.companyId,
      before: { ...where, parts: logParts(before) },
      after: { ...where, parts: logParts(after), reason },
    };
  }
}
