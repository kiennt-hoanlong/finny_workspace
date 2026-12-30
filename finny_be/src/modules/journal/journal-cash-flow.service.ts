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
import {
  findKeptGroups,
  IEntryLine,
  isSplitGroup,
  renumberGroups,
} from './cash-flow-kept-groups.rules';
import {
  cashFlowGroupKey,
  ICashFlowLineGroup,
  readCashFlowGroups,
  reportedBy,
  TCashFlowGroupLine,
  TCashFlowReported,
} from './cash-flow-line-group';
import {
  composeTurnedSources,
  isInternalPartner,
  oppositeDirection,
  TCashFlowSource,
} from './cash-flow-line.rules';
import { CASH_FLOW_SOURCE_LINE_SELECT, toCashFlowSourceLine } from './cash-flow-source-line';
import {
  applyCashFlowChoices,
  groupCashFlowParts,
  ICashFlowChoice,
  ICashFlowGroup,
  ICashFlowPart,
  ICashFlowSourceLine,
  IClassifiedCashFlowPart,
  splitCashFlowParts,
} from './journal-cash-flow.rules';
import { LedgerCatalogService } from './ledger-catalog.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** The columns of a cash line a rebuild writes. */
interface ICashFlowRowData extends TCashFlowReported {
  direction: ECashFlowDirection;
  amount: number | Prisma.Decimal;
  contraAccountIds: string[];
  contraAccountText: string;
  contraPartnerId: string | null;
  autoClassification: ECashFlowClassification;
  autoIndicatorId: string | null;
  sources: Prisma.InputJsonValue;
}

