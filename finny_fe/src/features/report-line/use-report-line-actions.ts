import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import type { IReportLine, IReportLineAccount } from '@finny/shared';

/** The dialog a press on the rows opened; `row` is `null` for "Thêm dòng". */
export type TReportLineDialog =
  { kind: 'form'; row: IReportLineAccount | null } | { kind: 'delete'; row: IReportLineAccount };

type TNoticeKey = 'notice.added' | 'notice.saved' | 'notice.deleted';

/**
 * The presses on the rows of a line and what each write leaves (QT-93 a, c): the dialog closes, the
 * sentence shows in the corner, and the line stays open. 6a is said before anything is asked.
 */
export const useReportLineActions = (line: IReportLine) => {
  const { t } = useTranslation('reportLine');
  const { showToast } = useToast();
  const [dialog, setDialog] = useState<TReportLineDialog | null>(null);

  return {
    dialog,
    close: () => setDialog(null),
    handleAdd: () => setDialog({ kind: 'form', row: null }),
    handleEdit: (row: IReportLineAccount) => setDialog({ kind: 'form', row }),
    handleDelete: (row: IReportLineAccount) => {
      if (row.isSeeded) showToast(t('error.REPORT_LINE_ACCOUNT_SEEDED'), 'destructive');
      else setDialog({ kind: 'delete', row });
    },
    finish: (key: TNoticeKey, row: IReportLineAccount) => {
      setDialog(null);
      showToast(
        t(key, { account: row.account?.code ?? '', line: line.code, template: line.template }),
      );
    },
  };
};

export type TReportLineActions = ReturnType<typeof useReportLineActions>;
