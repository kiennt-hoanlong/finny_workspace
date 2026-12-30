import {
  EPartnerDuplicateSignal,
  EPartnerImportAccountFault,
  EPartnerImportColumn,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
  EPartnerKind,
  IPartnerDuplicateSuggestion,
  IPartnerImport,
  IPartnerImportAccountNote,
  IPartnerImportPendingRow,
  IPartnerImportRow,
  maskPartnerNumber,
  normalizePartnerCode,
  parsePartnerImportKind,
  TPartnerImportCells,
  TPartnerImportRef,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { findTakenPartnerCodes } from './partner-codes';
import { IStoredSuggestion } from './partner-duplicates';
import { LIVE_PARTNER } from './partner-scope';

/** The views below before they are written as JSON, where the dates become strings. */
export interface IPartnerImportView extends Omit<IPartnerImport, 'createdAt'> {
  createdAt: Date;
}

export interface IPartnerImportRefView extends Omit<TPartnerImportRef, 'createdAt'> {
  createdAt: Date;
}

export interface IPartnerImportPendingRowView extends Omit<IPartnerImportPendingRow, 'import'> {
  import: IPartnerImportRefView;
}

export type TPartnerImportCounts = Pick<
  IPartnerImport,
  'importedCount' | 'errorCount' | 'skippedCount' | 'pendingCount'
>;

const NO_COUNTS: TPartnerImportCounts = {
  importedCount: 0,
  errorCount: 0,
  skippedCount: 0,
  pendingCount: 0,
};

const COUNT_OF_RESULT = {
  [EPartnerImportRowResult.Imported]: 'importedCount',
  [EPartnerImportRowResult.Error]: 'errorCount',
  [EPartnerImportRowResult.Skipped]: 'skippedCount',
  [EPartnerImportRowResult.Pending]: 'pendingCount',
} as const satisfies Record<EPartnerImportRowResult, keyof TPartnerImportCounts>;

const CODED_REF_SELECT = { id: true, code: true, name: true } as const;

const IMPORT_REF_SELECT = {
  id: true,
  source: true,
  fileName: true,
  externalSystem: true,
  createdAt: true,
} as const satisfies Prisma.PartnerImportSelect;

export const PARTNER_IMPORT_SELECT = {
  ...IMPORT_REF_SELECT,
  createdBy: { select: { id: true, name: true } },
  status: true,
  totalRows: true,
  lastRowNumber: true,
  failedAtRowNumber: true,
} as const satisfies Prisma.PartnerImportSelect;

type TPartnerImportRecord = Prisma.PartnerImportGetPayload<{
  select: typeof PARTNER_IMPORT_SELECT;
}>;

export const PARTNER_IMPORT_ROW_SELECT = {
  id: true,
  importId: true,
  rowNumber: true,
  result: true,
  reasonCode: true,
  reasonColumn: true,
  reasonValue: true,
  cells: true,
  partner: { select: CODED_REF_SELECT },
  isCodeAssigned: true,
  accountFault: true,
  accountColumn: true,
  suggestions: true,
} as const satisfies Prisma.PartnerImportRowSelect;

export const PARTNER_IMPORT_PENDING_ROW_SELECT = {
  ...PARTNER_IMPORT_ROW_SELECT,
  import: { select: IMPORT_REF_SELECT },
} as const satisfies Prisma.PartnerImportRowSelect;

type TPartnerImportRowRecord = Prisma.PartnerImportRowGetPayload<{
  select: typeof PARTNER_IMPORT_ROW_SELECT;
}>;

/** The value of `options` that `value` is, if any: how text read from a JSON column is typed. */
const oneOf = <T extends string>(options: Record<string, T>, value: unknown): T | null =>
  Object.values(options).find((option) => option === value) ?? null;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The cells as `POST /partner-imports` saved them: text under the names of the columns. */
export const toImportCells = (value: Prisma.JsonValue): TPartnerImportCells => {
  const cells: TPartnerImportCells = {};
  if (isRecord(value)) {
    for (const column of Object.values(EPartnerImportColumn)) {
      const text = value[column];
      if (typeof text === 'string') {
        cells[column] = text;
      }
    }
  }
  return cells;
};

/** The code a row came with, in its stored form; empty when the file gives none. */
export const getImportCode = (cells: TPartnerImportCells): string =>
  normalizePartnerCode(cells[EPartnerImportColumn.Code] ?? '');

export const toStoredSuggestions = (value: Prisma.JsonValue): IStoredSuggestion[] => {
  const suggestions: IStoredSuggestion[] = [];
  for (const item of Array.isArray(value) ? value : []) {
    if (isRecord(item) && typeof item.partnerId === 'string') {
      const signals = Array.isArray(item.signals) ? item.signals : [];
      suggestions.push({
        partnerId: item.partnerId,
        signals: signals.flatMap((signal) => oneOf(EPartnerDuplicateSignal, signal) ?? []),
        matchedMergedId: typeof item.matchedMergedId === 'string' ? item.matchedMergedId : null,
      });
    }
  }
  return suggestions;
};

/** QT-34 a: the numbers masked once they are a person's, and the signal each is compared by. */
const PERSONAL_NUMBERS = [
  { column: EPartnerImportColumn.TaxCode, signal: EPartnerDuplicateSignal.TaxCode },
  { column: EPartnerImportColumn.IdentityNo, signal: EPartnerDuplicateSignal.IdentityNo },
  { column: EPartnerImportColumn.BankAccountNo, signal: EPartnerDuplicateSignal.BankAccount },
] as const;

/**
 * The cells with a person's numbers masked. Those of an organization show as typed, but the ones it
 * shares with an individual (`individualSignals`): "Khớp theo" says whose they are. A row that says
 * neither kind may be a person's, so its numbers are masked too.
 */
const maskCells = (
  cells: TPartnerImportCells,
  individualSignals: ReadonlySet<EPartnerDuplicateSignal>,
): TPartnerImportCells => {
  const kind = parsePartnerImportKind(cells[EPartnerImportColumn.Kind]);
  const masked = { ...cells };
  for (const { column, signal } of PERSONAL_NUMBERS) {
    const text = masked[column];
    const isPersonal = kind !== EPartnerKind.Organization || individualSignals.has(signal);
    if (text !== undefined && isPersonal) {
      masked[column] = maskPartnerNumber(text);
    }
  }
  return masked;
};

const DUPLICATE_CANDIDATE_SELECT = {
  ...CODED_REF_SELECT,
  taxCode: true,
  address: true,
  status: true,
  kind: true,
  internalCompanyId: true,
  mergedIntoId: true,
} as const satisfies Prisma.PartnerSelect;

type TDuplicateCandidate = Prisma.PartnerGetPayload<{ select: typeof DUPLICATE_CANDIDATE_SELECT }>;

/** The suggestions of rows, with the partners they name as they are now. */
export class SuggestionReader {
  private constructor(private readonly partners: ReadonlyMap<string, TDuplicateCandidate>) {}

  /**
   * Reads the partners the suggestions name, the merged ones they were matched by included, and
   * those they were merged into since the rows were checked: a merge moves a partner's rows to the
   * partner kept, so that one is shown, with the merged one it stands for (QT-21 f).
   */
  static load(
    db: Prisma.TransactionClient,
    rows: readonly { suggestions: Prisma.JsonValue }[],
  ): Promise<SuggestionReader> {
    return SuggestionReader.loadFor(
      db,
      rows.map(({ suggestions }) => toStoredSuggestions(suggestions)),
    );
  }

  /** As `load`, for suggestions just found rather than kept by rows. */
  static async loadFor(
    db: Prisma.TransactionClient,
    lists: readonly (readonly IStoredSuggestion[])[],
  ): Promise<SuggestionReader> {
    const ids = new Set(
      lists
        .flat()
        .flatMap(({ partnerId, matchedMergedId }) =>
          matchedMergedId === null ? [partnerId] : [partnerId, matchedMergedId],
        ),
    );
    // A partner deleted since the row was checked is no longer offered.
    const found = await db.partner.findMany({
      where: { id: { in: [...ids] }, ...LIVE_PARTNER },
      select: DUPLICATE_CANDIDATE_SELECT,
    });
    const keptIds = found.flatMap(({ mergedIntoId }) =>
      mergedIntoId === null ? [] : [mergedIntoId],
    );
    const kept = await db.partner.findMany({
      where: { id: { in: keptIds } },
      select: DUPLICATE_CANDIDATE_SELECT,
    });
    return new SuggestionReader(
      new Map([...found, ...kept].map((partner) => [partner.id, partner])),
    );
  }

  /** The suggestions a row keeps, as they are shown. */
  read(value: Prisma.JsonValue): IPartnerDuplicateSuggestion[] {
    return this.show(toStoredSuggestions(value));
  }

  /** The suggestions as they are shown, a partner once, strongest first as they were found. */
  show(stored: readonly IStoredSuggestion[]): IPartnerDuplicateSuggestion[] {
    const shown = new Map<string, IPartnerDuplicateSuggestion>();
    for (const { partnerId, signals, matchedMergedId } of stored) {
      const suggested = this.partners.get(partnerId);
      const partner = suggested?.mergedIntoId
        ? this.partners.get(suggested.mergedIntoId)
        : suggested;
      if (!suggested || !partner) {
        continue;
      }
      const mergedId = matchedMergedId ?? (partner === suggested ? null : suggested.id);
      const merged = mergedId === null ? undefined : this.partners.get(mergedId);
      const earlier = shown.get(partner.id);
      shown.set(partner.id, {
        partner: {
          id: partner.id,
          code: partner.code,
          name: partner.name,
          taxCode:
            partner.taxCode !== null && partner.kind === EPartnerKind.Individual
              ? maskPartnerNumber(partner.taxCode)
              : partner.taxCode,
          address: partner.address,
          status: partner.status,
          isInternal: partner.internalCompanyId !== null,
        },
        signals: earlier ? [...new Set([...earlier.signals, ...signals])] : signals,
        matchedMerged:
          earlier?.matchedMerged ??
          (merged ? { id: merged.id, code: merged.code, name: merged.name } : null),
      });
    }
    return [...shown.values()];
  }

  /** The signals by which the suggestions a row keeps match an individual (QT-34 a). */
  individualSignals(value: Prisma.JsonValue): Set<EPartnerDuplicateSignal> {
    const isIndividual = (id: string | null): boolean =>
      id !== null && this.partners.get(id)?.kind === EPartnerKind.Individual;
    return new Set(
      toStoredSuggestions(value)
        .filter(
          ({ partnerId, matchedMergedId }) =>
            isIndividual(partnerId) || isIndividual(matchedMergedId),
        )
        .flatMap(({ signals }) => signals),
    );
  }

  /** The ids of the partners a row's suggestions show now: what "Dùng đối tác này" may pick. */
  shownIds(value: Prisma.JsonValue): string[] {
    return this.read(value).map(({ partner }) => partner.id);
  }
}

const toAccountNote = ({
  accountFault,
  accountColumn,
}: Pick<
  TPartnerImportRowRecord,
  'accountFault' | 'accountColumn'
>): IPartnerImportAccountNote | null => {
  const fault = oneOf(EPartnerImportAccountFault, accountFault);
  const column = oneOf(EPartnerImportColumn, accountColumn);
  return fault && column ? { fault, column } : null;
};

/**
 * A row of an import. With `masksCells`, a person's numbers come masked (QT-34 a, b): the "Dòng chờ
 * chọn" tab shows them so to everyone, the other routes to all but who uploaded the file.
 * `suggestions` is read for the row whatever its result: once it is decided it keeps what it matched.
 */
export const toPartnerImportRowView = (
  row: TPartnerImportRowRecord,
  suggestions: SuggestionReader,
  masksCells: boolean,
): IPartnerImportRow => {
  const reasonCode = oneOf(EPartnerImportRowReason, row.reasonCode);
  const cells = toImportCells(row.cells);
  return {
    id: row.id,
    importId: row.importId,
    rowNumber: row.rowNumber,
    result: row.result,
    reason:
      reasonCode === null
        ? null
        : {
            code: reasonCode,
            column: oneOf(EPartnerImportColumn, row.reasonColumn),
            value: row.reasonValue,
          },
    cells: masksCells ? maskCells(cells, suggestions.individualSignals(row.suggestions)) : cells,
    partner: row.partner,
    isCodeAssigned: row.isCodeAssigned,
    accountNote: toAccountNote(row),
    suggestions:
      row.result === EPartnerImportRowResult.Pending ? suggestions.read(row.suggestions) : [],
  };
};

/**
 * The rows of the "Dòng chờ chọn" tab, with the partners they may duplicate and the codes taken
 * as the directory is now. A person's numbers come masked (QT-34 a).
 */
export const loadPartnerImportPendingRowViews = async (
  db: Prisma.TransactionClient,
  rows: (TPartnerImportRowRecord & { import: IPartnerImportRefView })[],
): Promise<IPartnerImportPendingRowView[]> => {
  const suggestions = await SuggestionReader.load(db, rows);
  const codes = new Map(rows.map(({ id, cells }) => [id, getImportCode(toImportCells(cells))]));
  const takenCodes = await findTakenPartnerCodes(db, [...codes.values()]);
  return rows.map((row) => {
    const code = codes.get(row.id) ?? '';
    return {
      ...toPartnerImportRowView(row, suggestions, true),
      import: row.import,
      takenCode: takenCodes.has(code) ? code : null,
    };
  });
};

/** The counts of the imports' rows by result, read in one query. */
export const countImportRows = async (
  db: Prisma.TransactionClient,
  importIds: string[],
): Promise<Map<string, TPartnerImportCounts>> => {
  const groups = await db.partnerImportRow.groupBy({
    by: ['importId', 'result'],
    where: { importId: { in: importIds }, result: { not: null } },
    _count: { _all: true },
  });
  const counts = new Map<string, TPartnerImportCounts>();
  for (const { importId, result, _count } of groups) {
    if (result !== null) {
      const current = counts.get(importId) ?? { ...NO_COUNTS };
      counts.set(importId, { ...current, [COUNT_OF_RESULT[result]]: _count._all });
    }
  }
  return counts;
};

export const toPartnerImportView = (
  record: TPartnerImportRecord,
  counts: TPartnerImportCounts = NO_COUNTS,
): IPartnerImportView => ({ ...record, ...counts, hasSourceFile: false });