interface ICashFlowRow {
  /** The saved cash line it goes on as; without one it is new. */
  id?: string;
  journalLineId: string;
  groupNo: number;
  partNo: number;
  /** Money within the group of companies. */
  isInternal: boolean;
  data: ICashFlowRowData;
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

/** The cash lines of an entry before an amendment, with the lines they were made of. */
export interface ICashFlowBefore {
  groups: readonly ICashFlowLineGroup[];
  lines: readonly IEntryLine[];
}

/** How a rebuild reads the mapping and treats the indicators chosen by hand. */
export interface ICashFlowRebuild extends ICashFlowMapping {
  /** A draft saved: the choices the form sends, made now by the caller. */
  choices: readonly ICashFlowChoice[];
  /**
   * Posting (data-design 5.2 step 9) and an amendment (5.4 step 10): what an accountant made of the
   * cash lines is kept, with who made it, as `findKeptGroups` has it.
   */
  keepSavedChoices: boolean;
  /**
   * An amendment: the groups and the lines as they were before it, since the lines have changed and
   * the cash accounts of the groups with them. Left out, both are read as they are.
   */
  before?: ICashFlowBefore;
  actorId: string;
  at: Date;
}

const { Accountant, Auto } = ECashFlowIndicatorSource;

/** What a group that is not split reports: chosen before, chosen now by the actor, or by nobody. */
const composeReported = (
  { classification, indicatorId, source, kept }: ICashFlowGroup,
  { actorId, at }: Pick<ICashFlowRebuild, 'actorId' | 'at'>,
): TCashFlowReported => {
  const [before] = kept?.parts ?? [];
  if (source === Accountant && before?.source === Accountant) {
    return reportedBy(before);
  }
  const editor = source === Accountant ? { editedById: actorId, editedAt: at } : null;
  return {
    classification,
    indicatorId,
    source,
    editedById: editor?.editedById ?? null,
    editedAt: editor?.editedAt ?? null,
    editReason: null,
  };
};

/** What the group is cut from; in a reversal, with which group of its original it is of. */
const composeSources = (
  { parts, kept, source }: ICashFlowGroup,
  isReversal: boolean,
): TCashFlowSource[] => {
  const own = parts.map((part): TCashFlowSource => ({
    cashLineNo: part.cashLineNo,
    contraLineNo: part.contraLineNo,
    contraAccountId: part.contraAccountId,
    amount: part.amount,
    mappingRowId: part.mappingRowId,
    mappingLabel: part.mappingLabel,
    isByCurrencyRule: part.isByCurrencyRule,
    origin: isReversal ? (kept?.origin ?? '') : null,
  }));
  // Kept, and chosen by nobody: it is where the system put the money of the original.
  return kept !== null && source === Auto ? composeTurnedSources(own, kept) : own;
};

/** The cash lines of a group: one, or the parts an accountant split it into. */
const toRows = (
  group: ICashFlowGroup,
  journalLineId: string,
  options: ICashFlowRebuild,
): ICashFlowRow[] => {
  const place = { journalLineId, groupNo: group.groupNo, isInternal: group.isInternal };
  const shared = {
    direction: group.direction,
    contraAccountIds: group.contraAccountIds,
    contraAccountText: group.contraAccountText,
    contraPartnerId: group.contraPartnerId,
    autoClassification: group.auto.classification,
    autoIndicatorId: group.auto.indicatorId,
    sources: composeSources(group, options.isReversal),
  };
  if (group.kept !== null && isSplitGroup(group.kept)) {
    return group.kept.parts.map((part) => ({
      ...place,
      id: part.id,
      partNo: part.partNo,
      data: { ...shared, ...reportedBy(part), amount: part.amount },
    }));
  }
  const data = { ...shared, ...composeReported(group, options), amount: group.amount };
  return [{ ...place, id: group.kept?.parts[0]?.id, partNo: 1, data }];
};

const placeOf = (row: Pick<ICashFlowRow, 'journalLineId' | 'groupNo' | 'partNo'>): string =>
  `${cashFlowGroupKey(row.journalLineId, row.groupNo)}:${row.partNo}`;

/**
 * Data-design 3.6: a cash line does not change its id for nothing. A row goes on as the cash line it
 * was kept from, of two the one with the mark of that one, else as the cash line at its place that
 * no other goes on as.
 */
const identifyRows = (
  rows: readonly ICashFlowRow[],
  saved: readonly TCashFlowGroupLine[],
): ICashFlowRow[] => {
  const markById = new Map(
    saved.map(({ id, contraPartner }) => [id, isInternalPartner(contraPartner)]),
  );
  const idByPlace = new Map(saved.map((part) => [placeOf(part), part.id]));
  const claims: ((row: ICashFlowRow) => string | undefined)[] = [
    ({ id, isInternal }) => (id !== undefined && markById.get(id) === isInternal ? id : undefined),
    ({ id }) => id,
    (row) => idByPlace.get(placeOf(row)),
  ];
  const ids = new Map<ICashFlowRow, string>();
  const taken = new Set<string>();
  claims.forEach((claim) => {
    rows.forEach((row) => {
      const id = claim(row);
      if (id === undefined || ids.has(row) || taken.has(id)) return;
      ids.set(row, id);
      taken.add(id);
    });
  });
  return rows.map((row) => ({ ...row, id: ids.get(row) }));
};

/**
 * The cash lines of an entry (QT-78, data-design 3.6): each line of 111, 112, 113 cut by its contra
 * lines, each part put under a line of B03 by the mapping of FIN-02, the parts of one indicator and
 * one mark "Nội bộ" grouped. Built again whenever the lines are saved or posted.
 */
@Injectable()
export class JournalCashFlowService {
  constructor(
    private readonly catalog: LedgerCatalogService,
    private readonly reportLines: ReportLineLookupService,
  ) {}

