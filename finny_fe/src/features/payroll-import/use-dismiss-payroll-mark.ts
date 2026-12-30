import { useRef } from 'react';

import { useTranslation } from 'react-i18next';

import { useFocusAfterSend } from '@/lib';
import { useToast } from '@mindra-ui';

import { useDismissPayrollMarkMutation } from './hooks';
import { usePayrollImportErrorText } from './use-payroll-import-error-text';

import type { IPayrollImportDetail, IPayrollImportMark } from '@finny/shared';

/**
 * "Đã kiểm, bỏ dấu" (UC 4.16, 2k): the draft of a row may go without its department. The row leaves
 * the list once the import is read again, with a toast, and `onDismissed` is told its draft. Its
 * button goes along: the focus goes to the one that takes its place, or to the title of the page
 * once there is none.
 *
 * For the page to keep, not the list, which goes with its last row. What was refused is told in a
 * toast: there is no dialog to tell it in, and the row may be gone.
 */
export const useDismissPayrollMark = (
  { id: importId, marks }: Pick<IPayrollImportDetail, 'id' | 'marks'>,
  onDismissed: (entryId: string) => void,
) => {
  const { t } = useTranslation('payrollImport');
  const { showToast } = useToast();
  const describe = usePayrollImportErrorText();
  const mutation = useDismissPayrollMarkMutation();
  const listRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const place = useRef(0);

  const findNextButton = (): HTMLElement | null => {
    const buttons = [...(listRef.current?.querySelectorAll('button') ?? [])];
    return buttons[place.current] ?? buttons.at(-1) ?? titleRef.current;
  };
  useFocusAfterSend(mutation.isPending, findNextButton);

  const dismiss = ({ entryId, lineNo }: IPayrollImportMark): void => {
    place.current = marks
      .filter(({ canDismiss }) => canDismiss)
      .findIndex((mark) => mark.entryId === entryId);
    mutation.mutate(
      { importId, entryId },
      {
        onSuccess: () => {
          onDismissed(entryId);
          showToast(t('detail.marks.dismissed', { line: lineNo }));
        },
        onError: (error) => showToast(describe(error), 'destructive'),
      },
    );
  };

  return {
    dismiss,
    isPending: mutation.isPending,
    /** The draft whose mark is being taken away. */
    pendingEntryId: mutation.isPending ? mutation.variables.entryId : null,
    /** Of the card of the rows. */
    listRef,
    /** Of the heading of the page. */
    titleRef,
  };
};
