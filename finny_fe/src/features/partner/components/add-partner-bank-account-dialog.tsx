import { useId } from 'react';

import { EApiErrorCode, isForeignBank } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { getStandingRefusal, hasErrorCode } from '@/lib';
import { Callout } from '@mindra-ui';

import { getBankAccountErrorText } from '../bank-account-format';
import { useAccountHolderQuestion } from '../use-account-holder-question';
import {
  submitBankAccountForm,
  useAddPartnerBankAccountForm,
} from '../use-partner-bank-account-form';
import { useBanksQuery, useCreatePartnerBankAccountMutation } from '../use-partner-bank-accounts';
import { usePartnerToast } from '../use-partner-toast';
import { AccountHolderQuestion } from './account-holder-question';
import { BankAccountBankFields } from './bank-account-bank-fields';
import { BankAccountCeoNotice } from './bank-account-ceo-notice';
import { PartnerBankAccountDetailFields } from './partner-bank-account-detail-fields';
import { PartnerFormDialogFrame } from './partner-form-dialog-frame';

import type { IPartner } from '@finny/shared';

import type { TPartnerBankAccountFormInput } from '../schemas';
import type { TDefaultAccountLock } from '../types';

interface IAddPartnerBankAccountDialogProps {
  partner: Pick<IPartner, 'id' | 'name' | 'aliases' | 'isForeign'>;
  /** Why the account will be the default whatever the user ticks, as the dialog opened. */
  defaultLock?: TDefaultAccountLock;
  onClose: () => void;
  /** Once the account is among those of the partner. */
  onAdded: () => void;
}

/** Error of what tells an account when the partner has that account already: red, no text. */
const TAKEN = 'taken';

interface ISaveNoticeProps {
  isTaken: boolean;
  error: Error | null;
  /** The account was to take the flag from the default one. */
  wasToBeDefault: boolean;
}

/** Callout above the fields: the account the partner already has, or why the save failed. */
const SaveNotice = ({ isTaken, error, wasToBeDefault }: ISaveNoticeProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');

  if (isTaken) {
    return (
      <Callout title={t('bank.takenTitle')} tone="destructive">
        {t('bank.takenDescription')}
      </Callout>
    );
  }
  // Once the bank or the number changes, the 409 has nothing more to say.
  if (!error || hasErrorCode(error, EApiErrorCode.PartnerBankAccountTaken)) return null;
  return (
    <Callout title={t('bank.saveFailed')} tone="destructive">
      {getBankAccountErrorText(error, 'save', t, tCommon, wasToBeDefault ? 'save' : undefined)}
    </Callout>
  );
};

/** Dialog "Thêm tài khoản" of design 4.5 (P0-T17-S1, P0-T17-S2). */
export const AddPartnerBankAccountDialog = ({
  partner,
  defaultLock,
  onClose,
  onAdded,
}: IAddPartnerBankAccountDialogProps) => {
  const { t } = useTranslation('partner');
  const toast = usePartnerToast();
  const id = useId();
  const { data: banks } = useBanksQuery();
  const create = useCreatePartnerBankAccountMutation((account) => {
    onClose();
    onAdded();
    toast.showBankAccountDone('added', account);
  });
  const isDefaultAnyway = defaultLock !== undefined;
  const form = useAddPartnerBankAccountForm({
    isDefault: isDefaultAnyway,
    foreignBankId: banks?.find(isForeignBank)?.id,
  });
  const { register, setError, formState } = form;
  const { errors, isDirty } = formState;

  const holder = useAccountHolderQuestion(partner, (input: TPartnerBankAccountFormInput) => {
    create.mutate(
      // Locked, the box only shows what the backend does anyway (QT-07 b, e), from its own data.
      // Asking for the flag would take it from an account that got it meanwhile elsewhere, which
      // the list behind the dialog may not show yet.
      { partnerId: partner.id, input: isDefaultAnyway ? { ...input, isDefault: false } : input },
      {
        onError: (error) => {
          if (!hasErrorCode(error, EApiErrorCode.PartnerBankAccountTaken)) return;
          setError('bankId', { type: TAKEN });
          // Every foreign bank is the same row of the catalogue: its code tells it (QT-08).
          if (input.foreignBank) setError('swiftCode', { type: TAKEN });
          setError('accountNo', { type: TAKEN }, { shouldFocus: true });
        },
      },
    );
  });

  const getErrorText = (message?: string): string | undefined => (message ? t(message) : undefined);
  const isTaken = [errors.bankId, errors.swiftCode, errors.accountNo].some(
    (error) => error?.type === TAKEN,
  );

  return (
    <>
      <PartnerFormDialogFrame
        description={t('bank.addDescription')}
        isDirty={isDirty}
        isSaving={create.isPending}
        onClose={onClose}
        onSubmit={submitBankAccountForm(form, holder.save)}
        title={t('bank.addTitle')}
        notice={
          <SaveNotice
            error={getStandingRefusal(formState, create.error)}
            isTaken={isTaken}
            wasToBeDefault={create.variables?.input.isDefault === true}
          />
        }
      >
        <BankAccountCeoNotice partnerId={partner.id} />
        <BankAccountBankFields form={form} id={id} isForeignPartner={partner.isForeign} />
        <PartnerBankAccountDetailFields
          branch={register('branch')}
          branchError={getErrorText(errors.branch?.message)}
          defaultLock={defaultLock}
          holder={register('accountHolder')}
          holderError={getErrorText(errors.accountHolder?.message)}
          id={id}
          isDefault={register('isDefault')}
        />
      </PartnerFormDialogFrame>
      <AccountHolderQuestion {...holder.question} />
    </>
  );
};
