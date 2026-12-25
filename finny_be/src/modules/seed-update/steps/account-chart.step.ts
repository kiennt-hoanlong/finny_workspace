import { randomUUID } from 'node:crypto';
import {
  EAuditAction,
  EBalanceNature,
  ECatalogStatus,
  EManualControlLevel,
  isLooserControlLevel,
  TAccountTracking,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { collectSubtree } from '../../../common/rules/tree';
import { lockRow } from '../../../database/row-lock';
import { composeAccountEntry } from '../../accounts/account-audit';
import {
  BALANCE_WORDS,
  CONTROL_WORDS,
  ISeedAccount,
  toSeedAccounts,
  toSeedWord,
} from '../../accounts/account-seed.rules';
import { inheritReportAttributes, inheritTracking } from '../../accounts/account.rules';
import { ACCOUNT_SELECT } from '../../accounts/account.view';
import { CatalogueUsageService } from '../../journal/catalogue-usage.service';
import { readNewSeedRows, readOldSeedRows } from '../seed-files';
import { mergePlans, planSeedRow, TSeedCellFormats } from '../seed-row-plan';
import { getSeedRowState } from '../seed-row-state';
import {
  EMPTY_PLAN,
  ISeedUpdateChange,
  ISeedUpdatePlan,
  ISeedUpdateRun,
  ISeedUpdateStep,
} from '../seed-update-step';

const FILE = 'nap-san-tai-khoan-tt99.csv';

/** An account of the chart, whoever added it, with what the step reads of it. */
export interface IChartAccount extends TAccountTracking {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  level: number;
  companyId: string | null;
  /** `null`: shared by the group. */
  companyName: string | null;
  balanceNature: EBalanceNature | null;
  manualControlLevel: EManualControlLevel;
  /** Loaded by Finny, not added by a user. */
  isStandard: boolean;
  isActive: boolean;
}

interface IBalanceChange {
  code: string;
  before: EBalanceNature;
  after: EBalanceNature;
}

/** What the BA's file changed of the chart the migrations loaded. */
export interface IChartChanges {
  balances: IBalanceChange[];
  accounts: ISeedAccount[];
}

export const findChartChanges = (
  before: readonly ISeedAccount[],
  after: readonly ISeedAccount[],
): IChartChanges => {
  const old = new Map(before.map((account) => [account.code, account]));
  return {
    balances: after
      .flatMap(({ code, balanceNature }) => {
        const was = old.get(code)?.balanceNature;
        return was === undefined || was === balanceNature
          ? []
          : [{ code, before: was, after: balanceNature }];
      })
      .sort((a, b) => a.code.localeCompare(b.code)),
    accounts: after.filter(({ code }) => !old.has(code)),
  };
};

const toBalanceWord = (value: EBalanceNature | null): string =>
  value === null ? 'trống' : toSeedWord(BALANCE_WORDS, value);

const FORMATS: TSeedCellFormats<{ balanceNature: EBalanceNature | null }> = {
  balanceNature: { label: 'Tính chất số dư', toText: toBalanceWord },
};

const codesOf = (accounts: readonly { code: string }[]): string =>
  accounts.map(({ code }) => code).join(', ');

/** The accounts users added below `root` whose balance is not the new one, which no screen changes. */
const composeChildrenNote = (
  chart: readonly IChartAccount[],
  root: IChartAccount,
  after: EBalanceNature,
): string[] => {
  const below = collectSubtree(root.id, new Map(chart.map((row) => [row.id, row.parentId])));
  const left = chart
    .filter(
      ({ id, isStandard, balanceNature }) =>
        id !== root.id && below.has(id) && !isStandard && balanceNature !== after,
    )
    .sort((a, b) => a.code.localeCompare(b.code))
    .map(({ code, companyName, balanceNature }) => {
      const owner = companyName === null ? '' : ` (riêng của ${companyName})`;
      return `${code}${owner} ${toBalanceWord(balanceNature)}`;
    });
  return left.length === 0
    ? []
    : [
        `Tài khoản con người dùng đã thêm dưới ${root.code} giữ Tính chất số dư đang có. Ô này không sửa được trên màn hình, cần đổi thì báo đội phát triển: ${left.join(', ')}`,
      ];
};

const planBalance = (
  chart: readonly IChartAccount[],
  { code, before, after }: IBalanceChange,
): ISeedUpdatePlan => {
  const account = chart.find((row) => row.code === code && row.companyId === null);
  if (!account) return { ...EMPTY_PLAN, missing: [`Tài khoản ${code}`] };
  const { id, companyId, balanceNature } = account;
  const cells = {
    current: { balanceNature },
    before: { balanceNature: before },
    after: { balanceNature: after },
  };
  const plan = planSeedRow({
    ...cells,
    text: `Tài khoản ${code}`,
    formats: FORMATS,
    write: async (tx) => {
      await tx.account.update({ where: { id }, data: cells.after });
    },
    entry: composeAccountEntry(EAuditAction.Update, { id, companyId }, cells.current, cells.after),
  });
  const isChanged = getSeedRowState(cells.current, cells.before, cells.after) === 'OLD';
  return isChanged ? { ...plan, notes: composeChildrenNote(chart, account, after) } : plan;
};

/**
 * The rest of the row is the file's, but what a child takes from the parent as it is now: every
 * dimension it tracks (QT-08), and a control level no looser (QT-81).
 */
const composeAddition = (parent: IChartAccount, account: ISeedAccount): ISeedUpdateChange => {
  const { code, name, nameEn, type, balanceNature, isForeignMonetaryItem, postingLocked } = account;
  const manualControlLevel = isLooserControlLevel(
    account.manualControlLevel,
    parent.manualControlLevel,
  )
    ? parent.manualControlLevel
    : account.manualControlLevel;
  const data = {
    ...{ id: randomUUID(), companyId: null, code, name, nameEn, parentId: parent.id },
    level: parent.level + 1,
    type,
    balanceNature,
    ...inheritTracking(parent, account),
    isForeignMonetaryItem,
    postingLocked,
    manualControlLevel,
    status: ECatalogStatus.Active,
    ...inheritReportAttributes(account),
  };
  const words = [toBalanceWord(balanceNature), toSeedWord(CONTROL_WORDS, manualControlLevel)];
  return {
    text: `thêm tài khoản ${code} ${name}, dưới ${parent.code}, ${words.join(', ')}`,
    write: async (tx) => {
      await tx.account.create({ data: { ...data, isStandard: true }, select: ACCOUNT_SELECT });
    },
    entry: composeAccountEntry(EAuditAction.Create, data, null, data),
  };
};

/** A new code somebody has already: Finny's own is right, a shared one stays, an own one blocks. */
const planTaken = (holders: readonly IChartAccount[]): ISeedUpdatePlan => {
  const isOwn = ({ companyId }: IChartAccount): boolean => companyId !== null;
  const shared = holders.filter((holder) => !isOwn(holder));
  return {
    ...EMPTY_PLAN,
    upToDate: shared
      .filter(({ isStandard }) => isStandard)
      .map(({ code }) => `Tài khoản ${code} đã có trong danh mục nạp sẵn`),
    kept: shared
      .filter(({ isStandard }) => !isStandard)
      .map(
        ({ code, name }) =>
          `Tài khoản ${code}: đã có tài khoản dùng chung người dùng tự thêm, tên "${name}", giữ nguyên mọi ô`,
      ),
    blocked: holders
      .filter(isOwn)
      .map(
        ({ code, name, companyName }) =>
          `số hiệu ${code} trùng tài khoản riêng của ${companyName ?? ''}, tên "${name}". Bước này không ghi gì cho tới khi hết trùng`,
      ),
  };
};

/** The new accounts of one parent, none of whose codes is taken. */
const planChildren = (
  parent: IChartAccount | undefined,
  parentCode: string,
  accounts: readonly ISeedAccount[],
  hasEntries: boolean,
): ISeedUpdatePlan => {
  const codes = codesOf(accounts);
  if (!parent) {
    return { ...EMPTY_PLAN, missing: [`Tài khoản ${parentCode}, cấp trên của ${codes}`] };
  }
  if (!parent.isActive) {
    return {
      ...EMPTY_PLAN,
      pending: accounts.map(
        ({ code }) =>
          `Không thêm tài khoản ${code}: tài khoản cấp trên ${parentCode} đang Ngừng dùng`,
      ),
    };
  }
  return {
    ...EMPTY_PLAN,
    changes: accounts.map((account) => composeAddition(parent, account)),
    notes: hasEntries
      ? [
          `Tài khoản ${parentCode} đã có bút toán: số đã ghi ở lại ${parentCode}, bút toán mới phải chọn tài khoản con ${codes}`,
        ]
      : [],
  };
};

/** `usedCodes`: the parents that take entries now and have some, which stay on them (QT-09 b). */
export const planAccountChart = (
  chart: readonly IChartAccount[],
  { balances, accounts }: IChartChanges,
  usedCodes: ReadonlySet<string>,
): ISeedUpdatePlan => {
  const holdersOf = (code: string) => chart.filter((row) => row.code === code);
  const free = accounts.filter(({ code }) => holdersOf(code).length === 0);
  const parentCodes = [...new Set(free.map(({ parentCode }) => parentCode ?? ''))];
  return mergePlans([
    ...balances.map((change) => planBalance(chart, change)),
    ...accounts.map(({ code }) => planTaken(holdersOf(code))),
    ...parentCodes.map((code) =>
      planChildren(
        chart.find((row) => row.code === code && row.companyId === null),
        code,
        free.filter(({ parentCode }) => parentCode === code),
        usedCodes.has(code),
      ),
    ),
    {
      ...EMPTY_PLAN,
      notes:
        free.length === 0 ? [] : [`Kiểm trùng số hiệu: ${codesOf(free)} chưa trùng tài khoản nào`],
    },
  ]);
};

const readChart = async (tx: Prisma.TransactionClient): Promise<IChartAccount[]> => {
  const rows = await tx.account.findMany({
    select: { ...ACCOUNT_SELECT, isStandard: true, company: { select: { name: true } } },
  });
  return rows.map(({ company, status, ...account }) => ({
    ...account,
    companyName: company?.name ?? null,
    isActive: status === ECatalogStatus.Active,
  }));
};

/**
 * The parents that would stop taking entries and have some. Held first when the step writes, as
 * "Thêm tài khoản con" does (4d): a posting under way is waited for, a later one finds the child.
 */
const findUsedParents = async (
  tx: Prisma.TransactionClient,
  { isWriting, readBooks }: ISeedUpdateRun,
  chart: readonly IChartAccount[],
  { accounts }: IChartChanges,
): Promise<Set<string>> => {
  const usage = new CatalogueUsageService();
  const codes = new Set(chart.map(({ code }) => code));
  const wanted = new Set(accounts.filter(({ code }) => !codes.has(code)).map((a) => a.parentCode));
  const parents = chart
    .filter(({ code, companyId }) => companyId === null && wanted.has(code))
    .sort((a, b) => a.code.localeCompare(b.code));
  const used = new Set<string>();
  for (const { id, code } of parents) {
    if (isWriting) await lockRow(tx, 'accounts', id);
    const isLeaf = !chart.some((row) => row.parentId === id && row.companyId === null);
    if (isLeaf && (await readBooks((books) => usage.hasLiveEntry(books, { accountId: id })))) {
      used.add(code);
    }
  }
  return used;
};

/** FIN-02 QT-26 a, and the accounts the reports need on their own (511, 21512). */
export const accountChartStep: ISeedUpdateStep = {
  name: 'account-chart-23-12',
  title: 'Tính chất số dư của 1381, 1383, 3381, 3387; thêm 5112, 5118, 215121, 215122',
  plan: async (tx, run) => {
    const changes = findChartChanges(
      toSeedAccounts(readOldSeedRows(FILE)).accounts,
      toSeedAccounts(readNewSeedRows(FILE)).accounts,
    );
    const chart = await readChart(tx);
    return planAccountChart(chart, changes, await findUsedParents(tx, run, chart, changes));
  },
};
