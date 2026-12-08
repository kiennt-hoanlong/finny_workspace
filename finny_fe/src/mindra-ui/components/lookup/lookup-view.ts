import { matchesCodeOrName } from '../../utils';

export interface ILookupOption {
  /** Value reported to the form (e.g. an id). */
  value: string;
  /** Shown in the field once selected, first column of the menu (e.g. account number). */
  code: string;
  name: string;
}

export type TLookupFilter = (option: ILookupOption, query: string) => boolean;

/** Options shown for the typed query; all of them when nothing is typed. */
export const getVisibleOptions = (
  options: ILookupOption[],
  query: string | null,
  filter: TLookupFilter = matchesCodeOrName,
): ILookupOption[] => (query ? options.filter((option) => filter(option, query)) : options);

/** Next highlighted row for ArrowDown (+1) / ArrowUp (-1), wrapping around. */
export const getNextActiveIndex = (index: number, step: 1 | -1, count: number): number =>
  count === 0 ? 0 : (index + step + count) % count;
