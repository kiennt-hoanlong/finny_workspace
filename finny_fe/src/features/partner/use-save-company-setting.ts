import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';

import { hasErrorCode } from '@/lib';

import { partnerOldBalancesSchema } from './schemas';
import { useUpdatePartnerCompanySettingMutation } from './use-partner-company-settings';

import type { IPartnerCompanySetting, IPartnerOldBalance } from '@finny/shared';

import type { IUpdatePartnerCompanySettingVariables } from './types';

/** UC 4.7 3d: the accounts a save would leave a balance on; none of any other failure. */
const readOldBalances = (error: Error): IPartnerOldBalance[] =>
  hasErrorCode(error, EApiErrorCode.PartnerOldBalanceLeft)
    ? (partnerOldBalancesSchema.safeParse(error.details).data ?? [])
    : [];

/**
 * "Lưu" of the dialog "Sửa thiết lập theo pháp nhân" (UC 4.7). Leaving an account the partner has a
 * balance on is asked about first (3d): "Vẫn lưu" sends the same setting again, "Không" goes back to
 * the dialog with what was typed. `onDone` runs once it is saved.
 */
export const useSaveCompanySetting = (onDone: (saved: IPartnerCompanySetting) => void) => {
  const update = useUpdatePartnerCompanySettingMutation(onDone);
  const [oldBalances, setOldBalances] = useState<IPartnerOldBalance[]>([]);

  const send = (variables: IUpdatePartnerCompanySettingVariables): void =>
    update.mutate(variables, { onError: (error) => setOldBalances(readOldBalances(error)) });

  return {
    save: send,
    isSaving: update.isPending,
    /** Why nothing was saved; the question of 3d is no failure. */
    error: oldBalances.length > 0 ? null : update.error,
    /** What the question names; empty while there is none. It stays while "Vẫn lưu" is sent. */
    oldBalances,
    saveAnyway: (): void => {
      if (!update.variables) return;
      const { input, ...place } = update.variables;
      send({ ...place, input: { ...input, acknowledgeOldBalances: true } });
    },
    keepAccounts: (): void => {
      setOldBalances([]);
      update.reset();
    },
  };
};
