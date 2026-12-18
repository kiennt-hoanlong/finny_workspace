import {
  ECashFlowClassification,
  ECashFlowDirection,
  ECashFlowIndicatorSource,
  ICashFlowLinePreview,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  applyCashFlowChoices,
  classifyCashFlowPart,
  groupCashFlowParts,
  ICashFlowChoice,
  ICashFlowGroup,
  ICashFlowSourceLine,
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

/** How a rebuild treats the indicators chosen by hand. */
export interface ICashFlowRebuild {
  templateId: string | null;
  /** A draft saved: the choices the form sends, made now by the caller. */
  choices: readonly ICashFlowChoice[];
  /**
   * Posting (data-design 5.2 step 9): the choices saved with the draft are kept, with who made
   * them, where the lines still give their group.
   */
  keepSavedChoices: boolean;
  actorId: string;
  at: Date;
}

/**
 * The cash lines of an entry (QT-78, data-design 3.6): each line of 111, 112, 113 cut by its contra
 * lines, each part put under a line of B03 by the mapping of FIN-02, the parts of one indicator and
 * one partner grouped. Built again whenever the lines are saved or posted.
 */
@Injectable()
export class JournalCashFlowService {
  constructor(private readonly catalog: LedgerCatalogService) {}

  async compose(
    tx: TTx,
    companyId: string,
    lines: readonly ICashFlowSourceLine[],
    templateId: string | null,
    choices: readonly ICashFlowChoice[],
  ): Promise<ICashFlowGroup[]> {
    const parts = splitCashFlowParts(lines);
    const table = await this.catalog.readCashFlowMappings(tx, companyId, [
      ...new Set(parts.map(({ contraAccountId }) => contraAccountId)),
    ]);
    const classified = parts.map((part) => ({
      ...part,
      ...classifyCashFlowPart(part, table, templateId),
    }));
    return applyCashFlowChoices(groupCashFlowParts(classified), choices);
  }

  /** What the form shows before the entry is saved (route 1.4). */
  async preview(
    tx: TTx,
    companyId: string,
    lines: readonly ICashFlowSourceLine[],
    templateId: string | null,
    choices: readonly ICashFlowChoice[],
  ): Promise<ICashFlowLinePreview[]> {
    const groups = await this.compose(tx, companyId, lines, templateId, choices);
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
        select: {
          id: true,
          lineNo: true,
          pairNo: true,
          accountId: true,
          account: { select: { code: true } },
          debit: true,
          credit: true,
          partnerId: true,
        },
      }),
      tx.cashFlowLine.findMany({
        where: { journalEntryId: entryId },
        select: {
          id: true,
          journalLineId: true,
          groupNo: true,
          partNo: true,
          source: true,
          indicatorId: true,
          editedById: true,
          editedAt: true,
          editReason: true,
        },
      }),
    ]);
    const lineIdByNo = new Map(lines.map(({ id, lineNo }) => [lineNo, id]));
    const lineNoById = new Map(lines.map(({ id, lineNo }) => [id, lineNo]));
    const keyOf = (lineNo: number, groupNo: number): string => `${lineNo}:${groupNo}`;
    const editors = new Map<string, IEditor>();
    const kept: ICashFlowChoice[] = [];
    if (options.keepSavedChoices) {
      saved.forEach((row) => {
        const lineNo = lineNoById.get(row.journalLineId);
        const isChosen = row.source === ECashFlowIndicatorSource.Accountant && row.partNo === 1;
        if (lineNo === undefined || !isChosen) return;
        // "Không tính" chosen on route 6.2 is kept as well: `indicatorId` is then `null`.
        kept.push({ lineNo, groupNo: row.groupNo, indicatorId: row.indicatorId });
        if (row.editedById !== null && row.editedAt !== null) {
          editors.set(keyOf(lineNo, row.groupNo), {
            editedById: row.editedById,
            editedAt: row.editedAt,
            editReason: row.editReason,
          });
        }
      });
    }
    const groups = await this.compose(
      tx,
      companyId,
      lines.map((line) => ({
        lineNo: line.lineNo,
        pairNo: line.pairNo,
        accountId: line.accountId,
        accountCode: line.account.code,
        debit: line.debit.toNumber(),
        credit: line.credit.toNumber(),
        partnerId: line.partnerId,
      })),
      options.templateId,
      [...kept, ...options.choices],
    );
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
        sources: group.parts.map((part) => ({
          contraLineNo: part.contraLineNo,
          contraAccountId: part.contraAccountId,
          amount: part.amount,
          mappingRowId: part.mappingRowId,
          mappingLabel: part.mappingLabel,
        })),
        editedById: editor?.editedById ?? null,
        editedAt: editor?.editedAt ?? null,
        editReason: editor?.editReason ?? null,
      };
      return [{ journalLineId, groupNo: group.groupNo, data }];
    });
    await this.write(tx, companyId, entryId, saved, rows);
  }

  private async write(
    tx: TTx,
    companyId: string,
    entryId: string,
    saved: readonly { id: string; journalLineId: string; groupNo: number; partNo: number }[],
    rows: readonly ICashFlowRow[],
  ): Promise<void> {
    const savedByKey = new Map(
      saved
        .filter(({ partNo }) => partNo === 1)
        .map((row) => [`${row.journalLineId}:${row.groupNo}`, row.id]),
    );
    const keptIds = new Set<string>();
    const created: Prisma.CashFlowLineCreateManyInput[] = [];
    for (const { journalLineId, groupNo, data } of rows) {
      const id = savedByKey.get(`${journalLineId}:${groupNo}`);
      if (id === undefined) {
        created.push({ ...data, companyId, journalEntryId: entryId, journalLineId, groupNo });
        continue;
      }
      keptIds.add(id);
      await tx.cashFlowLine.update({
        where: { id },
        data: { ...data, version: { increment: 1 } },
      });
    }
    const goneIds = saved.map(({ id }) => id).filter((id) => !keptIds.has(id));
    if (goneIds.length > 0) {
      await tx.cashFlowLine.deleteMany({ where: { id: { in: goneIds } } });
    }
    if (created.length > 0) {
      await tx.cashFlowLine.createMany({ data: created });
    }
  }
}
