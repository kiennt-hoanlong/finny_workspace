import { useState } from 'react';

import { EApiErrorCode, ERoleOptionBlock, isImmediateNoticeRole } from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { OwnPasswordField, PasswordConfirmationError } from '@/features/auth';
import { hasErrorCode, useFormLeave, useIsLeaveAsked, useRoleNames } from '@/lib';
import {
  Button,
  Callout,
  Checkbox,
  cn,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import {
  findDualRolePair,
  formatRoleDate,
  getErrorMentions,
  hasErrorText,
  joinNames,
} from '../format';
import { useAssignRoles } from '../hooks';
import { assignRolesFormSchema } from '../schemas';
import styles from './company-roles.module.css';
import { DualRoleDialog } from './dual-role-dialog';

import type { ECompanyRole, ICompanyRoles, IRoleOption, IUserDetail } from '@finny/shared';

import type { TAssignRolesForm } from '../schemas';
import type { IAssignRolesVariables, IRoleNotice } from '../types';

interface IAssignRolesDialogProps {
  block: ICompanyRoles;
  user: IUserDetail;
  onClose: () => void;
  /** The roles are assigned, this dialog open or left since. */
  onDone: (notice: IRoleNotice) => void;
}

const EMPTY_FORM: TAssignRolesForm = { roles: [], password: '' };

/**
 * "Gán vai trò" at one company (FIN-01 UC 4.9, steps 2 to 4; Figma 739:104866): the nine roles,
 * greyed with why where they cannot be chosen, the hint of step 2, the caller's password when a
 * role of the seven is chosen (QT-03b), the frame of 3i, and the question of 3d. Left with a role
 * chosen, it asks first (mục 6 dòng 19 g).
 */
export const AssignRolesDialog = ({ block, user, onClose, onDone }: IAssignRolesDialogProps) => {
  const { t } = useTranslation('role');
  const form = useForm<TAssignRolesForm>({
    resolver: zodResolver(assignRolesFormSchema),
    defaultValues: EMPTY_FORM,
  });
  const [roles, password] = useWatch({ control: form.control, name: ['roles', 'password'] });
  const leaving = useFormLeave({ isDirty: roles.length > 0, onClose });
  const [dismissed, setDismissed] = useState<unknown>(null);
  const { nameOf } = useRoleNames();
  const sayRole = (role: ECompanyRole): string => {
    const option = block.options.find((each) => each.role === role);
    return option ? nameOf(role, option.name) : role;
  };
  const assign = useAssignRoles((variables) => {
    onDone({
      tone: 'success',
      text: t('assign.done', {
        roles: joinNames(variables.roles.map(sayRole)),
        name: user.name,
        company: block.companyName,
      }),
      detail: t('assign.doneDetail'),
    });
  });
  const sensitiveRoles = roles.filter(isImmediateNoticeRole);
  const needsPassword = sensitiveRoles.length > 0;
  const deed = t('assign.deed', { roles: joinNames(sensitiveRoles.map(sayRole)) });
  // One question at a time: this one waits for the answer about leaving.
  const isLeaveQuestionShown = useIsLeaveAsked();
  const pair =
    assign.error === dismissed || isLeaveQuestionShown
      ? null
      : findDualRolePair(assign.error, block.options, sayRole);
  const isResigned = hasErrorCode(assign.error, EApiErrorCode.RoleHolderResigned);
  const send = (values: TAssignRolesForm, isDualRoleConfirmed?: boolean): void => {
    const variables: IAssignRolesVariables = {
      userId: user.id,
      companyId: block.companyId,
      roles: values.roles,
      isDualRoleConfirmed,
    };
    assign.submit(variables, needsPassword ? values.password : '');
  };

  const renderError = () => {
    if (isResigned) {
      const [date = '', company = block.companyName] = getErrorMentions(assign.error);
      return (
        <Callout
          className={styles.wrap}
          title={t('assign.resigned', { name: user.name, date: formatRoleDate(date), company })}
          tone="destructive"
        >
          {t('assign.notSaved')}
        </Callout>
      );
    }
    if (!hasErrorText(assign.error)) return null;
    return (
      <PasswordConfirmationError isForm attemptedAt={assign.attemptedAt} error={assign.error} />
    );
  };

  const renderOption = ({ role, name, block: why }: IRoleOption) => (
    <label key={role} className={cn(styles.option, why !== null && styles.optionBlocked)}>
      {why === null ? (
        <Checkbox value={role} {...form.register('roles')} />
      ) : (
        <Checkbox disabled readOnly checked={why === ERoleOptionBlock.Assigned} />
      )}
      <span className={styles.optionText}>
        <span className="mindra-text-sm-medium">{nameOf(role, name)}</span>
        {why === null ? null : (
          <span className={cn(styles.muted, 'mindra-text-xs-regular')}>
            {t(`assign.block.${why}`)}
          </span>
        )}
      </span>
    </label>
  );

  return (
    <Dialog open onOpenChange={leaving.requestClose}>
      <form
        noValidate
        className={styles.dialogForm}
        onSubmit={form.handleSubmit((values) => send(values))}
      >
        <DialogHeader>
          <DialogTitle>{t('assign.title', { company: block.companyName })}</DialogTitle>
          <DialogDescription className={styles.wrap}>
            {t('assign.subtitle', { name: user.name, email: user.email })}
          </DialogDescription>
        </DialogHeader>
        {renderError()}
        <fieldset aria-label={t('assign.roles')} className={styles.options}>
          {block.options.map(renderOption)}
        </fieldset>
        <p className={cn(styles.muted, 'mindra-text-xs-regular')}>{t('assign.hint')}</p>
        {needsPassword ? (
          <OwnPasswordField deed={deed} registration={form.register('password')} />
        ) : null}
        <DialogFooter className={styles.footer}>
          <Button onClick={leaving.requestClose} type="button" variant="outline">
            {t('assign.cancel')}
          </Button>
          <Button
            disabled={assign.isPending || roles.length === 0 || (needsPassword && password === '')}
            type="submit"
          >
            {t('assign.save')}
          </Button>
        </DialogFooter>
      </form>
      <DualRoleDialog
        isPending={assign.isPending}
        onCancel={() => setDismissed(assign.error)}
        onConfirm={() => send(form.getValues(), true)}
        pair={pair}
      />
      <LeaveFormQuestion {...leaving.question} />
    </Dialog>
  );
};
