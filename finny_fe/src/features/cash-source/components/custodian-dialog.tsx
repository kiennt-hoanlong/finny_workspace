import { useState } from 'react';

import { EApprovalRequestKind } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion, ReadFailure } from '@/features/approval';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Select,
  SelectOption,
} from '@mindra-ui';

import { useCashSourceOptionsQuery } from '../hooks';
import { custodianFormSchema } from '../schemas';
import { useCashSourceErrorText } from '../use-cash-source-error-text';
import { CashSourceRequestSend } from './cash-source-request-send';
import styles from './cash-source.module.css';
import { ReadOnlyField } from './read-only-field';

import type { ICashSource, ICashSourceSaved } from '@finny/shared';

import type { TCustodianFormValues } from '../schemas';

interface ICustodianDialogProps {
  source: ICashSource;
  onClose: () => void;
  onSent: (saved: ICashSourceSaved) => void;
}

/**
 * "Đổi người giữ quỹ" (luồng sửa bước 2, issue #24 phần 7): the source, who keeps it now, and the
 * eligible users to choose from (QT-80). "Lưu" opens the send dialog; 2a and issue #25 câu 6 come
 * back in it.
 */
export const CustodianDialog = ({ source, onClose, onSent }: ICustodianDialogProps) => {
  const { t } = useTranslation('cashSource');
  const errorText = useCashSourceErrorText();
  const options = useCashSourceOptionsQuery();
  const [chosen, setChosen] = useState<string | null>(null);
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);
  const { register, handleSubmit, formState } = useForm<TCustodianFormValues>({
    resolver: zodResolver(custodianFormSchema),
    defaultValues: { custodianUserId: '' },
  });
  const message = formState.errors.custodianUserId?.message;

  const handleCancel = (): void => {
    if (formState.isDirty) setIsAskingToLeave(true);
    else onClose();
  };

  return (
    <>
      <Dialog open className={styles.smallDialog} onOpenChange={handleCancel}>
        <form
          noValidate
          className={styles.dialogForm}
          onSubmit={handleSubmit(({ custodianUserId }) => setChosen(custodianUserId))}
        >
          <DialogHeader>
            <DialogTitle>{t('dialog.custodianTitle')}</DialogTitle>
            <DialogDescription>
              {t('sourceLabel', { code: source.code, name: source.name })}
            </DialogDescription>
          </DialogHeader>
          <ReadOnlyField
            id="custodian-current"
            label={t('field.currentCustodian')}
            value={source.custodian.fullName}
          />
          <Field data-invalid={Boolean(message)}>
            <FieldLabel className={styles.required} htmlFor="custodian-next">
              {t('field.newCustodian')}
            </FieldLabel>
            <Select id="custodian-next" {...register('custodianUserId')}>
              <SelectOption value="">{t('form.noCustodian')}</SelectOption>
              {(options.data?.custodians ?? []).map(({ id, fullName }) => (
                <SelectOption key={id} value={id}>
                  {fullName}
                </SelectOption>
              ))}
            </Select>
            <FieldError>{message ? t(message) : undefined}</FieldError>
          </Field>
          {options.error ? (
            <ReadFailure
              describeError={errorText}
              error={options.error}
              onRetry={() => {
                void options.refetch();
              }}
            />
          ) : null}
          <DialogFooter>
            <Button onClick={handleCancel} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button type="submit">{t('action.save')}</Button>
          </DialogFooter>
        </form>
      </Dialog>
      {chosen ? (
        <CashSourceRequestSend
          custodianUserId={chosen}
          kind={EApprovalRequestKind.CashSourceCustodianChange}
          onCancel={() => setChosen(null)}
          onSent={onSent}
          source={source}
        />
      ) : null}
      <LeaveFormQuestion
        isOpen={isAskingToLeave}
        onLeave={onClose}
        onStay={() => setIsAskingToLeave(false)}
      />
    </>
  );
};
