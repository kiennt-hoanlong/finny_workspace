import { useMutation, useQueryClient } from '@tanstack/react-query';

import { refreshAfterWrite } from '@/lib';

import { resolvePartnerImportRow } from './api';
import { partnerImportKeys, partnerKeys } from './queries';

import type { QueryKey } from '@tanstack/react-query';

import type { IPartnerImportChoice, IPartnerImportDecided } from './import-pending';

/** What a choice for a row changes here: the row, the counts of its import, and the partners. */
const RESOLVED_KEYS: readonly QueryKey[] = [partnerImportKeys.all, partnerKeys.all];

/**
 * The choice made for a row. It moves the counts of the import and may add a partner, leave one
 * another name and an old code, or make merge suggestions. `onDone` comes last, even once the page
 * was left. A refusal is told at once: a row someone else decided first
 * (`PARTNER_IMPORT_ROW_DECIDED`) leaves the list too, so all is read again meanwhile.
 */
export const useResolvePartnerImportRowMutation = (
  onDone: (decided: IPartnerImportDecided) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ row, input }: IPartnerImportChoice): Promise<IPartnerImportDecided> => ({
      row: await resolvePartnerImportRow({ id: row.id, input }),
      run: row.import,
      action: input.action,
    }),
    onSuccess: async (decided) => {
      await refreshAfterWrite(queryClient, RESOLVED_KEYS);
      onDone(decided);
    },
    onError: () => {
      RESOLVED_KEYS.forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
    },
  });
};
