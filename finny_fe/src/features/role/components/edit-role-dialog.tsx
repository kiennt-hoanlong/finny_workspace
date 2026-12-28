import { useId, useState } from 'react';

import { ROLE_DESCRIPTION_MAX_LENGTH, ROLE_NAME_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { useRoleNames } from '@/lib';
import {
  Button,
  Callout,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  LimitedInput,
} from '@mindra-ui';

import { useEditRole } from '../use-edit-role';
import styles from './role-matrix.module.css';

import type { IRoleSummary } from '@finny/shared';

interface IEditRoleDialogProps {
  summary: IRoleSummary;
  onClose: () => void;
  /** Given the name as it was saved. */
  onSaved: (name: string) => void;
}

/**
 * "Sửa vai trò" (FIN-01 UC 4.11, role edit flow; Figma 1475:273241, 1475:273802): the name and the
 * description of Bảng 4.11e, which the design leaves out. "Hủy" and Esc ask first when something was
 * typed (MSG-CHUNG-37); the page asks the same on the way to another one.
 */
export const EditRoleDialog = ({ summary, onClose, onSaved }: IEditRoleDialogProps) => {
  const { t } = useTranslation('role');
  const { nameOf } = useRoleNames();
  const id = useId();
  const form = useEditRole(summary, onSaved);
  const [isAskingToLeave, setIsAskingToLeave] = useState(false);

  const leave = (): void => {
    if (form.isDirty) setIsAskingToLeave(true);
    else onClose();
  };

  const renderField = (field: 'name' | 'description', label: string, maxLength: number) => {
    const error = form.getFieldError(field);
    return (
      <Field data-invalid={Boolean(error)}>
        <FieldLabel className={cn(field === 'name' && styles.required)} htmlFor={`${id}-${field}`}>
          {label}
        </FieldLabel>
        <LimitedInput
          aria-describedby={error ? `${id}-${field}-error` : undefined}
          aria-invalid={Boolean(error)}
          aria-required={field === 'name'}
          cutNote={form.getCutNote(field)}
          id={`${id}-${field}`}
          maxLength={maxLength}
          {...(field === 'name' ? form.registerName() : form.registerDescription())}
        />
        <FieldError id={`${id}-${field}-error`}>{error}</FieldError>
      </Field>
    );
  };

  return (
    <>
      <Dialog open onOpenChange={leave}>
        <form noValidate className={styles.dialogForm} onSubmit={form.submit}>
          <DialogHeader>
            <DialogTitle className={styles.wrap}>
              {t('edit.title', { role: nameOf(summary.role, summary.name) })}
            </DialogTitle>
            <DialogDescription>{t('edit.description')}</DialogDescription>
          </DialogHeader>
          {renderField('name', t('edit.name'), ROLE_NAME_MAX_LENGTH)}
          {renderField('description', t('edit.note'), ROLE_DESCRIPTION_MAX_LENGTH)}
          {form.failureText ? <Callout title={form.failureText} tone="destructive" /> : null}
          <DialogFooter>
            <Button onClick={leave} type="button" variant="outline">
              {t('edit.cancel')}
            </Button>
            <Button aria-busy={form.isSaving} disabled={form.isSaving} type="submit">
              {t('edit.save')}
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
