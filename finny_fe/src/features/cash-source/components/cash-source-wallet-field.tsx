import { useId } from 'react';

import { CASH_SOURCE_WALLET_PROVIDER_MAX_LENGTH } from '@finny/shared';
import { useController } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { BankLookup } from '@/features/partner';
import { cn, Field, FieldError, FieldLabel, usePasteCut } from '@mindra-ui';

import styles from './cash-source.module.css';

import type { IBank } from '@finny/shared';

import type { ICashSourceFieldsProps } from '../types-form';

interface ICashSourceWalletFieldProps extends Pick<ICashSourceFieldsProps, 'form' | 'errorOf'> {
  /** The catalogue without "Ngân hàng nước ngoài". */
  banks: IBank[];
  isLoading: boolean;
  isError: boolean;
}

/**
 * "Nhà cung cấp ví" (Bảng 4.16 dòng 5): a bank picked in the catalogue, held in `bankId`, or a
 * name typed, held in `walletProvider`; the lookup empties one as it fills the other.
 */
export const CashSourceWalletField = ({
  form,
  errorOf,
  banks,
  isLoading,
  isError,
}: ICashSourceWalletFieldProps) => {
  const { t } = useTranslation('cashSource');
  const noteId = useId();
  const { isCut, handlePaste, handleChange } = usePasteCut();
  const {
    field: { ref, value: bankId, onChange: onBankChange },
  } = useController({ control: form.control, name: 'bankId' });
  const { field: provider } = useController({ control: form.control, name: 'walletProvider' });
  const errorText = errorOf('bankId') ?? errorOf('walletProvider');

  return (
    <Field data-invalid={Boolean(errorText)}>
      <FieldLabel htmlFor="cash-source-wallet">{t('field.walletProvider')}</FieldLabel>
      <BankLookup
        ref={ref}
        aria-describedby={isCut ? noteId : undefined}
        aria-invalid={Boolean(errorText)}
        banks={banks}
        id="cash-source-wallet"
        isError={isError}
        isLoading={isLoading}
        maxLength={CASH_SOURCE_WALLET_PROVIDER_MAX_LENGTH}
        name={provider.name}
        onBlur={provider.onBlur}
        onPaste={handlePaste}
        onValueChange={(next) => onBankChange(next ?? '')}
        placeholder={t('field.walletProviderPlaceholder')}
        typedText={provider.value}
        value={bankId === '' ? null : bankId}
        onTypedTextChange={(text) => {
          handleChange();
          provider.onChange(text);
        }}
      />
      {isCut ? (
        <p className={cn(styles.cutNote, 'mindra-text-sm-regular')} id={noteId} role="status">
          {t('error.walletCut')}
        </p>
      ) : null}
      <FieldError>{errorText}</FieldError>
    </Field>
  );
};
