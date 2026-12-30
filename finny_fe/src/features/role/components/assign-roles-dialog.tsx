import { useTranslation } from 'react-i18next';

import { LeaveFormQuestion } from '@/features/approval';
import { ConfirmPasswordDialog, PasswordConfirmationError } from '@/features/auth';
import { useRoleNames } from '@/lib';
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

import { useAssignRolesForm } from '../use-assign-roles-form';
import styles from './company-roles.module.css';
import { DualRoleDialog } from './dual-role-dialog';

import type { ICompanyRoles, IRoleOption, IUserDetail } from '@finny/shared';

import type { IRoleNotice } from '../types';

interface IAssignRolesDialogProps {
  block: ICompanyRoles;
  user: IUserDetail;
  onClose: () => void;
  /** The roles are assigned, this dialog open or left since. */
  onDone: (notice: IRoleNotice) => void;
}

/**
 * "Gán vai trò" at one company (FIN-01 UC 4.9, steps 2 to 4; Figma 739:104866): the nine roles,
 * greyed with why where they cannot be chosen, the hint of step 2, why the choice cannot be saved,
 * then the question of 3d and 3g and the password (QT-03b), each in a dialog of its own. Left with a
 * role chosen, it asks first (mục 6 dòng 19 g).
 */
export const AssignRolesDialog = ({ block, user, onClose, onDone }: IAssignRolesDialogProps) => {
  const { t } = useTranslation('role');
  const { nameOf } = useRoleNames();
  const form = useAssignRolesForm({ block, user, onClose, onDone });

  const renderError = () => {
    if (form.otherError) return <PasswordConfirmationError isForm {...form.otherError} />;
    if (form.errorText === null) return null;
    return (
      <Callout className={styles.wrap} title={form.errorText} tone="destructive">
        {form.isResigned ? t('assign.notSaved') : null}
      </Callout>
    );
  };

  const renderOption = ({ role, name, block: why }: IRoleOption) => (
    <label key={role} className={cn(styles.option, why !== null && styles.optionBlocked)}>
      <Checkbox
        checked={form.isChecked(role, why)}
        disabled={why !== null || form.isSending}
        onChange={() => form.toggle(role)}
      />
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
    <>
      <Dialog open onOpenChange={form.leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={form.submit}>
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
          <DialogFooter className={styles.footer}>
            <Button onClick={form.leaving.requestClose} type="button" variant="outline">
              {t('assign.cancel')}
            </Button>
            <Button disabled={!form.canSave} type="submit">
              {t('assign.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <DualRoleDialog {...form.pairQuestion} />
      <ConfirmPasswordDialog {...form.passwordDialog} />
      <LeaveFormQuestion {...form.leaving.question} />
    </>
  );
};
