import { useTranslation } from 'react-i18next';

import { formatForeignAmount, formatRate } from '@/features/journal';
import { formatIsoAsVnDate } from '@mindra-ui';

import type { IJournalEntryLine } from '@finny/shared';

import type { TComparedDetail } from '../compare';

/** The columns drawn as numbers. */
const NUMBERS: readonly TComparedDetail[] = ['foreignAmount', 'lineExchangeRate'];

export const isNumberDetail = (detail: TComparedDetail): boolean => NUMBERS.includes(detail);

/**
 * The header of the column of a detail, and what a line says there: as the table of the lines of an
 * entry says it, a partner by its code. `title` is the whole of what the cell may cut.
 */
export const useLineDetail = () => {
  const { t } = useTranslation(['misaVersion', 'journalBook', 'journal']);

  const nameColumn = (detail: TComparedDetail): string => {
    switch (detail) {
      case 'project':
      case 'projectItem':
        return t(`compare.column.${detail}`);
      case 'foreignAmount':
      case 'rateType':
        return t(`journal:entryForm.foreign.${detail}`);
      case 'lineExchangeRate':
        return t('journal:entryForm.foreign.rate');
      case 'description':
        return t('journal:entryForm.lines.lineDescription');
      default:
        return t(`journalBook:entry.lines.column.${detail}`);
    }
  };

  const describe = (
    line: IJournalEntryLine,
    detail: TComparedDetail,
  ): { text: string; title?: string } => {
    switch (detail) {
      case 'partner':
        return { text: line.partner?.code ?? '', title: line.partner?.name };
      case 'employee':
        return line.payrollMasked
          ? { text: t('journalBook:entry.lines.maskedEmployee') }
          : { text: line.employee?.name ?? '', title: line.employee?.name };
      case 'dueDate':
        return { text: line.dueDate ? formatIsoAsVnDate(line.dueDate) : '' };
      case 'foreignAmount':
        return { text: line.foreignAmount ? formatForeignAmount(line.foreignAmount) : '' };
      case 'rateType':
        return {
          text: line.rateType ? t(`journal:entryForm.foreign.rateTypes.${line.rateType}`) : '',
        };
      case 'lineExchangeRate':
        return { text: line.lineExchangeRate ? formatRate(line.lineExchangeRate) : '' };
      case 'description':
        return { text: line.description ?? '', title: line.description ?? undefined };
      default: {
        const name = line[detail]?.name;
        return { text: name ?? '', title: name };
      }
    }
  };

  return { nameColumn, describe };
};
