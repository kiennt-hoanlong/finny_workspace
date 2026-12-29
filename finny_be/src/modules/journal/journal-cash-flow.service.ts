import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  EReportTemplate,
  EXCHANGE_EFFECT_LINE_CODE,
  ICashFlowLinePreview,
  JOURNAL_LINES_MAX,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  classifyCashFlowPart,
  ICashFlowMappingTable,
} from '../cash-flow-mappings/cash-flow-mapping.rules';
import { ReportLineLookupService } from '../report-lines/report-line-lookup.service';
import { hasExchangeDifference, placeExchangeDifferences } from './cash-flow-exchange.rules';
import { cashFlowGroupKey } from './cash-flow-line-group';
import { oppositeDirection, TCashFlowSource } from './cash-flow-line.rules';
import { CASH_FLOW_SOURCE_LINE_SELECT, toCashFlowSourceLine } from './cash-flow-source-line';
import {
  applyCashFlowChoices,
  groupCashFlowParts,
  ICashFlowChoice,
  ICashFlowGroup,
  ICashFlowSourceLine,
  IClassifiedCashFlowPart,
  isSameContraSide,
  splitCashFlowParts,
} from './journal-cash-flow.rules';
import { LedgerCatalogService } from './ledger-catalog.service';

type TTx = Prisma.TransactionClient;

/** Who chose an indicator, kept on the cash line (QT-79 d), and why when they said so. */
interface IEditor {
  editedById: string;
  editedAt: Date;
  editReason: string | null;
}

/** The columns of a cash line a rebuild writes. */
interface ICashFlowRowData {
  direction: ECashFlowDirection;
  amount: number;
  contraAccountIds: string[];
  contraAccountText: string;
  contraPartnerId: string | null;
  classification: ECashFlowClassification;
  indicatorId: string | null;
  source: ECashFlowIndicatorSource;
  autoClassification: ECashFlowClassification;
  autoIndicatorId: string | null;
  sources: Prisma.InputJsonValue;
  editedById: string | null;
  editedAt: Date | null;
  editReason: string | null;
}

interface ICashFlowRow {
  journalLineId: string;
  groupNo: number;
  data: ICashFlowRowData;
}

/** A cash line as it is saved, by the place it has. */
interface ISavedPart {
  id: string;
  journalLineId: string;
  groupNo: number;
  partNo: number;
}

/** One of a split left as it is, with the number its group has now. */
interface IKeptPart extends ISavedPart {
  newGroupNo: number;
}

/** How the mapping of FIN-02 is read for an entry. */
export interface ICashFlowMapping {
  /** Of the entry: one in a foreign currency may hold exchange differences. */
  currencyCode: string;
  /** The rows made for this template win. */
  templateId: string | null;
  /**
   * A reversal undoes what its original reported (QT-78 f): its money is looked up the way it went
   * there, and reported the way it goes now.
   */
  isReversal: boolean;
}

/** How a rebuild reads the mapping and treats the indicators chosen by hand. */
export interface ICashFlowRebuild extends ICashFlowMapping {
  /** A draft saved: the choices the form sends, made now by the caller. */
  choices: readonly ICashFlowChoice[];
  /**
   * Posting (data-design 5.2 step 9): the choices saved with the draft are kept, with who made
   * them, where the lines still give their group.
   */
  keepSavedChoices: boolean;
  actorId: string;
  at: Date;
  /**
   * An amendment (data-design 5.4 step 10), by `cashFlowGroupKey`: groups whose indicator chosen by
   * hand is not kept, since their cash or contra accounts changed, or a split of theirs is undone.
   */
  resetGroups?: ReadonlySet<string>;
  /**
   * An amendment: groups split by hand that are left as they are, every part of them, since their
   * accounts and their amount did not change (QT-78 g).
   */
  untouchedGroups?: ReadonlySet<string>;
}

/**
 * The cash lines of an entry (QT-78, data-design 3.6): each line of 111, 112, 113 cut by its contra
 * lines, each part put under a line of B03 by the mapping of FIN-02, the parts of one indicator and
 * one partner grouped. Built again whenever the lines are saved or posted.
 */
