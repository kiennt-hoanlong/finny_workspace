import { EAuditAction, ECatalogStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import {
  ISeedSampleEntryLine,
  toSeedSampleEntryLines,
} from '../../sample-entries/sample-entry-seed.rules';
import { composeSampleEntryEntry } from '../../sample-entries/sample-entry.errors';
import {
  composeSampleEntryValues,
  SAMPLE_ENTRY_SELECT,
  TSampleEntryRow,
} from '../../sample-entries/sample-entry.view';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { mergePlans, planSeedRow, TSeedCellFormats } from '../seed-row-plan';
import { EMPTY_PLAN, ISeedUpdatePlan, ISeedUpdateStep } from '../seed-update-step';

const FILE = 'nap-san-nghiep-vu-mau.csv';

const CELLS = ['debitCode', 'creditCode', 'description'] as const;

const LABELS: Readonly<Record<string, string>> = {
  debitCode: 'Tài khoản Nợ',
  creditCode: 'Tài khoản Có',
  description: 'Diễn giải',
};

/** The cells of a line that change, by name: the others of the line are not looked at. */
type TChangedCells = Record<string, string | null>;

export interface ISampleLineChange {
  code: string;
  lineNo: number;
  before: TChangedCells;
  after: TChangedCells;
}

/** What the BA's file changed of the lines the migration loaded. */
export const findSampleLineChanges = (
  before: readonly ISeedSampleEntryLine[],
  after: readonly ISeedSampleEntryLine[],
): ISampleLineChange[] =>
  after.flatMap((line) => {
    const { code, lineNo } = line;
    const old = before.find((other) => other.code === code && other.lineNo === lineNo);
    if (!old) throw new Error(`${code} dòng ${lineNo} is new: this step only changes lines`);
    const names = CELLS.filter((name) => old[name] !== line[name]);
    if (names.length === 0) return [];
    const cellsOf = (row: ISeedSampleEntryLine): TChangedCells =>
      Object.fromEntries(names.map((name) => [name, row[name]]));
    return [{ code, lineNo, before: cellsOf(old), after: cellsOf(line) }];
  });

/** A shared account a line changes to. */
export interface ITargetAccount {
  id: string;
  code: string;
  isActive: boolean;
}

type TLine = TSampleEntryRow['lines'][number];

const currentOf = (line: TLine, names: readonly string[]): TChangedCells => {
  const cells: TChangedCells = {
    debitCode: line.debitAccount.code,
    creditCode: line.creditAccount.code,
    description: line.description,
  };
  return Object.fromEntries(names.map((name) => [name, cells[name] ?? null]));
};

/** The columns a line is written with, its accounts by id. */
const composeLineData = (after: TChangedCells, accounts: ReadonlyMap<string, ITargetAccount>) => {
  const idOf = (code: string | null | undefined) => accounts.get(code ?? '')?.id;
  const debitAccountId = idOf(after.debitCode);
  const creditAccountId = idOf(after.creditCode);
  return {
    ...(debitAccountId && { debitAccountId }),
    ...(creditAccountId && { creditAccountId }),
    ...('description' in after && { description: after.description }),
  };
};

/** QT-04: why a line may not take one of its new accounts (Open questions 8 of US-13). */
const findTargetProblem = (
  after: TChangedCells,
  accounts: ReadonlyMap<string, ITargetAccount>,
): string | null => {
  const problems = [after.debitCode, after.creditCode].flatMap((code) => {
    if (code === undefined || code === null) return [];
    const account = accounts.get(code);
    if (!account) return [`không có tài khoản dùng chung ${code}`];
    return account.isActive ? [] : [`tài khoản ${code} đang Ngừng dùng`];
  });
  return problems[0] ?? null;
};

/** The lines of one entry: one line of the log tells of them all, as "Sửa" on the screen does. */
const planEntry = (
  row: TSampleEntryRow,
  changes: readonly ISampleLineChange[],
  accounts: ReadonlyMap<string, ITargetAccount>,
): ISeedUpdatePlan => {
  const plans = changes.map(({ lineNo, before, after }) => {
    const text = `Nghiệp vụ mẫu ${row.code} dòng ${lineNo}`;
    const line = row.lines.find((other) => other.lineNo === lineNo);
    if (!line) return { lineNo, plan: { ...EMPTY_PLAN, missing: [text] }, data: {} };
    const names = Object.keys(after);
    const data = composeLineData(after, accounts);
    const formats: TSeedCellFormats<TChangedCells> = Object.fromEntries(
      names.map((name) => [
        name,
        { label: LABELS[name] ?? name, toText: (value: string | null) => value ?? 'trống' },
      ]),
    );
    const plan = planSeedRow({
      text,
      formats,
      current: currentOf(line, names),
      before,
      after,
      write: async (tx) => {
        await tx.sampleEntryLine.update({
          where: { sampleEntryId_lineNo: { sampleEntryId: row.id, lineNo } },
          data,
        });
      },
      entry: null,
    });
    const problem = findTargetProblem(after, accounts);
    return plan.changes.length > 0 && problem !== null
      ? { lineNo, plan: { ...EMPTY_PLAN, notes: [`${text} không đổi: ${problem}`] }, data: {} }
      : { lineNo, plan, data };
  });
  const merged = mergePlans(plans.map(({ plan }) => plan));
  const [first, ...others] = merged.changes;
  if (!first) return merged;

  const dataOf = new Map(
    plans.filter(({ plan }) => plan.changes.length > 0).map(({ lineNo, data }) => [lineNo, data]),
  );
  const saved = {
    ...row,
    lines: row.lines.map((line) => ({ ...line, ...dataOf.get(line.lineNo) })),
  };
  const logged = {
    ...first,
    write: async (tx: Prisma.TransactionClient) => {
      // "Sửa" compares the time of the entry, not of its lines: a form open since then is refused.
      await tx.sampleEntry.update({ where: { id: row.id }, data: { updatedAt: new Date() } });
      await first.write(tx);
    },
    entry: composeSampleEntryEntry(
      EAuditAction.Update,
      row.id,
      composeSampleEntryValues(row),
      composeSampleEntryValues(saved),
    ),
  };
  return { ...merged, changes: [logged, ...others] };
};

export const planSampleEntries = (
  entries: readonly TSampleEntryRow[],
  targets: readonly ITargetAccount[],
  changes: readonly ISampleLineChange[],
): ISeedUpdatePlan => {
  const accounts = new Map(targets.map((account) => [account.code, account]));
  const codes = [...new Set(changes.map(({ code }) => code))];
  return mergePlans(
    codes.map((code) => {
      const ofEntry = changes.filter((change) => change.code === code);
      const row = entries.find((entry) => entry.code === code);
      return row
        ? planEntry(row, ofEntry, accounts)
        : {
            ...EMPTY_PLAN,
            missing: ofEntry.map(({ lineNo }) => `Nghiệp vụ mẫu ${code} dòng ${lineNo}`),
          };
    }),
  );
};

/** FIN-02 QT-48 b: a line points at an account entries are posted to, not at the one above it. */
export const sampleEntriesStep: ISeedUpdateStep = {
  name: 'sample-entries-23-12',
  title: 'Nghiệp vụ mẫu nạp sẵn dùng 1111, 1121, 3341 thay cho 111, 112, 334',
  plan: async (tx) => {
    const changes = findSampleLineChanges(
      toSeedSampleEntryLines(readOldSeedRows(FILE)),
      toSeedSampleEntryLines(readNewSeedRows(FILE)),
    );
    const accounts = await tx.account.findMany({
      where: { companyId: null },
      select: { id: true, code: true, status: true },
    });
    const entries = await tx.sampleEntry.findMany({
      where: { isSeeded: true, code: { in: changes.map(({ code }) => code) } },
      select: SAMPLE_ENTRY_SELECT,
    });
    return planSampleEntries(
      entries,
      accounts.map(({ id, code, status }) => ({
        id,
        code,
        isActive: status === ECatalogStatus.Active,
      })),
      changes,
    );
  },
};
