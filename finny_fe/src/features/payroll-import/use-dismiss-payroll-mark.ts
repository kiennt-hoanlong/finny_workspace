import { useLayoutEffect, useRef } from 'react';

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
 * once there is none. That is done as the row goes, not as the answer comes: the list on screen may
 * still be the one of before then, and a focus given back to the button would go with it.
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
  const { isPending } = mutation;
  const listRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** The row whose button was pressed last, and the place of that button in the list. */
  const pressed = useRef<{ entryId: string; place: number } | null>(null);
  useFocusAfterSend(isPending);

  useLayoutEffect(() => {
    const row = pressed.current;
    // While one is sent the buttons left are disabled: none of them takes the focus.
    if (row === null || isPending || marks.some(({ entryId }) => entryId === row.entryId)) return;
    pressed.current = null;
    // Moved by the user meanwhile, it stays where it is.
    if (document.activeElement !== document.body) return;
    const buttons = [...(listRef.current?.querySelectorAll('button') ?? [])];
    const next = buttons[row.place] ?? buttons.at(-1) ?? titleRef.current;
    next?.focus({ preventScroll: true });
  }, [marks, isPending]);

  const dismiss = ({ entryId, lineNo }: IPayrollImportMark): void => {
    const place = marks
      .filter(({ canDismiss }) => canDismiss)
      .findIndex((mark) => mark.entryId === entryId);
    pressed.current = { entryId, place };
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
    isPending,
    /** The draft whose mark is being taken away. */
    pendingEntryId: mutation.isPending ? mutation.variables.entryId : null,
    /** Of the card of the rows. */
    listRef,
    /** Of the heading of the page. */
    titleRef,
  };
};