  /** What the form shows before the entry is saved (route 1.4). */
  async preview(
    tx: TTx,
    companyId: string,
    lines: readonly ICashFlowSourceLine[],
    mapping: ICashFlowMapping,
    choices: readonly ICashFlowChoice[],
  ): Promise<ICashFlowLinePreview[]> {
    const parts = await this.classifyParts(tx, companyId, lines, mapping);
    const groups = applyCashFlowChoices(groupCashFlowParts(parts), choices);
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
   * saved them. The mapping is read once: changed by someone else meanwhile, it would cut the lines
   * otherwise the second time.
   */
  async rebuild(
    tx: TTx,
    companyId: string,
    entryId: string,
    options: ICashFlowRebuild,
  ): Promise<void> {
    const lines = await tx.journalEntryLine.findMany({
      where: { journalEntryId: entryId },
      orderBy: { lineNo: 'asc' },
      select: CASH_FLOW_SOURCE_LINE_SELECT,
    });
    const before: ICashFlowBefore = options.before ?? {
      groups: await readCashFlowGroups(tx, { journalEntryId: entryId }),
      lines,
    };
    const parts = await this.classifyParts(tx, companyId, lines.map(toCashFlowSourceLine), options);
    const kept = options.keepSavedChoices
      ? findKeptGroups(
          parts,
          renumberGroups(before.groups, before.lines, lines),
          options.isReversal,
        )
      : new Map<IClassifiedCashFlowPart, ICashFlowLineGroup>();
    const groups = applyCashFlowChoices(groupCashFlowParts(parts, kept), options.choices);
    const lineIdByNo = new Map(lines.map(({ id, lineNo }) => [lineNo, id]));
    const rows = groups.flatMap((group) => {
      const journalLineId = lineIdByNo.get(group.cashLineNo);
      return journalLineId === undefined ? [] : toRows(group, journalLineId, options);
    });
    // A line taken away took its cash lines with it.
    const lineIds = new Set(lines.map(({ id }) => id));
    const saved = before.groups
      .filter(({ journalLineId }) => lineIds.has(journalLineId))
      .flatMap((group) => group.parts);
    await this.write(tx, { companyId, journalEntryId: entryId }, saved, identifyRows(rows, saved));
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

  /** The parts of the cash lines, each under the line of B03 the mapping gives it, with its mark. */
  private async classifyParts(
    tx: TTx,
    companyId: string,
    lines: readonly ICashFlowSourceLine[],
    { currencyCode, templateId, isReversal }: ICashFlowMapping,
  ): Promise<IClassifiedCashFlowPart[]> {
    const parts = splitCashFlowParts(lines);
    const table = await this.catalog.readCashFlowMappings(tx, companyId, [
      ...new Set(parts.map(({ contraAccountId }) => contraAccountId)),
    ]);
    const internalIds = await this.findInternalPartners(tx, parts);
    const classified = parts.map((part): IClassifiedCashFlowPart => {
      const direction = isReversal ? oppositeDirection(part.direction) : part.direction;
      const found = classifyCashFlowPart({ ...part, direction }, table, templateId);
      const isInternal = part.contraPartnerId !== null && internalIds.has(part.contraPartnerId);
      return { ...part, ...found, isInternal, isByCurrencyRule: false };
    });
    return hasExchangeDifference(currencyCode, lines)
      ? this.placeDifferences(tx, classified, lines, table)
      : classified;
  }

  /** The partners of the parts that are companies of the group: `isInternalPartner`. */
  private async findInternalPartners(
    tx: TTx,
    parts: readonly ICashFlowPart[],
  ): Promise<ReadonlySet<string>> {
    const ids = uniqueIds(parts.map(({ contraPartnerId }) => contraPartnerId));
    if (ids.length === 0) {
      return new Set();
    }
    const partners = await tx.partner.findMany({
      where: { id: { in: ids }, internalCompanyId: { not: null } },
      select: { id: true },
    });
    return new Set(partners.map(({ id }) => id));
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

  /**
   * The cash lines of the entry made `rows`. Two groups may trade their numbers, and no two parts
   * share one, so those with another one now first go past every number a line of the entry can have.
   */
  private async write(
    tx: TTx,
    entry: { companyId: string; journalEntryId: string },
    saved: readonly TCashFlowGroupLine[],
    rows: readonly ICashFlowRow[],
  ): Promise<void> {
    const rowById = new Map(rows.map((row) => [row.id, row]));
    const goneIds = saved.map(({ id }) => id).filter((id) => !rowById.has(id));
    if (goneIds.length > 0) {
      await tx.cashFlowLine.deleteMany({ where: { id: { in: goneIds } } });
    }
    const movedIds = saved
      .filter(({ id, groupNo }) => rowById.has(id) && rowById.get(id)?.groupNo !== groupNo)
      .map(({ id }) => id);
    if (movedIds.length > 0) {
      await tx.cashFlowLine.updateMany({
        where: { id: { in: movedIds } },
        data: { groupNo: { increment: JOURNAL_LINES_MAX } },
      });
    }
    const created: Prisma.CashFlowLineCreateManyInput[] = [];
    for (const { id, journalLineId, groupNo, partNo, data } of rows) {
      if (id === undefined) {
        created.push({ ...data, ...entry, journalLineId, groupNo, partNo });
        continue;
      }
      await tx.cashFlowLine.update({
        where: { id },
        data: { ...data, groupNo, version: { increment: 1 } },
      });
    }
    if (created.length > 0) {
      await tx.cashFlowLine.createMany({ data: created });
    }
  }
}
