import { EAuditAction } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeAccountEntry } from '../../accounts/account-audit';
import {
  DUE_DATE_WORDS,
  ISeedAccount,
  TERM_SPLIT_WORDS,
  toSeedAccounts,
  toSeedWord,
} from '../../accounts/account-seed.rules';
import { inheritReportAttributes, TReportAttributes } from '../../accounts/account.rules';
import { readNewSeedRows } from '../seed-files';
import { mergePlans, planSeedRow, TSeedCellFormats } from '../seed-row-plan';
import { getSeedRowState } from '../seed-row-state';
import { EMPTY_PLAN, ISeedUpdatePlan, ISeedUpdateStep } from '../seed-update-step';

/** An account of the chart, whoever added it, with what the step sets. */
export interface IAttributedAccount extends TReportAttributes {
  id: string;
  code: string;
  parentId: string | null;
  companyId: string | null;
  /** `null`: shared by the group. */
  companyName: string | null;
}

/** What the migration gave every account. */
const DEFAULTS = inheritReportAttributes(null);

const FORMATS: TSeedCellFormats<TReportAttributes> = {
  termSplit: { label: 'Kỳ hạn', toText: (value) => toSeedWord(TERM_SPLIT_WORDS, value) },
  balanceBySubAccount: {
    label: 'Lấy số từng tài khoản chi tiết',
    toText: (value) => (value ? 'Có' : 'Không'),
  },
  dueDateSource: {
    label: 'Nguồn ngày đến hạn',
    toText: (value) => (value === null ? 'trống' : toSeedWord(DUE_DATE_WORDS, value)),
  },
};

const isDefault = (attributes: TReportAttributes): boolean =>
  getSeedRowState(attributes, DEFAULTS, DEFAULTS) === 'NEW';

/**
 * The accounts of the file take its values; an account a user added, at any depth, those the one
 * above it ends up with, as a new one does (UC 4.2 bước 2). An account that should have the values
 * of the columns is not spoken of, nor a child that is right already.
 */
export const planAccountAttributes = (
  chart: readonly IAttributedAccount[],
  wanted: readonly ISeedAccount[],
): ISeedUpdatePlan => {
  const wantedByCode = new Map(wanted.map((account) => [account.code, account]));
  const byId = new Map(chart.map((account) => [account.id, account]));
  const isOfFile = ({ code, companyId }: IAttributedAccount): boolean =>
    companyId === null && wantedByCode.has(code);

  const targetOf = (account: IAttributedAccount): TReportAttributes => {
    if (isOfFile(account)) return inheritReportAttributes(wantedByCode.get(account.code) ?? null);
    const parent = account.parentId === null ? undefined : byId.get(account.parentId);
    return parent ? finalOf(parent) : DEFAULTS;
  };
  /** What an account has once the step is done: one a user set to something else keeps it. */
  const finalOf = (account: IAttributedAccount): TReportAttributes => {
    const target = targetOf(account);
    const current = inheritReportAttributes(account);
    return getSeedRowState(current, DEFAULTS, target) === 'EDITED' ? current : target;
  };
  const planOf = (account: IAttributedAccount): ISeedUpdatePlan => {
    const { id, code, companyId, companyName } = account;
    const after = targetOf(account);
    if (isDefault(after)) return EMPTY_PLAN;
    const current = inheritReportAttributes(account);
    const plan = planSeedRow({
      text: `Tài khoản ${code}${companyName === null ? '' : ` (riêng của ${companyName})`}`,
      formats: FORMATS,
      current,
      before: DEFAULTS,
      after,
      write: async (tx) => {
        await tx.account.update({ where: { id }, data: after });
      },
      entry: composeAccountEntry(EAuditAction.Update, { id, companyId }, current, after),
    });
    return isOfFile(account) ? plan : { ...plan, upToDate: [] };
  };

  const shared = new Set(chart.filter(isOfFile).map(({ code }) => code));
  const missing = wanted
    .filter((account) => !shared.has(account.code) && !isDefault(inheritReportAttributes(account)))
    .map(({ code }) => `Tài khoản ${code}`);
  const byCode = [...chart].sort((a, b) => a.code.localeCompare(b.code));
  return mergePlans([...byCode.map(planOf), { ...EMPTY_PLAN, missing }]);
};

const readChart = async (tx: Prisma.TransactionClient): Promise<IAttributedAccount[]> => {
  const rows = await tx.account.findMany({
    select: {
      id: true,
      code: true,
      parentId: true,
      companyId: true,
      termSplit: true,
      balanceBySubAccount: true,
      dueDateSource: true,
      company: { select: { name: true } },
    },
  });
  return rows.map(({ company, ...account }) => ({
    ...account,
    companyName: company?.name ?? null,
  }));
};

/** FIN-02 Bảng 4.5 trường 6: the migration that added the three columns set no value. */
export const accountAttributesStep: ISeedUpdateStep = {
  name: 'account-attributes',
  title: 'Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn của tài khoản',
  plan: async (tx) => {
    const { accounts } = toSeedAccounts(readNewSeedRows('nap-san-tai-khoan-tt99.csv'));
    return planAccountAttributes(await readChart(tx), accounts);
  },
};
