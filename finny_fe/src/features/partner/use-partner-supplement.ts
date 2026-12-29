import { useState } from 'react';

import { EApiErrorCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { hasErrorCode } from '@/lib';

import { isNewPartnerName, toPartnerSupplementInput } from './format';
import { useUpdatePartnerMutation } from './hooks';
import { getPartnerErrorText, isPartnerOutOfDate } from './partner-error-text';
import { partnerKeys } from './queries';
import { usePartnerToast } from './use-partner-toast';

import type { IPartner } from '@finny/shared';

import type { IPartnerConfirmDialogError } from './components/partner-confirm-dialog';
import type { TPartnerSupplementInput } from './format';
import type { TPartnerFormInput } from './schemas';

/** "Bổ sung thông tin còn thiếu?" (QT-22 c), asked once the name typed is kept for the partner. */
export interface IPartnerSupplementQuestion {
  /** The partner used, as the server answered the name with it: "Bổ sung" sends its version. */
  partner: IPartner;
  /** The name typed on the form. */
  typedName: string;
  /** What "Bổ sung" fills in, worked out when the question opens: never empty. */
  input: TPartnerSupplementInput;
}

interface IPartnerSupplementOptions {
  /** "Bổ sung" saved, or "Bỏ qua" pressed: the user goes on with the partner. */
  onDone: (partner: IPartner) => void;
}

/**
 * The description, by what the question fills in and by whether the name typed is the partner's
 * own name, which is not kept again as another name.
 */
const DESCRIPTION_KEYS = {
  newName: {
    taxCode: 'supplement.description.taxCode',
    address: 'supplement.description.address',
    both: 'supplement.description.both',
  },
  knownName: {
    taxCode: 'supplement.descriptionKnownName.taxCode',
    address: 'supplement.descriptionKnownName.address',
    both: 'supplement.descriptionKnownName.both',
  },
} as const;

const getFilledFields = ({
  taxCode,
  address,
}: TPartnerSupplementInput): keyof (typeof DESCRIPTION_KEYS)['newName'] => {
  if (taxCode === undefined) return 'address';
  return address === undefined ? 'taxCode' : 'both';
};

/**
 * QT-22 c where a partner is added (the form, later "Tạo nhanh" of UC 4.4): once "Dùng đối tác
 * này" kept the name typed, a user who holds the Update cell is asked to fill in the tax code or
 * the address typed that the partner lacks. Anyone else is asked nothing: keeping the name needed
 * only Create (b). The body holds the fields asked and the version the partner came with, nothing
 * else, so the Update cell is all it needs, and a partner saved by someone since is refused
 * ("Hai người sửa cùng lúc").
 */
export const usePartnerSupplement = ({ onDone }: IPartnerSupplementOptions) => {
  const { t } = useTranslation('partner');
  const toast = usePartnerToast();
  const queryClient = useQueryClient();
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const supplement = useUpdatePartnerMutation();
  const [question, setQuestion] = useState<IPartnerSupplementQuestion | null>(null);

  /** Opens the question when the user may fill something in; says whether it did. */
  const ask = (partner: IPartner, typed: TPartnerFormInput): boolean => {
    const input = toPartnerSupplementInput(partner, typed);
    if (!canUpdate || Object.keys(input).length === 0) return false;
    supplement.reset();
    setQuestion({ partner, typedName: typed.name, input });
    return true;
  };

  const finish = (partner: IPartner): void => {
    setQuestion(null);
    onDone(partner);
  };

  /** "Bổ sung". */
  const confirm = (): void => {
    if (!question) return;
    const { partner, input } = question;
    supplement.mutate(
      { id: partner.id, input: { ...input, expectedUpdatedAt: partner.updatedAt } },
      {
        onSuccess: (saved) => {
          toast.showSupplemented(saved, getFilledFields(input));
          finish(saved);
        },
        // The partner may no longer be the version the answer to the name left in the cache:
        // saved by someone since (409), merged, deleted, or filled in by this very request before
        // its time ran out. The partner's page, which "Bỏ qua" opens, reads it again.
        onError: () => {
          void queryClient.invalidateQueries({ queryKey: partnerKeys.detail(partner.id) });
        },
      },
    );
  };

  /**
   * "Bỏ qua", or any other request to close: the question has no "Hủy" to go back to, and the
   * name is kept already. Nothing more is sent.
   */
  const skip = (): void => {
    if (question) finish(question.partner);
  };

  const describeQuestion = ({ partner, typedName, input }: IPartnerSupplementQuestion): string => {
    const nameKey = isNewPartnerName({ name: partner.name, aliases: [] }, typedName)
      ? 'newName'
      : 'knownName';
    return t(DESCRIPTION_KEYS[nameKey][getFilledFields(input)], {
      code: partner.code,
      name: partner.name,
      taxCode: input.taxCode,
      address: input.address,
      typedName,
    });
  };

  const describeError = (error: Error | null): IPartnerConfirmDialogError | null => {
    if (!error || !question) return null;
    const record = t('record.partner', { code: question.partner.code });
    return {
      title: t('supplement.failed'),
      // Not expected: `toPartnerSupplementInput` leaves out a tax code the partner would refuse.
      text: hasErrorCode(error, EApiErrorCode.PartnerTaxCodeInvalid)
        ? t('form.error.taxCodeFormat')
        : getPartnerErrorText(error, { record, command: 'save' }, t),
    };
  };

  return {
    ask,
    question,
    description: question ? describeQuestion(question) : undefined,
    confirm,
    skip,
    isPending: supplement.isPending,
    error: describeError(supplement.error),
    // The same version would be refused again: only the partner's page, read anew, can do it now.
    isConfirmDisabled: isPartnerOutOfDate(supplement.error),
  };
};
