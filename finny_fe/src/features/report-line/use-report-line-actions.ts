import { useTranslation } from 'react-i18next';

import { useOpenDialog } from '@/lib';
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
  const opened = useOpenDialog<TReportLineDialog>();

  return {
    dialog: opened.dialog,
    close: opened.close,
    handleAdd: () => opened.open({ kind: 'form', row: null }),
    handleEdit: (row: IReportLineAccount) => opened.open({ kind: 'form', row }),
    handleDelete: (row: IReportLineAccount) => {
      if (row.isSeeded) showToast(t('error.REPORT_LINE_ACCOUNT_SEEDED'), 'destructive');
      else opened.open({ kind: 'delete', row });
    },
    finish: (key: TNoticeKey, row: IReportLineAccount) => {
      showToast(
        t(key, { account: row.account?.code ?? '', line: line.code, template: line.template }),
      );
      opened.finish();
    },
  };
};

export type TReportLineActions = ReturnType<typeof useReportLineActions>;
