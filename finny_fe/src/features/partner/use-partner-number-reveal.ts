import { EAuditModule, EPartnerKind, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { getNoSaveErrorText } from '@/lib';
import { useToast } from '@mindra-ui';

import { useRevealPartnerNumbersMutation } from './hooks';
import { getPartnerErrorText } from './partner-error-text';

import type { IPartner, IPartnerRevealedNumbers } from '@finny/shared';

/** The numbers of a person as a page shows them, and what "Hiện" and "Ẩn" beside them do. */
export interface IPartnerNumberReveal {
  /** The numbers come masked, and this user may see them in full. */
  canReveal: boolean;
  /** The numbers in full; `null` while they are masked. */
  shown: IPartnerRevealedNumbers | null;
  isPending: boolean;
  toggle: () => void;
  /** Masks them again, as saving a form of the page does (QT-34 c). */
  hide: () => void;
}

/**
 * "Hiện" (QT-34 b), for the Update cell: one press shows every number of a person, as the log
 * counts it, and "Ẩn" masks them again. The page that asked holds them, never the query cache, so
 * leaving or reloading it masks them. So does a save of the partner: what was asked for before it
 * may be the old number.
 */
export const usePartnerNumberReveal = ({
  id,
  kind,
  updatedAt,
}: Pick<IPartner, 'id' | 'kind' | 'updatedAt'>): IPartnerNumberReveal => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const { showToast } = useToast();
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const { data, variables, mutate, reset, isPending } = useRevealPartnerNumbersMutation();
  const canReveal = kind === EPartnerKind.Individual && canUpdate;
  const isAskedNow = data !== undefined && variables.updatedAt === updatedAt;
  const shown = canReveal && isAskedNow ? data : null;

  const describeError = (error: unknown): string =>
    getPartnerErrorText(error, 'change', t, tCommon);
  const show = (): void =>
    mutate(
      { id, updatedAt },
      {
        onError: (error) =>
          showToast(getNoSaveErrorText(error, tCommon, describeError), 'destructive'),
      },
    );

  return {
    canReveal,
    shown,
    isPending,
    toggle: shown ? reset : show,
    hide: reset,
  };
};
