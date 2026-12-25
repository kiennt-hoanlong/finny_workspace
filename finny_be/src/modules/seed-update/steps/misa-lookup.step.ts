import { ECatalogStatus } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeMisaAccountEntry } from '../../misa-accounts/misa-account-choice';
import {
  MISA_RULES_2026_12_23,
  toSeedMisaAccounts,
} from '../../misa-accounts/misa-account-seed.rules';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { describeCells, mergePlans, planSeedRow, TSeedCellFormats } from '../seed-row-plan';
import { EMPTY_PLAN, ISeedUpdatePlan, ISeedUpdateStep } from '../seed-update-step';

/** A row of the lookup whose Finny account the files and the rules changed. */
export interface ILookupChange {
  code: string;
  before: string | null;
  after: string;
  /** Not in the chart the migrations loaded: `account-chart-23-12` adds it. */
  isNewAccount: boolean;
}

export interface ILookupRow {
  id: string;
  code: string;
  finnyAccount: { id: string; code: string } | null;
  /** A user chose its account, whichever it is (QT-30 e). */
  isEdited: boolean;
}

/** A shared account a row changes to, with why no entry is posted to it, or `null`. */
export interface ILookupTarget {
  id: string;
  code: string;
  problem: string | null;
}

type TCells = { finnyCode: string | null };

const FORMATS: TSeedCellFormats<TCells> = {
  finnyCode: { label: 'Tài khoản Finny', toText: (value) => value ?? 'trống' },
};

const planRow = (
  row: ILookupRow,
  target: ILookupTarget | undefined,
  { code, before, after, isNewAccount }: ILookupChange,
): ISeedUpdatePlan => {
  const text = `Tài khoản MISA cũ ${code}`;
  const current = { finnyCode: row.finnyAccount?.code ?? null };
  // An account chosen, then put back, is still a choice (Open questions 2 of US-13).
  if (row.isEdited && current.finnyCode !== after) {
    return {
      ...EMPTY_PLAN,
      kept: [`${text} đã được sửa, đang có ${describeCells(FORMATS, current)}`],
    };
  }
  const account = target ?? { id: '', code: after };
  const plan = planSeedRow({
    text,
    formats: FORMATS,
    current,
    before: { finnyCode: before },
    after: { finnyCode: after },
    // Not `saveMisaAccountChoice`: nobody chose it, so who edited the row stays empty.
    write: async (tx) => {
      await tx.misaAccount.update({ where: { id: row.id }, data: { finnyAccountId: account.id } });
    },
    entry: composeMisaAccountEntry(row, account),
  });
  if (plan.changes.length === 0) return plan;
  if (!target) {
    // The first look says so too: the step that adds it has written nothing yet.
    const source = isNewAccount ? ' (bước account-chart-23-12 thêm tài khoản này)' : '';
    return {
      ...EMPTY_PLAN,
      missing: [`Tài khoản ${after}, đích của dòng tra tài khoản MISA cũ ${code}${source}`],
    };
  }
  return target.problem === null
    ? plan
    : {
        ...EMPTY_PLAN,
        notes: [`${text} không đổi: tài khoản đích ${after} ${target.problem}`],
      };
};

export const planMisaLookup = (
  rows: readonly ILookupRow[],
  targets: readonly ILookupTarget[],
  changes: readonly ILookupChange[],
): ISeedUpdatePlan =>
  mergePlans(
    changes.map((change) => {
      const row = rows.find(({ code }) => code === change.code);
      return row
        ? planRow(
            row,
            targets.find(({ code }) => code === change.after),
            change,
          )
        : { ...EMPTY_PLAN, missing: [`Tài khoản MISA cũ ${change.code}`] };
    }),
  );

const CHART = 'nap-san-tai-khoan-tt99.csv';

/**
 * What the lookup was loaded with against what QT-30 c gives now. The new file no longer has 4131
 * and 4132: as long as the chart does, two accounts answer to 413 and its row stays empty.
 */
export const findLookupChanges = (chartCodes: ReadonlySet<string>): ILookupChange[] => {
  const misaRows = readOldSeedRows('nap-san-tai-khoan-misa.csv');
  const [oldChart, newChart] = [readOldSeedRows(CHART), readNewSeedRows(CHART)];
  const oldCodes = new Set(oldChart.map(([code]) => code));
  const newCodes = new Set(newChart.map(([code]) => code));
  const leaving = oldChart
    .slice(1)
    .filter(([code = '']) => !newCodes.has(code) && chartCodes.has(code));
  const before = new Map(
    toSeedMisaAccounts(misaRows, oldChart).map(({ code, finnyCode }) => [code, finnyCode]),
  );
  return toSeedMisaAccounts(misaRows, [...newChart, ...leaving], MISA_RULES_2026_12_23).flatMap(
    ({ code, finnyCode }) => {
      const was = before.get(code) ?? null;
      return finnyCode === null || finnyCode === was
        ? []
        : [{ code, before: was, after: finnyCode, isNewAccount: !oldCodes.has(finnyCode) }];
    },
  );
};

const readTargets = async (tx: Prisma.TransactionClient): Promise<ILookupTarget[]> => {
  const accounts = await tx.account.findMany({
    where: { companyId: null },
    select: { id: true, code: true, parentId: true, status: true, postingLocked: true },
  });
  const parentIds = new Set(accounts.map(({ parentId }) => parentId));
  return accounts.map(({ id, code, status, postingLocked }) => {
    const problems = [
      ...(status === ECatalogStatus.Active ? [] : ['đang Ngừng dùng']),
      ...(postingLocked ? ['đang Khóa ghi sổ'] : []),
      ...(parentIds.has(id) ? ['đã có tài khoản con dùng chung'] : []),
    ];
    return { id, code, problem: problems[0] ?? null };
  });
};

/** FIN-02 QT-30 b, c: the lookup of old MISA accounts, by the chart file and the rules of 23/12. */
export const misaLookupStep: ISeedUpdateStep = {
  name: 'misa-lookup-23-12',
  title: 'Tài khoản Finny của bảng tra tài khoản MISA cũ',
  plan: async (tx) => {
    const targets = await readTargets(tx);
    const changes = findLookupChanges(new Set(targets.map(({ code }) => code)));
    const rows = await tx.misaAccount.findMany({
      where: { code: { in: changes.map(({ code }) => code) } },
      select: {
        id: true,
        code: true,
        editedById: true,
        finnyAccount: { select: { id: true, code: true } },
      },
    });
    return planMisaLookup(
      rows.map(({ editedById, ...row }) => ({ ...row, isEdited: editedById !== null })),
      targets,
      changes,
    );
  },
};
