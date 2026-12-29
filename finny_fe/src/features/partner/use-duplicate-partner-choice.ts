import { useState } from 'react';

import {
  EApiErrorCode,
  EAuditModule,
  EPartnerDuplicateSignal,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useWritePermission } from '@/features/access';
import { hasErrorCode, useIsMounted } from '@/lib';

import { useUpdatePartnerMutation } from './hooks';
import { getPartnerErrorText } from './partner-error-text';
import { useAddPartnerAliasMutation } from './use-partner-form-requests';
import { usePartnerToast } from './use-partner-toast';

import type {
  IPartner,
  IPartnerDuplicateCandidate,
  IPartnerDuplicateSuggestion,
  IPartnerWithSavedAlias,
} from '@finny/shared';

import type { IPartnerConfirmDialogError } from './components/partner-confirm-dialog';
import type { TPartnerFormInput } from './schemas';

/** A filled-in form and the partners it may duplicate (QT-21): at least one. */
export interface IPartnerDuplicates {
  input: TPartnerFormInput;
  suggestions: IPartnerDuplicateSuggestion[];
}

/**
 * A question asked over the "Có phải là …?" dialog before it goes on: QT-22 d before "Không phải,
 * thêm đối tác mới", QT-22 g before "Dùng đối tác này". Its texts are `duplicate.<kind>.*`.
 */
export interface IDuplicatePartnerPrompt {
  kind: 'internal' | 'reactivate';
  /** The partner the question names. */
  partner: IPartnerDuplicateCandidate;
}

/** Why "Dùng đối tác này" did not go through, and the partner offered it is about. */
export interface IDuplicatePartnerChoiceError {
  partnerId: string;
  text: string;
}

interface IDuplicatePartnerChoiceOptions {
  /** What the dialog offers; `null` while it is closed. */
  duplicates: IPartnerDuplicates | null;
  /**
   * "Dùng đối tác này" went through: nothing was created, the name typed is kept, and the user was
   * told so. The partner is the one the server answered the name with, so it holds the version the
   * server saved last. Not called once the form was left.
   */
  onUsedExisting: (partner: IPartnerWithSavedAlias) => void;
  /**
   * "Không phải, thêm đối tác mới", once QT-22 d is answered where it asks. `change` holds what
   * that answer takes off the form: the mark of a company of the group.
   */
  onCreateNew: (change?: Pick<TPartnerFormInput, 'internalCompanyId'>) => void;
}

/** QT-22 d: the tax code typed is the one of a company of the group. */
const isInternalTaxCodeMatch = ({ partner, signals }: IPartnerDuplicateSuggestion): boolean =>
  partner.isInternal && signals.includes(EPartnerDuplicateSignal.TaxCode);

/**
 * The answers of the "Có phải là …?" dialog that ask first or take more than one request (QT-22).
 * "Dùng đối tác này" saves the name typed as another name of the partner picked (b), which the
 * Create cell allows, as it allows the form. A partner not in use is used again first, which only
 * the Delete cell may do (g), whether the list showed it so or it was stopped since: the backend
 * keeps no name for it. What the partner lacks is asked after, of the Update cell (c): see
 * `usePartnerSupplement`. "Không phải, thêm đối tác mới" asks first when a company of the group has
 * the tax code (d).
 */
