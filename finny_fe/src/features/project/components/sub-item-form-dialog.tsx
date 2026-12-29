import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ChoiceReadNotice, LeaveFormQuestion } from '@/features/approval';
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
  useCreateSubItemMutation,
  useProjectFormOptionsQuery,
  useUpdateSubItemMutation,
} from '../hooks';
import { getSubItemErrorField } from '../project-form-errors';
import { useProjectErrorText } from '../use-project-error-text';
import { useSubItemForm } from '../use-project-form';
import styles from './project.module.css';
import { SubItemFormFields } from './sub-item-form-fields';

import type { IProject, IProjectSubItem, ISaveProjectSubItemInput } from '@finny/shared';

import type { ISubItemFormValues } from '../schemas';

interface ISubItemFormDialogProps {
  project: IProject;
  /** The sub item to edit; `null` adds one. */
  subItem: IProjectSubItem | null;
  onClose: () => void;
  onSaved: (saved: IProjectSubItem) => void;
}

/**
 * "Thêm hạng mục con" and "Sửa" (luồng khai hạng mục con bước 1, 2; Figma 1481:76916). A refusal
 * of the backend (1a to 1h) stays under its field; "Hủy" or Esc after typing asks first (QT-93 i).
 */
export const SubItemFormDialog = ({
  project,
  subItem,
  onClose,
  onSaved,
}: ISubItemFormDialogProps) => {
  const { t } = useTranslation('project');
  const errorText = useProjectErrorText();
  const options = useKeptRead(useProjectFormOptionsQuery(), { isKeptWhenRefused: true });
  const form = useSubItemForm(subItem);
  const create = useCreateSubItemMutation(onSaved);
  const update = useUpdateSubItemMutation(onSaved);
  // What the fields held when Lưu was pressed: a refusal of the backend stays under its field
  // only while the field still holds it.
  const [sentValues, setSentValues] = useState<ISubItemFormValues | null>(null);
  const save = subItem ? update : create;
  const serverField = getSubItemErrorField(save.error);
  // Read while rendering, so the form tracks them.
  const { errors, isDirty } = form.formState;

  const refusal = serverField === null ? getStandingRefusal(form.formState, save.error) : null;
  const leaving = useFormLeave({ isDirty, onClose });
  useFocusAfterSend(save.isPending);
  const errorOf = (field: keyof ISubItemFormValues): string | undefined => {
    const message = errors[field]?.message;
    if (message) return t(message);
    const isUnchanged = sentValues !== null && form.watch(field) === sentValues[field];
    return serverField === field && isUnchanged ? errorText(save.error) : undefined;
  };
  const handleSave = (input: ISaveProjectSubItemInput): void => {
    setSentValues(form.getValues());
    // The version the form was opened on: the project may be read again behind it.
    if (subItem)
      update.mutate({
        projectId: project.id,
        subItemId: subItem.id,
        input: { ...input, expectedUpdatedAt: subItem.updatedAt },
      });
    else create.mutate({ projectId: project.id, input });
  };

  return (
    <>
      <Dialog open className={styles.dialog} onOpenChange={leaving.requestClose}>
        <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
          <DialogHeader>
            <DialogTitle>
              {subItem
                ? t('dialog.editSubItemTitle', { name: subItem.name })
                : t('dialog.addSubItemTitle')}
            </DialogTitle>
            <DialogDescription>{t('dialog.subItemPath', { code: project.code })}</DialogDescription>
          </DialogHeader>
          <div className={styles.dialogBody}>
            <SubItemFormFields
              errorOf={errorOf}
              form={form}
              options={options.data}
              project={project}
              subItem={subItem}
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
