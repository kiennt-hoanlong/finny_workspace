import { randomUUID } from 'node:crypto';
import { EAuditAction, EReportTemplate } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ISeedCashFlowMapping } from '../../cash-flow-mappings/cash-flow-mapping-seed.rules';
import { composeMappingEntry } from '../../cash-flow-mappings/cash-flow-mapping.errors';
import { composeMappingValues } from '../../cash-flow-mappings/cash-flow-mapping.view';
import { mergePlans } from '../seed-row-plan';
import { EMPTY_PLAN, ISeedUpdatePlan, ISeedUpdateStep } from '../seed-update-step';
import {
  findAddedMappings,
  findMappingRow,
  TMappingRow,
  nameMappingKey,
  nameMappingLine,
  readMappingFiles,
  readMappingRows,
} from './cash-flow-mapping-changes';

interface ICatalogRef {
  id: string;
  code: string;
  name: string;
}

/** What a row may point to: shared accounts, sample entries and the lines of B03. */
export interface IMappingCatalogs {
  accounts: ICatalogRef[];
  entries: ICatalogRef[];
  lines: ICatalogRef[];
  rows: TMappingRow[];
}

const composeAddition = (
  seed: ISeedCashFlowMapping,
  account: ICatalogRef,
  entry: ICatalogRef | null,
  line: ICatalogRef | null,
): ISeedUpdatePlan => {
  const data = {
    id: randomUUID(),
    direction: seed.direction,
    contraAccountId: account.id,
    sampleEntryId: entry?.id ?? null,
    reportLineId: line?.id ?? null,
    isExcluded: line === null,
    isSeeded: true,
  };
  const saved = {
    ...data,
    updatedAt: new Date(),
    contraAccount: account,
    sampleEntry: entry,
    reportLine: line,
    updatedBy: null,
  };
  return {
    ...EMPTY_PLAN,
    changes: [
      {
        text: `thêm ${nameMappingKey(seed)}: ${nameMappingLine(seed.lineCode)}`,
        write: async (tx) => {
          await tx.cashFlowMapping.create({ data });
        },
        entry: composeMappingEntry(EAuditAction.Create, data.id, null, composeMappingValues(saved)),
      },
    ],
  };
};

/** Whatever the status of what it points to: a row takes any (Open questions 8 of US-13). */
const planAdded = (
  { accounts, entries, lines, rows }: IMappingCatalogs,
  seed: ISeedCashFlowMapping,
): ISeedUpdatePlan => {
  const text = nameMappingKey(seed);
  const taken = findMappingRow(rows, seed);
  if (taken) {
    const current = nameMappingLine(taken.reportLine?.code);
    if (!taken.isSeeded) {
      return { ...EMPTY_PLAN, kept: [`người dùng đã tự thêm ${text}, đang vào ${current}`] };
    }
    return (taken.reportLine?.code ?? null) === seed.lineCode
      ? { ...EMPTY_PLAN, upToDate: [`${text}: ${current}`] }
      : { ...EMPTY_PLAN, kept: [`${text} đã được sửa, đang vào ${current}`] };
  }
  const find = (refs: ICatalogRef[], code: string | null) =>
    refs.find((ref) => ref.code === code) ?? null;
  const account = find(accounts, seed.accountCode);
  const entry = find(entries, seed.entryCode);
  const line = find(lines, seed.lineCode);
  const missing = [
    ...(account ? [] : [`Tài khoản ${seed.accountCode}`]),
    ...(seed.entryCode === null || entry ? [] : [`Nghiệp vụ mẫu ${seed.entryCode}`]),
    ...(seed.lineCode === null || line ? [] : [`Chỉ tiêu ${seed.lineCode} của B03`]),
  ];
  if (!account || missing.length > 0) {
    return { ...EMPTY_PLAN, missing: missing.map((what) => `${what}, của ${text}`) };
  }
  return composeAddition(seed, account, entry, line);
};

export const planMappings = (
  catalogs: IMappingCatalogs,
  added: readonly ISeedCashFlowMapping[],
): ISeedUpdatePlan => mergePlans(added.map((seed) => planAdded(catalogs, seed)));

const REF_SELECT = { id: true, code: true, name: true } as const;

const readCatalogs = async (tx: Prisma.TransactionClient): Promise<IMappingCatalogs> => ({
  accounts: await tx.account.findMany({ where: { companyId: null }, select: REF_SELECT }),
  entries: await tx.sampleEntry.findMany({ select: REF_SELECT }),
  lines: await tx.reportLine.findMany({
    where: { template: EReportTemplate.B03 },
    select: REF_SELECT,
  }),
  rows: await readMappingRows(tx),
});

/** FIN-02 QT-90 e: the eleven rows Bảng 4.19b gained. */
export const cashFlowMappingsStep: ISeedUpdateStep = {
  name: 'cash-flow-mappings-23-12',
  title: 'Thêm dòng nối nạp sẵn của bảng nối chỉ tiêu lưu chuyển tiền',
  plan: async (tx) => {
    const { before, after } = readMappingFiles();
    return planMappings(await readCatalogs(tx), findAddedMappings(before, after));
  },
};
