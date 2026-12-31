import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice, LeaveFormQuestion } from '@/features/approval';
import { useSessionQuery } from '@/features/auth';
import { getStandingRefusal, useFocusAfterSend, useFormLeave, useKeptRead } from '@/lib';
import {
  Button,
  Callout,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@mindra-ui';

import {
  useCreateProjectMutation,
  useProjectFormOptionsQuery,
  useUpdateProjectMutation,
} from '../hooks';
import { getProjectErrorField } from '../project-form-errors';
import { useProjectErrorText } from '../use-project-error-text';
import { useProjectForm } from '../use-project-form';
import { ProjectFormFields } from './project-form-fields';
import styles from './project.module.css';

import type { IProject, ISaveProjectInput } from '@finny/shared';

import type { IProjectFormValues } from '../schemas';

interface IProjectFormDialogProps {
  /** The project to edit; `null` adds one. */
  project: IProject | null;
  onClose: () => void;
  onSaved: (saved: IProject) => void;
}

/**
 * "Thêm dự án" and "Sửa" (bước 2, 3, luồng sửa; Figma 681:60177). A refusal of the backend stays
 * in the dialog with what was typed (3a, 3b, NFR 7); "Hủy" or Esc after typing asks first (QT-93 i).
 */
export const ProjectFormDialog = ({ project, onClose, onSaved }: IProjectFormDialogProps) => {
  const { t } = useTranslation('project');
  const errorText = useProjectErrorText();
  const companyName = useSessionQuery().data?.activeCompany?.name ?? '';
  const options = useKeptRead(useProjectFormOptionsQuery(), { isKeptWhenRefused: true });
  const form = useProjectForm(project);
  const create = useCreateProjectMutation(onSaved);
  const update = useUpdateProjectMutation(onSaved);
  // What the fields held when Lưu was pressed: a refusal of the backend stays under its field
  // only while the field still holds it.
  const [sentValues, setSentValues] = useState<IProjectFormValues | null>(null);
  const save = project ? update : create;
  const serverField = getProjectErrorField(save.error);
  // Read while rendering, so the form tracks them.
  const { errors, isDirty } = form.formState;

  const refusal = serverField === null ? getStandingRefusal(form.formState, save.error) : null;
  const leaving = useFormLeave({ isDirty, onClose });
  useFocusAfterSend(save.isPending);
  const errorOf = (field: keyof IProjectFormValues): string | undefined => {
    const message = errors[field]?.message;
    // MSG-CHUNG-16 names the box of a date that is no real day.
    if (message) return t(message, { field: t(`field.${field}`) });
    const isUnchanged = sentValues !== null && form.watch(field) === sentValues[field];
    return serverField === field && isUnchanged ? errorText(save.error) : undefined;
  };
  const handleSave = (input: ISaveProjectInput): void => {
    setSentValues(form.getValues());
    // The version the form was opened on: the list may be read again behind it.
    if (project)
      update.mutate({ id: project.id, input: { ...input, expectedUpdatedAt: project.updatedAt } });
    else create.mutate(input);
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>
              {project ? t('dialog.editTitle', { code: project.code }) : t('dialog.addTitle')}
            </DialogTitle>
            <DialogDescription>{t('dialog.addDescription')}</DialogDescription>
          </DialogHeader>
          <div className={styles.dialogBody}>
            <ProjectFormFields
              companyName={companyName}
              errorOf={errorOf}
              form={form}
              options={options.data}
              project={project}
            />
            <ChoiceReadNotice describeError={errorText} reads={[options]} />
            {refusal ? <Callout title={errorText(refusal)} tone="destructive" /> : null}
          </div>
          <DialogFooter>
            <Button onClick={leaving.requestClose} type="button" variant="outline">
              {t('action.cancel')}
            </Button>
            <Button disabled={save.isPending} type="submit">
              {t('action.save')}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <LeaveFormQuestion {...leaving.question} />
    </>
  );
};
