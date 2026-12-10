import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { updatePartnerCompanySetting } from './api';
import { partnerCompanySettingListOptions, partnerKeys } from './queries';

/** "Thiết lập theo pháp nhân" of the partner page (UC 4.3 step 2). */
export const usePartnerCompanySettingsQuery = (partnerId: string) =>
  useQuery(partnerCompanySettingListOptions(partnerId));

/**
 * UC 4.7 "Lưu". The rows are read again whether it worked or not: a 409 (the partner merged, the
 * company stopped) or a timeout means the rows on screen are out of date.
 */
export const useUpdatePartnerCompanySettingMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePartnerCompanySetting,
    onSettled: async (_setting, _error, { partnerId }) =>
      queryClient.invalidateQueries({ queryKey: partnerKeys.companySettings(partnerId) }),
  });
};