@Injectable()
export class JournalCashFlowService {
  constructor(
    private readonly catalog: LedgerCatalogService,
    private readonly reportLines: ReportLineLookupService,
  ) {}

  async compose(
    tx: TTx,
    companyId: string,
    lines: readonly ICashFlowSourceLine[],
    { currencyCode, templateId, isReversal }: ICashFlowMapping,
    choices: readonly ICashFlowChoice[],
  ): Promise<ICashFlowGroup[]> {
    const parts = splitCashFlowParts(lines);
    const table = await this.catalog.readCashFlowMappings(tx, companyId, [
      ...new Set(parts.map(({ contraAccountId }) => contraAccountId)),
    ]);
    const classified = parts.map((part): IClassifiedCashFlowPart => {
      const direction = isReversal ? oppositeDirection(part.direction) : part.direction;
      const found = classifyCashFlowPart({ ...part, direction }, table, templateId);
      return { ...part, ...found, isByCurrencyRule: false };
    });
    const placed = hasExchangeDifference(currencyCode, lines)
      ? await this.placeDifferences(tx, classified, lines, table)
      : classified;
    return applyCashFlowChoices(groupCashFlowParts(placed), choices);
  }

  /** What the form shows before the entry is saved (route 1.4). */
  async preview(
    tx: TTx,
    companyId: string,
    lines: readonly ICashFlowSourceLine[],
    mapping: ICashFlowMapping,
    choices: readonly ICashFlowChoice[],
  ): Promise<ICashFlowLinePreview[]> {
    const groups = await this.compose(tx, companyId, lines, mapping, choices);
    const indicators = await this.catalog.readCashFlowIndicators(
      tx,
      groups.flatMap(({ indicatorId }) => (indicatorId === null ? [] : [indicatorId])),
    );
    return groups.map((group) => {
      const indicator = group.indicatorId === null ? undefined : indicators.get(group.indicatorId);
      return {
        lineNo: group.cashLineNo,
        groupNo: group.groupNo,
        partNo: 1,
        direction: group.direction,
        amount: group.amount,
        contraAccountText: group.contraAccountText,
        classification: group.classification,
        indicator:
          indicator === undefined
            ? null
            : { id: indicator.id, code: indicator.code, name: indicator.name },
        source: group.source,
      };
    });
  }

