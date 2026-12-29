import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { getVnTodayIso, useOpenDialog } from '@/lib';
import { formatIsoAsVnDate, useToast } from '@mindra-ui';

import { useNumberingPageParams } from './hooks';
import { getNumberingRowKey, pickFilterShowing } from './numbering-view';

import type { INumberingDone, TNumberingDialog } from './types';

/**
 * The dialog open on the list, the row selected, and what each write leaves (QT-93 a, b, c): the
 * dialog closes, the sentence of Bảng 3.2 row 16 shows in the corner, the row stays selected, on a
 * filter that shows it.
 */
export const useNumberingActions = (companyName: string) => {
  const { t } = useTranslation('numberingRule');
  const { showToast } = useToast();
  const opened = useOpenDialog<TNumberingDialog>();
  const [{ filter }, setParams] = useNumberingPageParams();
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const composeNotice = ({ kind, row, saved, input, rule }: INumberingDone): string => {
    const name = row.voucherType?.name ?? t('journalName');
    if (kind === 'delete') {
      const date = rule?.effectiveFrom ? formatIsoAsVnDate(rule.effectiveFrom) : '';
      return t('notice.deleted', { name, date });
    }
    if (kind === 'changeFromDate') {
      const date = input ? formatIsoAsVnDate(input.effectiveFrom) : '';
      return t('notice.changed', { name, date });
    }
    if (row.voucherType === null) return t('notice.journal', { company: companyName });
    return t('notice.setup', {
      name,
      company: companyName,
      sample: saved.rules[0]?.sampleNumber ?? '',
    });
  };

  const finish = (done: INumberingDone): void => {
    showToast(composeNotice(done), 'success');
    if (!opened.finish()) return;
    setSelectedKey(getNumberingRowKey(done.row));
    const next = pickFilterShowing(done.saved.rules, filter, getVnTodayIso());
    if (next !== filter) void setParams({ filter: next });
  };

  return {
    dialog: opened.dialog,
    open: opened.open,
    close: opened.close,
    finish,
    selectedKey,
    select: setSelectedKey,
  };
};
