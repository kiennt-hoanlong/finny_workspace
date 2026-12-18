import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useToast } from '@mindra-ui';

import { composeBulkResult } from './bulk-result';
import { bulkAssignFormSchema } from './form-schemas';
import { toIndicatorChoice } from './format';
import { useBulkAssignCashFlowMutation } from './hooks';
import { isForbidden } from './use-cash-flow-refusal';

import type { ICashFlowLineRef } from '@finny/shared';

import type { TBulkAssignFormValues } from './form-schemas';

interface IBulkAssign {
  /** The rows ticked, at the version the page read. */
  items: ICashFlowLineRef[];
  /** The toast is up: the box closes and the ticks go. */
  onAssigned: () => void;
  /** The user no longer holds "Ghi sổ": the box gives way to "Không có quyền" (K7). */
  onForbidden: () => void;
}

/**
 * "Gán chỉ tiêu cho các dòng đã chọn" (route 6.4): one indicator for every row ticked. A row that
 * cannot change is left and told, the others still change (UC 4.14, 5a).
 */
export const useBulkAssign = ({ items, onAssigned, onForbidden }: IBulkAssign) => {
  const { t } = useTranslation(['cashFlow', 'common']);
  const { showToast } = useToast();
  const mutation = useBulkAssignCashFlowMutation();
  const form = useForm<TBulkAssignFormValues>({
    resolver: zodResolver(bulkAssignFormSchema),
    defaultValues: { choice: '', reason: '' },
  });

  const save = form.handleSubmit(({ choice, reason }) => {
    const input = { ...toIndicatorChoice(choice), items, reason: reason === '' ? null : reason };
    mutation.mutate(input, {
      onSuccess: (result) => {
        showToast(
          composeBulkResult(result, t),
          result.updated.length > 0 ? 'success' : 'destructive',
        );
        onAssigned();
      },
      onError: (error) => {
        if (isForbidden(error)) onForbidden();
      },
    });
  });

  return { form, save, isSaving: mutation.isPending, error: mutation.error };
};
