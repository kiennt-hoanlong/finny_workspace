import { isDeepStrictEqual } from 'node:util';
import { EReportTemplate } from '@finny/shared';
import { ISeedReportLine, ISeedReportLineAccount } from '../../report-lines/report-line-seed.rules';

export type TReportLineCells = Pick<ISeedReportLine, 'isTotal' | 'formula'>;

export interface IReportLineChange {
  template: EReportTemplate;
  code: string;
  before: TReportLineCells;
  after: TReportLineCells;
}

/** What the BA's files changed of the catalogues the migrations loaded. */
export interface IReportLineChanges {
  lines: IReportLineChange[];
  changed: { before: ISeedReportLineAccount; after: ISeedReportLineAccount }[];
  added: ISeedReportLineAccount[];
  /** The rows of either file: an account neither gives a line is one a user chose there. */
  known: ISeedReportLineAccount[];
}

export interface IReportFiles {
  lines: readonly ISeedReportLine[];
  rows: readonly ISeedReportLineAccount[];
}

/** What tells a preloaded row that changed from one that is new: it still has all but one of these. */
const SAME_ROW: readonly (keyof ISeedReportLineAccount)[][] = [
  ['template', 'accountCode', 'contraAccountCode', 'sign', 'code', 'term'],
  ['template', 'accountCode', 'contraAccountCode', 'sign', 'code', 'method'],
  ['template', 'accountCode', 'contraAccountCode', 'sign', 'method', 'term'],
];

export const findReportLineChanges = (
  before: IReportFiles,
  after: IReportFiles,
): IReportLineChanges => {
  const lineOf = new Map(before.lines.map((line) => [`${line.template} ${line.code}`, line]));
  const lines = after.lines.flatMap(({ template, code, isTotal, formula }): IReportLineChange[] => {
    const old = lineOf.get(`${template} ${code}`);
    if (!old || (old.isTotal === isTotal && old.formula === formula)) return [];
    const was = { isTotal: old.isTotal, formula: old.formula };
    return [{ template, code, before: was, after: { isTotal, formula } }];
  });
  const isIn = (rows: readonly ISeedReportLineAccount[], row: ISeedReportLineAccount) =>
    rows.some((other) => isDeepStrictEqual(other, row));
  const gone = before.rows.filter((row) => !isIn(after.rows, row));
  const fresh = after.rows.filter((row) => !isIn(before.rows, row));
  const nextOf = new Map<ISeedReportLineAccount, ISeedReportLineAccount>();
  const isPaired = (row: ISeedReportLineAccount) => [...nextOf.values()].includes(row);
  SAME_ROW.forEach((fields) =>
    gone
      .filter((row) => !nextOf.has(row))
      .forEach((row) => {
        const next = fresh.find(
          (other) => !isPaired(other) && fields.every((field) => other[field] === row[field]),
        );
        if (next) nextOf.set(row, next);
      }),
  );
  return {
    lines,
    changed: gone.map((row) => {
      const next = nextOf.get(row);
      // The files never drop a preloaded row (QT-24 c): one without a match is a file gone wrong.
      if (!next) throw new Error(`${row.template} ${row.code}: ${row.accountCode ?? ''} is gone`);
      return { before: row, after: next };
    }),
    added: fresh.filter((row) => !isPaired(row)),
    known: [...before.rows, ...after.rows],
  };
};
