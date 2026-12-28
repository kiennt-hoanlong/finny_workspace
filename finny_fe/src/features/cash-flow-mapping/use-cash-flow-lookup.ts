import { useState } from 'react';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';

import { cashFlowLookupOptions, cashFlowMappingKeys } from './queries';
import { cashFlowLookupFormSchema } from './schemas';

import type { ICashFlowLookupQuery } from '@finny/shared';

import type { ICashFlowLookupFormValues } from './schemas';

const EMPTY_LOOKUP: ICashFlowLookupFormValues = {
  direction: '',
  accountId: '',
  sampleEntryId: '',
};

/**
 * "Thử tra" (4.19 bước 3): "Xem chỉ tiêu" asks, 3a and 3b refuse without a request. The answer
 * shows only while the form still holds what was asked.
 */
export const useCashFlowLookup = () => {
  const queryClient = useQueryClient();
  const [asked, setAsked] = useState<ICashFlowLookupQuery | null>(null);
  const form = useForm<ICashFlowLookupFormValues, unknown, ICashFlowLookupQuery>({
    resolver: zodResolver(cashFlowLookupFormSchema),
    defaultValues: EMPTY_LOOKUP,
    reValidateMode: 'onSubmit',
  });
  const [direction, accountId, sampleEntryId] = useWatch({
    control: form.control,
    name: ['direction', 'accountId', 'sampleEntryId'],
  });
  const isCurrent =
    asked?.direction === direction &&
    asked.accountId === accountId &&
    (asked.sampleEntryId ?? '') === sampleEntryId;
  const query = useQuery(cashFlowLookupOptions(asked));
  const handleSubmit = form.handleSubmit((next) => {
    setAsked(next);
    // The same question again is read again: the mapping may have changed.
    void queryClient.invalidateQueries({ queryKey: cashFlowMappingKeys.lookup(next) });
  });

  return {
    form,
    handleSubmit,
    isPending: query.isFetching,
    error: isCurrent ? query.error : null,
    retry: () => {
      void query.refetch();
    },
    result: isCurrent && !query.isFetching ? query.data : undefined,
  };
};

export type TCashFlowLookupForm = ReturnType<typeof useCashFlowLookup>['form'];
