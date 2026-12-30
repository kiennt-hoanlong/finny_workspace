import { useToast } from '@mindra-ui';

import { useDismissPayrollMarkMutation } from './hooks';
import { usePayrollImportErrorText } from './use-payroll-import-error-text';

/**
 * "Đã kiểm, bỏ dấu" (UC 4.16, 2k): the draft of a row may go without its department. The row leaves
 * the list once the import is read again. What was refused is told in a toast: there is no dialog
 * to tell it in, and the row may be gone.
 */
export const useDismissPayrollMark = (importId: string) => {
  const { showToast } = useToast();
  const describe = usePayrollImportErrorText();
  const mutation = useDismissPayrollMarkMutation();

  const dismiss = (entryId: string): void => {
    mutation.mutate(
      { importId, entryId },
      { onError: (error) => showToast(describe(error), 'destructive') },
    );
  };

  return {
    dismiss,
    isPending: mutation.isPending,
    /** The draft whose mark is being taken away. */
    pendingEntryId: mutation.isPending ? mutation.variables.entryId : null,
  };
};
