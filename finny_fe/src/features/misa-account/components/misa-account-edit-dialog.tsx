import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion, ReadFailure } from '@/features/approval';
import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Lookup,
} from '@mindra-ui';

import { useMisaAccountEdit } from '../use-misa-account-edit';
import styles from './misa-account.module.css';

import type { IMisaAccount } from '@finny/shared';

import type { TMisaAccountSaved } from '../hooks';

interface IMisaAccountEditDialogProps {
  /** The row as it was when "Sửa" was pressed: a change since then refuses the save. */
  row: IMisaAccount;
  onClose: () => void;
  onSaved: TMisaAccountSaved;
}

/**
 * "Sửa" of a row (bước 3; Figma 753:29991): the Finny account, nothing else. "Hủy" or Esc once
 * another was chosen asks first (QT-93 i).
 */
export const MisaAccountEditDialog = ({ row, onClose, onSaved }: IMisaAccountEditDialogProps) => {
  const { t } = useTranslation('misaAccount');
  const edit = useMisaAccountEdit(row, onSaved);
  const [isChoosing, setIsChoosing] = useState(false);
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);
  const { ref, name, value, onBlur, onChange } = edit.field;
  // The closed field shows the account of the row even when the list no longer offers it.
  const isOffered = edit.offered.some((option) => option.value === edit.chosen?.value);
  const options =
    isChoosing || isOffered || !edit.chosen ? edit.offered : [...edit.offered, edit.chosen];

  const handleCancel = (): void => {
    if (edit.isDirty) setIsAskingToLeave(true);
    else onClose();
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={handleCancel}>
        <form noValidate className={styles.dialogForm} onSubmit={edit.submit}>
          <DialogHeader>
            <DialogTitle>{t('dialog.title', { code: row.code })}</DialogTitle>
          </DialogHeader>
          <Field data-invalid={Boolean(edit.fieldError)}>
            <FieldLabel className={styles.required} htmlFor="misa-finny-account">
              {t('dialog.account')}
            </FieldLabel>
            <Lookup
              ref={ref}
              aria-describedby="misa-finny-account-hint"
              aria-invalid={Boolean(edit.fieldError)}
              codeLabel={t('dialog.accountCode')}
              emptyText={t('dialog.noAccount')}
              id="misa-finny-account"
              isLoading={edit.isLoadingChoices}
              loadingText={t('dialog.loading')}
              name={name}
              nameLabel={t('dialog.accountName')}
              onBlur={onBlur}
              onOpenChange={setIsChoosing}
              onValueChange={(next) => onChange(next ?? '')}
              options={options}
              value={value === '' ? null : value}
              onQueryChange={(text) => {
                if (text === '') onChange('');
              }}
            />
            <p className={cn(styles.hint, 'mindra-text-xs-regular')} id="misa-finny-account-hint">
              {t('dialog.hint')}
            </p>
            <FieldError>{edit.fieldError}</FieldError>
          </Field>
          {edit.choicesError ? (
            <ReadFailure
              describeError={edit.describeError}
              error={edit.choicesError}
              onRetry={edit.reloadChoices}
            />
          ) : null}
          {edit.saveError ? <Callout title={edit.saveError} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={handleCancel} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={edit.isSaving} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion
        isOpen={isAskingToLeave}
        onLeave={onClose}
        onStay={() => setIsAskingToLeave(false)}
      />
    </>
  );
};
