import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { formatIsoAsVnDate, useToast } from '@mindra-ui';

import { getNumberingRowKey } from './numbering-view';

import type { INumberingDone, TNumberingDialog } from './types';

/**
 * The dialog open on the list, the row selected, and what each write leaves (QT-93 a, b, c): the
 * dialog closes, the sentence of Bảng 3.2 row 16 shows in the corner, the row stays selected.
 */
export const useNumberingActions = (companyName: string) => {
  const { t } = useTranslation('numberingRule');
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<TNumberingDialog | null>(null);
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
    setDialog(null);
    setSelectedKey(getNumberingRowKey(done.row));
    showToast(composeNotice(done), 'success');
  };

  return {
    dialog,
    open: setDialog,
    close: () => setDialog(null),
    finish,
    selectedKey,
    select: setSelectedKey,
  };
};