export const useDuplicatePartnerChoice = ({
  duplicates,
  onUsedExisting,
  onCreateNew,
}: IDuplicatePartnerChoiceOptions) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  const canReactivate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Delete);
  const [prompt, setPrompt] = useState<IDuplicatePartnerPrompt | null>(null);
  // QT-22 g for a user without the Delete cell: the partner is not used, and nothing is sent.
  const [blocked, setBlocked] = useState<IPartnerDuplicateCandidate | null>(null);

  const aliasAddition = useAddPartnerAliasMutation((used) => {
    toast.showUsedExisting(used);
    if (!isMounted()) return;
    // The question of "Dùng lại" goes too: nothing stays open under what comes next.
    setPrompt(null);
    onUsedExisting(used);
  });

  /**
   * QT-22 b: the name typed becomes another name of the partner. Sent even for a name the partner
   * goes by, which the backend does not save again: it answers with the partner either way, and
   * that is the version QT-22 c fills in.
   */
  const goOnWith = ({ id }: Pick<IPartner, 'id'>, onError?: (error: Error) => void): void => {
    if (!duplicates) return;
    aliasAddition.mutate({ id, input: { name: duplicates.input.name } }, { onError });
  };
  // "Dùng lại" is one press that takes two requests: the second goes once the first is done, even
  // when the form was left between them.
  const reactivation = useUpdatePartnerMutation((saved) => {
    goOnWith(saved);
  });

  const reset = (): void => {
    setPrompt(null);
    setBlocked(null);
    aliasAddition.reset();
    reactivation.reset();
  };

  const askToReactivate = (partner: IPartnerDuplicateCandidate): void => {
    if (canReactivate) setPrompt({ kind: 'reactivate', partner });
    else setBlocked(partner);
  };

  /** "Dùng đối tác này" on the partner picked. */
  const chooseExisting = ({ partner }: IPartnerDuplicateSuggestion): void => {
    reset();
    if (partner.status === EPartnerStatus.Inactive) {
      askToReactivate(partner);
      return;
    }
    goOnWith(partner, (error) => {
      if (!hasErrorCode(error, EApiErrorCode.PartnerInactive)) return;
      // The question tells it all: the refusal itself is not shown.
      aliasAddition.reset();
      askToReactivate(partner);
    });
  };

  /** "Không phải, thêm đối tác mới". */
  const createNew = (): void => {
    const internal = duplicates?.suggestions.find(isInternalTaxCodeMatch);
    if (!internal) {
      onCreateNew();
      return;
    }
    reset();
    setPrompt({ kind: 'internal', partner: internal.partner });
  };

  /**
   * "Vẫn thêm" of QT-22 d: the new partner is added, not marked as a company of the group, as the
   * question said. Or "Dùng lại" of QT-22 g: the partner is used again, then used.
   */
  const confirmPrompt = (): void => {
    if (prompt?.kind === 'internal') {
      setPrompt(null);
      onCreateNew({ internalCompanyId: null });
      return;
    }
    if (!prompt) return;
    aliasAddition.reset();
    // The body holds the status alone: with any other field the server asks for Update too.
    reactivation.mutate({ id: prompt.partner.id, input: { status: EPartnerStatus.Active } });
  };

  // The question over the dialog holds what its "Dùng lại" sent; the dialog, what it sent itself.
  const promptFailure =
    prompt?.kind === 'reactivate' ? (reactivation.error ?? aliasAddition.error) : null;
  const getExistingError = (): IDuplicatePartnerChoiceError | null => {
    if (blocked) {
      return {
        partnerId: blocked.id,
        text: t('duplicate.reactivate.blocked', { code: blocked.code }),
      };
    }
    const { error, variables } = aliasAddition;
    if (prompt || !error || !variables) return null;
    return { partnerId: variables.id, text: getPartnerErrorText(error, 'use', t, tCommon) };
  };
  const promptError: IPartnerConfirmDialogError | null = promptFailure
    ? {
        title: t('duplicate.useFailed'),
        text: getPartnerErrorText(promptFailure, 'use', t, tCommon),
      }
    : null;

  return {
    chooseExisting,
    createNew,
    reset,
    /** "Dùng đối tác này" is being saved from the dialog itself: it waits for the request. */
    isAddingAlias: prompt === null && aliasAddition.isPending,
    existingError: getExistingError(),
    prompt,
    isPromptPending: prompt !== null && (reactivation.isPending || aliasAddition.isPending),
    promptError,
    confirmPrompt,
    /** The cancel button or Escape: back to the dialog, nothing sent. */
    cancelPrompt: reset,
  };
};
