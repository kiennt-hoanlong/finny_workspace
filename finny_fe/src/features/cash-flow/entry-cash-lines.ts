import { ECashFlowClassification, ECashFlowDirection } from '@finny/shared';

import { formatVnd } from '@/lib';

import type { ICashFlowLine, IJournalEntryDetail } from '@finny/shared';
import type { TFunction } from 'i18next';

/** A cash line of an entry the box "Sửa chỉ tiêu" can open on: its first part stands for it. */
export interface ICashLineOption {
  id: string;
  label: string;
}

/** The parts of each cash line, in the order of the entry: a line split in parts counts once. */
const groupsOf = (lines: readonly ICashFlowLine[]): ICashFlowLine[][] => {
  const groups = lines.reduce((byLine, part) => {
    const key = `${part.lineNo}:${part.groupNo}`;
    return byLine.set(key, [...(byLine.get(key) ?? []), part]);
  }, new Map<string, ICashFlowLine[]>());
  return [...groups.values()];
};

/** "Dòng 2 · Tiền ra 4.000.000 đ · Có 111, đối ứng 6423": one option per cash line (chốt 6b V3). */
export const entryCashLineOptions = (entry: IJournalEntryDetail, t: TFunction): ICashLineOption[] =>
  groupsOf(entry.cashFlowLines).flatMap((parts) => {
    const [first] = parts;
    if (!first) return [];
    const account = entry.lines.find((line) => line.lineNo === first.lineNo)?.account.code ?? '';
    const isIn = first.direction === ECashFlowDirection.In;
    return {
      id: first.id,
      label: t(isIn ? 'cashFlow:edit.lineIn' : 'cashFlow:edit.lineOut', {
        entry: t('cashFlow:edit.lineNo', { lineNo: first.lineNo }),
        amount: formatVnd(
          parts.reduce((sum, part) => sum + part.amount, 0),
          t,
        ),
        account,
        contra: first.contraAccountText,
      }),
    };
  });

/**
 * The line the box opens on: the first one with a part still "Chưa phân loại", else the first
 * (chốt 6b V3). By the id of its first part, as in `entryCashLineOptions`.
 */
export const firstCashLineToEdit = (entry: IJournalEntryDetail): string | null => {
  const groups = groupsOf(entry.cashFlowLines);
  const unclassified = groups.find((parts) =>
    parts.some((part) => part.classification === ECashFlowClassification.Unclassified),
  );
  const chosen = unclassified ?? groups.at(0);
  if (!chosen) return null;
  return chosen.at(0)?.id ?? null;
};
