import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

import { isNewPartnerName } from './format';
import { useAddPartnerAliasMutation, useCreatePartnerMutation } from './hooks';
import { partnerListOptions } from './queries';

import type { IPartner } from '@finny/shared';

import type { TPartnerFormInput } from './schemas';

/** A filled-in form and the partners that already carry its tax code. */
export interface IPartnerDuplicates {
  input: TPartnerFormInput;
  matches: IPartner[];
}

interface ICreatePartnerFlowOptions {
  onCreated: (partner: IPartner) => void;
  /** "Dùng đối tác này" went through: nothing was created, the user goes on with this partner. */
  onUsedExisting: (partner: IPartner) => void;
  /** The backend refused the code: another partner has it. */
  onCodeTaken: () => void;
}

/**
 * What "Lưu" does on the "Thêm đối tác" form (design 4.2): first look for partners with the same
 * tax code, and create only when there is none or the user says the new one is another partner.
 */
export const useCreatePartnerFlow = ({
  onCreated,
  onUsedExisting,
  onCodeTaken,
}: ICreatePartnerFlowOptions) => {
  const queryClient = useQueryClient();
  const creation = useCreatePartnerMutation();
  const aliasAddition = useAddPartnerAliasMutation();
  // A read kept as a mutation: it runs once per click on "Lưu", and its state drives the dialog.
  const check = useMutation({
    mutationFn: async (input: TPartnerFormInput): Promise<IPartnerDuplicates> => {
      if (!input.taxCode) return { input, matches: [] };
      const matches = await queryClient.query({
        ...partnerListOptions({ taxCode: input.taxCode }),
        // Always asks the server: a cached answer may miss a partner added a moment ago.
        staleTime: 0,
        // A merged partner can no longer be used, so it is no suggestion.
        select: ({ items }) => items.filter(({ status }) => status !== EPartnerStatus.Merged),
      });
      return { input, matches };
    },
  });

  const create = (input: TPartnerFormInput): void => {
    creation.mutate(input, {
      onSuccess: onCreated,
      onError: (error) => {
        if (hasErrorCode(error, EApiErrorCode.PartnerCodeTaken)) onCodeTaken();
      },
    });
  };

  const save = (input: TPartnerFormInput): void => {
    creation.reset();
    aliasAddition.reset();
    check.mutate(input, {
      onSuccess: ({ matches }) => {
        if (matches.length === 0) create(input);
      },
    });
  };

  const duplicates = check.data && check.data.matches.length > 0 ? check.data : null;

  /** "Không phải, tạo mới": the user says the partner on the form is another one. */
  const createAnyway = (): void => {
    if (!duplicates) return;
    check.reset();
    create(duplicates.input);
  };

  /**
   * "Dùng đối tác này": nothing is created, and the name typed on the form becomes another name
   * of the partner picked, unless the partner already goes by it.
   */
  const chooseExisting = (partner: IPartner): void => {
    if (!duplicates) return;
    const { name } = duplicates.input;
    if (!isNewPartnerName(partner, name)) {
      onUsedExisting(partner);
      return;
    }
    aliasAddition.mutate({ id: partner.id, input: { name } }, { onSuccess: onUsedExisting });
  };

  /** Escape: back to the form, nothing created. */
  const dismissDuplicates = (): void => {
    check.reset();
    aliasAddition.reset();
  };

  // The form shows a taken code at the code box, not as a failure of the whole save.
  const saveError = hasErrorCode(creation.error, EApiErrorCode.PartnerCodeTaken)
    ? null
    : creation.error;

  return {
    save,
    duplicates,
    createAnyway,
    chooseExisting,
    dismissDuplicates,
    isSaving: check.isPending || creation.isPending,
    isAddingAlias: aliasAddition.isPending,
    error: check.error ?? saveError,
    aliasError: aliasAddition.error,
    /** The partner the last "Dùng đối tác này" was sent for. */
    aliasPartnerId: aliasAddition.variables?.id,
  };
};
