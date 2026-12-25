import { IAuditEntry } from '../audit-log/audit-log.service';
import { getSeedRowState, TSeedCell } from './seed-row-state';
import { EMPTY_PLAN, ISeedUpdateChange, ISeedUpdatePlan } from './seed-update-step';

type TCells = Record<string, TSeedCell>;

/** How each cell of a row is named and written for whoever runs the command. */
export type TSeedCellFormats<T extends TCells> = {
  [TName in keyof T]: { label: string; toText: (value: T[TName]) => string };
};

/** A preloaded row with the cells a step changes: as it is, as it was seeded, as it should be. */
export interface ISeedRow<T extends TCells> {
  /** "Tài khoản 1281". */
  text: string;
  formats: TSeedCellFormats<T>;
  current: T;
  before: T;
  after: T;
  write: ISeedUpdateChange['write'];
  entry: IAuditEntry | null;
}

const namesOf = <T extends TCells>(formats: TSeedCellFormats<T>): (keyof T)[] =>
  Object.keys(formats);

/** "Kỳ hạn: Tách; Nguồn ngày đến hạn: Lịch phân bổ". */
export const describeCells = <T extends TCells>(formats: TSeedCellFormats<T>, cells: T): string =>
  namesOf(formats)
    .map((name) => `${formats[name].label}: ${formats[name].toText(cells[name])}`)
    .join('; ');

const changedNamesOf = <T extends TCells>(
  formats: TSeedCellFormats<T>,
  before: T,
  after: T,
): (keyof T)[] => namesOf(formats).filter((name) => before[name] !== after[name]);

/** "Kỳ hạn: Không tách -> Tách", of the cells that change. */
export const describeChange = <T extends TCells>(
  formats: TSeedCellFormats<T>,
  before: T,
  after: T,
): string =>
  changedNamesOf(formats, before, after)
    .map((name) => {
      const { label, toText } = formats[name];
      return `${label}: ${toText(before[name])} -> ${toText(after[name])}`;
    })
    .join('; ');

/** "Kỳ hạn: Tách", of the cells that changed: what a row that is right already holds. */
export const describeResult = <T extends TCells>(
  formats: TSeedCellFormats<T>,
  before: T,
  after: T,
): string =>
  changedNamesOf(formats, before, after)
    .map((name) => `${formats[name].label}: ${formats[name].toText(after[name])}`)
    .join('; ');

/** What a step does with one row: change it whole, or leave it whole (`getSeedRowState`). */
export const planSeedRow = <T extends TCells>({
  text,
  formats,
  current,
  before,
  after,
  write,
  entry,
}: ISeedRow<T>): ISeedUpdatePlan => {
  const state = getSeedRowState(current, before, after);
  if (state === 'NEW') {
    return { ...EMPTY_PLAN, upToDate: [`${text}, ${describeCells(formats, current)}`] };
  }
  if (state === 'EDITED') {
    return {
      ...EMPTY_PLAN,
      kept: [`${text} đã được sửa, đang có ${describeCells(formats, current)}`],
    };
  }
  const change = { text: `${text}, ${describeChange(formats, before, after)}`, write, entry };
  return { ...EMPTY_PLAN, changes: [change] };
};

/** The rows of every plan, in their order. */
export const mergePlans = (plans: readonly ISeedUpdatePlan[]): ISeedUpdatePlan => ({
  changes: plans.flatMap(({ changes }) => changes),
  kept: plans.flatMap(({ kept }) => kept),
  upToDate: plans.flatMap(({ upToDate }) => upToDate),
  missing: plans.flatMap(({ missing }) => missing),
  pending: plans.flatMap(({ pending }) => pending),
  notes: plans.flatMap(({ notes }) => notes),
  blocked: plans.flatMap(({ blocked }) => blocked),
});
