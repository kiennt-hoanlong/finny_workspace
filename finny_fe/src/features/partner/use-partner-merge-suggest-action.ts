import { useState } from 'react';

import { EAuditModule, EPermissionAction, isWalkInPartner } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';

import type { IPartner } from '@finny/shared';

import type { TPartnerDetailAction } from './types';

interface IPartnerMergeSuggestAction {
  /**
   * "Đề xuất gộp" for the title row of the page; none for a user who may not create one, nor for
   * "Khách lẻ", which is not merged (UC 4.3 1c).
   */
  actions: TPartnerDetailAction[];
  /** The dialog of design 4.9 Bước 2 shows. Never without the right to create a suggestion. */
  isDialogOpen: boolean;
  closeDialog: () => void;
}

/**
 * "Đề xuất gộp" on the partner page (design 4.9 Bước 2): the action of the title row, and the
 * dialog it opens. Only a user who may create in FIN-03, in a working company still active, sees
 * it (plan §1.5); none while the session loads. The title row leaves it out for a merged partner.
 */
export const usePartnerMergeSuggestAction = (
  partner: Pick<IPartner, 'source'>,
): IPartnerMergeSuggestAction => {
  const { t } = useTranslation('partner');
  const canCreate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);
  const canSuggest = canCreate && !isWalkInPartner(partner);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  // The right went away with the dialog open (the working company was deactivated, say): the
  // dialog closes, and stays closed if the right comes back.
  if (isDialogOpen && !canSuggest) setIsDialogOpen(false);

  const action: TPartnerDetailAction = {
    id: 'suggest-merge',
    label: t('merge.suggest.open'),
    buttonFrom: 'desktop',
    onSelect: () => {
      setIsDialogOpen(true);
    },
  };

  const closeDialog = (): void => {
    setIsDialogOpen(false);
  };

  return { actions: canSuggest ? [action] : [], isDialogOpen, closeDialog };
};
