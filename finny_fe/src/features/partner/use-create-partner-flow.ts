import { useState } from 'react';

import { toFindPartnerDuplicatesInput } from './format';
import { useDuplicatePartnerChoice } from './use-duplicate-partner-choice';
import { isPartnerFieldError } from './use-partner-form';
import {
  useCreatePartnerMutation,
  useFindPartnerDuplicatesMutation,
} from './use-partner-form-requests';
import { usePartnerSupplement } from './use-partner-supplement';

import type {
  ICreatePartnerInput,
  IPartner,
  IPartnerWithSavedAlias,
  ISavedPartner,
  TPartnerFormSource,
} from '@finny/shared';

import type { TPartnerFormInput } from './schemas';
import type { IPartnerDuplicates } from './use-duplicate-partner-choice';

interface ICreatePartnerFlowOptions {
  /** Where the partner is added (QT-28). Left out: on the form of the directory. */
  source?: TPartnerFormSource;
  /** The partner is added. Runs even once the form was left: it opens a page only while it shows. */
  onCreated: (partner: ISavedPartner) => void;
  /**
   * "Dùng đối tác này" went through: for who puts the partner somewhere at once, before the
   * question of QT-22 c (UC 4.4 4a).
   */
  onUse?: (partner: IPartner) => void;
  /**
   * "Dùng đối tác này" went through, and so did the question of QT-22 c where it was asked:
   * nothing was created, the user goes on with this partner.
   */
  onUsedExisting: (partner: IPartner) => void;
  /** The backend refused one box of the form, e.g. a code another partner has. */
  onFieldError: (error: Error) => void;
}

/**
 * What "Lưu" does on the "Thêm đối tác" form (design 4.2): first look for the partners the form
 * may duplicate (QT-21), and create only when there is none or the user says the new one is
 * another partner (QT-22).
 */
export const useCreatePartnerFlow = ({
  source,
  onCreated,
  onUse,
  onUsedExisting,
  onFieldError,
}: ICreatePartnerFlowOptions) => {
  const creation = useCreatePartnerMutation(onCreated);
  const search = useFindPartnerDuplicatesMutation();
  // The form as it was when "Lưu" was pressed: what "Không phải, thêm đối tác mới" adds.
  const [checkedInput, setCheckedInput] = useState<TPartnerFormInput | null>(null);

  const create = (input: ICreatePartnerInput): void => {
    creation.mutate(
      { ...input, source },
      {
        onError: (error) => {
          if (isPartnerFieldError(error)) onFieldError(error);
        },
      },
    );
  };

  const duplicates: IPartnerDuplicates | null =
    checkedInput && search.data && search.data.length > 0
      ? { input: checkedInput, suggestions: search.data }
      : null;

  /**
   * "Không phải, thêm đối tác mới": the new partner is none of those offered (QT-22 e, f). Each
   * pair is remembered for an accountant, or waits as a merge suggestion for one. `change`
   * overrides the form: "Vẫn thêm" of QT-22 d adds the partner without the mark of a company of the
   * group.
   */
  const createAnyway = (change?: Pick<TPartnerFormInput, 'internalCompanyId'>): void => {
    if (!duplicates) return;
    search.reset();
    create({
      ...duplicates.input,
      ...change,
      notDuplicateOfIds: duplicates.suggestions.map(({ partner }) => partner.id),
    });
  };

  const supplement = usePartnerSupplement({ onDone: onUsedExisting });

  /**
   * The name typed is kept for the partner used (QT-22 b), and the dialog closes. What the form
   * typed that the partner lacks is asked about first (c): the question keeps what it needs of the
   * form.
   */
  const goOnWithExisting = (partner: IPartnerWithSavedAlias): void => {
    search.reset();
    onUse?.(partner);
    const isAsked = duplicates !== null && supplement.ask(partner, duplicates.input);
    if (!isAsked) onUsedExisting(partner);
  };

  const choice = useDuplicatePartnerChoice({
    duplicates,
    onUsedExisting: goOnWithExisting,
    onCreateNew: createAnyway,
  });

  /** "Lưu": every new partner is looked for first; with no likely duplicate it is created. */
  const save = (input: TPartnerFormInput): void => {
    creation.reset();
    choice.reset();
    setCheckedInput(input);
    search.mutate(toFindPartnerDuplicatesInput(input), {
      onSuccess: (suggestions) => {
        if (suggestions.length === 0) create(input);
      },
    });
  };

  /** "Sửa lại" or Escape: back to the form as it was typed, nothing created (QT-22 a). */
  const dismissDuplicates = (): void => {
    // A question asked over the dialog answers the key itself: the dialog stays under it.
    if (choice.prompt) return;
    search.reset();
    choice.reset();
  };

  // The form shows a refusal of one box, e.g. a taken code, at the box, not as a failed save.
  const saveError = isPartnerFieldError(creation.error) ? null : creation.error;

  return {
    save,
    duplicates,
    dismissDuplicates,
    choice,
    supplement,
    isSaving: search.isPending || creation.isPending,
    error: search.error ?? saveError,
  };
};