  /**
   * Builds the cash lines of a saved entry again from its saved lines, in the transaction that
   * saved them. A cash line keeps its id where its line, group and part are still there
   * (data-design 3.6); the others are deleted.
   */
  async rebuild(
    tx: TTx,
    companyId: string,
    entryId: string,
    options: ICashFlowRebuild,
  ): Promise<void> {
    const [lines, saved] = await Promise.all([
      tx.journalEntryLine.findMany({
        where: { journalEntryId: entryId },
        orderBy: { lineNo: 'asc' },
        select: CASH_FLOW_SOURCE_LINE_SELECT,
      }),
      tx.cashFlowLine.findMany({
        where: { journalEntryId: entryId },
        select: {
          id: true,
          journalLineId: true,
          groupNo: true,
          partNo: true,
          contraAccountIds: true,
          contraPartnerId: true,
          source: true,
          indicatorId: true,
          editedById: true,
          editedAt: true,
          editReason: true,
        },
      }),
    ]);
    const lineIdByNo = new Map(lines.map(({ id, lineNo }) => [lineNo, id]));
    const keyOf = (lineNo: number, groupNo: number): string => `${lineNo}:${groupNo}`;
    const editors = new Map<string, IEditor>();
    const kept: ICashFlowChoice[] = [];
    const isIn = (keys: ReadonlySet<string> | undefined, row: ISavedPart): boolean =>
      keys?.has(cashFlowGroupKey(row.journalLineId, row.groupNo)) === true;
    const mapped = await this.compose(tx, companyId, lines.map(toCashFlowSourceLine), options, []);
    /** The group a saved cash line is of now: a line put elsewhere numbers the groups again. */
    const groupOf = (row: (typeof saved)[number]): ICashFlowGroup | undefined =>
      mapped.find(
        (group) =>
          lineIdByNo.get(group.cashLineNo) === row.journalLineId && isSameContraSide(group, row),
      );
    if (options.keepSavedChoices) {
      saved.forEach((row) => {
        if (isIn(options.resetGroups, row) || isIn(options.untouchedGroups, row)) return;
        const group = groupOf(row);
        const isChosen = row.source === ECashFlowIndicatorSource.Accountant && row.partNo === 1;
        if (group === undefined || !isChosen) return;
        // "Không tính" chosen on route 6.2 is kept as well: `indicatorId` is then `null`.
        const { cashLineNo: lineNo, groupNo } = group;
        kept.push({ lineNo, groupNo, indicatorId: row.indicatorId });
        if (row.editedById !== null && row.editedAt !== null) {
          editors.set(keyOf(lineNo, groupNo), {
            editedById: row.editedById,
            editedAt: row.editedAt,
            editReason: row.editReason,
          });
        }
      });
    }
    const groups = applyCashFlowChoices(mapped, [...kept, ...options.choices]);
    const fallback: IEditor = {
      editedById: options.actorId,
      editedAt: options.at,
      editReason: null,
    };
    const rows = groups.flatMap((group): ICashFlowRow[] => {
      const journalLineId = lineIdByNo.get(group.cashLineNo);
      if (journalLineId === undefined) return [];
      const isChosen = group.source === ECashFlowIndicatorSource.Accountant;
      const editor = isChosen
        ? (editors.get(keyOf(group.cashLineNo, group.groupNo)) ?? fallback)
        : null;
      const data: ICashFlowRowData = {
        direction: group.direction,
        amount: group.amount,
        contraAccountIds: group.contraAccountIds,
        contraAccountText: group.contraAccountText,
        contraPartnerId: group.contraPartnerId,
        classification: group.classification,
        indicatorId: group.indicatorId,
        source: group.source,
        autoClassification: group.auto.classification,
        autoIndicatorId: group.auto.indicatorId,
        sources: group.parts.map((part): TCashFlowSource => ({
          contraLineNo: part.contraLineNo,
          contraAccountId: part.contraAccountId,
          amount: part.amount,
          mappingRowId: part.mappingRowId,
          mappingLabel: part.mappingLabel,
          isByCurrencyRule: part.isByCurrencyRule,
        })),
        editedById: editor?.editedById ?? null,
        editedAt: editor?.editedAt ?? null,
        editReason: editor?.editReason ?? null,
      };
      return [{ journalLineId, groupNo: group.groupNo, data }];
    });
    const splits = saved
      .filter((row) => isIn(options.untouchedGroups, row))
      .map((row) => ({ ...row, newGroupNo: groupOf(row)?.groupNo ?? row.groupNo }));
    await this.write(tx, { companyId, journalEntryId: entryId }, { saved, splits, rows });
  }

  /**
   * Data-design 5.2 step 9 for a reversal (QT-78 f): the cash lines of the original as they are now,
   * the direction turned around, with their indicators and every part an accountant split them
   * into. The mapping is not read: the reversal undoes what the original reported. A line of the
   * reversal has the `lineNo` of the line of the original it turns around (5.3).
   */
  async copyReversed(
    tx: TTx,
    companyId: string,
    entries: { originalId: string; reversalId: string },
  ): Promise<void> {
    const [original, reversalLines] = await Promise.all([
      tx.cashFlowLine.findMany({
        where: { journalEntryId: entries.originalId },
        orderBy: [{ journalLine: { lineNo: 'asc' } }, { groupNo: 'asc' }, { partNo: 'asc' }],
        select: {
          journalLine: { select: { lineNo: true } },
          groupNo: true,
          partNo: true,
          direction: true,
          amount: true,
          contraAccountIds: true,
          contraAccountText: true,
          contraPartnerId: true,
          classification: true,
          indicatorId: true,
          source: true,
          autoClassification: true,
          autoIndicatorId: true,
          sources: true,
          editedById: true,
          editedAt: true,
          editReason: true,
        },
      }),
      tx.journalEntryLine.findMany({
        where: { journalEntryId: entries.reversalId },
        select: { id: true, lineNo: true },
      }),
    ]);
    const lineIdByNo = new Map(reversalLines.map(({ id, lineNo }) => [lineNo, id]));
    await tx.cashFlowLine.deleteMany({ where: { journalEntryId: entries.reversalId } });
    const copies = original.flatMap(
      ({ journalLine, sources, ...row }): Prisma.CashFlowLineCreateManyInput[] => {
        const journalLineId = lineIdByNo.get(journalLine.lineNo);
        if (journalLineId === undefined) return [];
        return [
          {
            ...row,
            sources: sources ?? [],
            direction: oppositeDirection(row.direction),
            companyId,
            journalEntryId: entries.reversalId,
            journalLineId,
          },
        ];
      },
    );
    if (copies.length > 0) {
      await tx.cashFlowLine.createMany({ data: copies });
    }
  }

