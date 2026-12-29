import { EApiErrorCode } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

import { hasErrorCode } from '@/lib';

import { updatePartnerCompanySetting } from './api';
import { toPartnerCompanySettingFormValues } from './company-setting-format';
import { isPartnerRemoved } from './partner-error-text';
import { partnerCompanySettingListOptions, partnerKeys } from './queries';
import { partnerCompanySettingFormSchema } from './schemas';

import type { IPartnerCompanySetting, IPartnerCompanySettingValues } from '@finny/shared';

import type { TPartnerCompanySettingFormValues } from './schemas';

/** "Thiết lập theo pháp nhân" of the partner page (UC 4.3 step 2). */
export const usePartnerCompanySettingsQuery = (partnerId: string) =>
  useQuery(partnerCompanySettingListOptions(partnerId));

/**
 * UC 4.7 "Lưu". The rows are read again whether it worked or not: a 409 (the partner merged, the
 * company stopped) or a timeout means the rows on screen are out of date. A partner merged
 * meanwhile is read again too, so the page shows what it has become. One deleted meanwhile has no
 * rows left to read: its page keeps what it shows, with who deleted it. `onDone` comes last, even
 * once the page was left (`useUpdatePartnerMutation`).
 */
export const useUpdatePartnerCompanySettingMutation = (
  onDone: (saved: IPartnerCompanySetting) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePartnerCompanySetting,
    onError: (error, { partnerId }) => {
      if (hasErrorCode(error, EApiErrorCode.PartnerMerged, EApiErrorCode.NotFound)) {
        void queryClient.invalidateQueries({ queryKey: partnerKeys.detail(partnerId) });
      }
    },
    onSettled: async (saved, error, { partnerId }) => {
      if (isPartnerRemoved(error)) return;
      await queryClient.invalidateQueries({ queryKey: partnerKeys.companySettings(partnerId) });
      if (saved) onDone(saved);
    },
  });
};

/**
 * The form of the dialog "Sửa thiết lập theo pháp nhân" (UC 4.7), filled with what the company
 * saved. A valid form gives all five values, an empty box as `null`: the PUT replaces the whole
 * row, and every value empty brings the company back to the defaults.
 */
export const usePartnerCompanySettingForm = (saved: IPartnerCompanySettingValues | null) =>
  useForm<TPartnerCompanySettingFormValues, unknown, IPartnerCompanySettingValues>({
    resolver: zodResolver(partnerCompanySettingFormSchema),
    defaultValues: toPartnerCompanySettingFormValues(saved),
  });

export type TPartnerCompanySettingFormApi = ReturnType<typeof usePartnerCompanySettingForm>;
