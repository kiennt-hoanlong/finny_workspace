import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal } from '@/lib';
import { useToast } from '@mindra-ui';

import { composeBulkResult } from './bulk-result';
import { bulkAssignFormSchema } from './form-schemas';
import { toIndicatorChoice } from './format';
import { useBulkAssignCashFlowMutation } from './hooks';
import { isForbidden } from './use-cash-flow-refusal';

import type { ICashFlowLineView } from '@finny/shared';

import type { TBulkAssignFormValues } from './form-schemas';

interface IBulkAssign {
  /** The rows ticked, as the page shows them now. */
  lines: ICashFlowLineView[];
  /** The toast is up: the box closes and the ticks go. */
  onAssigned: () => void;
  /** The user no longer holds "Ghi sổ": the box gives way to "Không có quyền" (K7). */
  onForbidden: () => void;
}

/**
 * "Gán chỉ tiêu cho các dòng đã chọn" (route 6.4): one indicator for every row ticked. A row that
 * cannot change is left and told, the others still change (UC 4.14, 5a, 5b).
 */
export const useBulkAssign = ({ lines, onAssigned, onForbidden }: IBulkAssign) => {
  const { t } = useTranslation(['cashFlow', 'common']);
  const { showToast } = useToast();
  // As they were ticked: a row someone else changes while the box is open is left as it is (5b).
  const [ticked] = useState(lines);
  const mutation = useBulkAssignCashFlowMutation({
    onDone: (result) => {
      const { title, description } = composeBulkResult(result, t);
      showToast(title, result.updated.length > 0 ? 'success' : 'destructive', description);
      onAssigned();
    },
  });
  const form = useForm<TBulkAssignFormValues>({
    resolver: zodResolver(bulkAssignFormSchema),
    defaultValues: { choice: '', reason: '' },
  });

  const save = form.handleSubmit(({ choice, reason }) => {
    const input = {
      ...toIndicatorChoice(choice),
      items: ticked.map(({ id, version }) => ({ id, version })),
      reason: reason === '' ? null : reason,
    };
    mutation.mutate(input, {
      onError: (error) => {
        if (isForbidden(error)) onForbidden();
      },
    });
  });

  return {
    form,
    save,
    count: ticked.length,
    /** Told before the save (bước 5); a period may also be locked while the box is open. */
    hasLockedLine: [...ticked, ...lines].some(({ period }) => period.isLocked),
    isSaving: mutation.isPending,
    error: getStandingRefusal(form.formState, mutation.error),
  };
};