  private async placeDifferences(
    tx: TTx,
    parts: readonly IClassifiedCashFlowPart[],
    lines: readonly ICashFlowSourceLine[],
    { rows }: ICashFlowMappingTable,
  ): Promise<IClassifiedCashFlowPart[]> {
    const { B03 } = EReportTemplate;
    return placeExchangeDifferences(parts, {
      dongAloneLineNos: new Set(
        lines.filter(({ isDongAlone }) => isDongAlone).map(({ lineNo }) => lineNo),
      ),
      templateRowIds: new Set(
        rows.filter(({ sampleEntryId }) => sampleEntryId !== null).map(({ id }) => id),
      ),
      effectLineId: await this.reportLines.findLineId(tx, B03, EXCHANGE_EFFECT_LINE_CODE),
    });
  }

  /** The lines of the entry made `rows`, all but the splits left as they are. */
  private async write(
    tx: TTx,
    entry: { companyId: string; journalEntryId: string },
    {
      saved,
      splits,
      rows,
    }: {
      saved: readonly ISavedPart[];
      splits: readonly IKeptPart[];
      rows: readonly ICashFlowRow[];
    },
  ): Promise<void> {
    const splitIds = new Set(splits.map(({ id }) => id));
    const splitKeys = new Set(
      splits.map((part) => cashFlowGroupKey(part.journalLineId, part.newGroupNo)),
    );
    const replaced = saved.filter(({ id }) => !splitIds.has(id));
    const idByKey = new Map(
      replaced
        .filter(({ partNo }) => partNo === 1)
        .map((part) => [cashFlowGroupKey(part.journalLineId, part.groupNo), part.id]),
    );
    const written = rows.flatMap((row) => {
      const key = cashFlowGroupKey(row.journalLineId, row.groupNo);
      return splitKeys.has(key) ? [] : [{ ...row, id: idByKey.get(key) }];
    });
    const writtenIds = new Set(written.map(({ id }) => id));
    const goneIds = replaced.map(({ id }) => id).filter((id) => !writtenIds.has(id));
    if (goneIds.length > 0) {
      await tx.cashFlowLine.deleteMany({ where: { id: { in: goneIds } } });
    }
    await this.renumber(
      tx,
      splits.filter(({ groupNo, newGroupNo }) => groupNo !== newGroupNo),
    );
    const created: Prisma.CashFlowLineCreateManyInput[] = [];
    for (const { id, journalLineId, groupNo, data } of written) {
      if (id === undefined) {
        created.push({ ...data, ...entry, journalLineId, groupNo });
        continue;
      }
      await tx.cashFlowLine.update({
        where: { id },
        data: { ...data, version: { increment: 1 } },
      });
    }
    if (created.length > 0) {
      await tx.cashFlowLine.createMany({ data: created });
    }
  }

  /**
   * Splits whose group has another number on its line now. Two may trade theirs, and no two parts
   * share one, so they first go past every number a line of the entry can have.
   */
  private async renumber(tx: TTx, moved: readonly IKeptPart[]): Promise<void> {
    if (moved.length === 0) {
      return;
    }
    await tx.cashFlowLine.updateMany({
      where: { id: { in: moved.map(({ id }) => id) } },
      data: { groupNo: { increment: JOURNAL_LINES_MAX } },
    });
    for (const { id, newGroupNo } of moved) {
      await tx.cashFlowLine.update({ where: { id }, data: { groupNo: newGroupNo } });
    }
  }
}
