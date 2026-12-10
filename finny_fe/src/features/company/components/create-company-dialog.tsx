import {
  COMPANY_CODE_MAX_LENGTH,
  COMPANY_CURRENCY,
  COMPANY_NAME_MAX_LENGTH,
  COMPANY_SHORT_NAME_MAX_LENGTH,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { pickDrawnFieldErrors } from '@/lib';
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  SelectOption,
} from '@mindra-ui';

import {
  CREATE_COMPANY_DRAWN_ERRORS,
  EMPTY_CREATE_COMPANY_FORM,
  formatCompanyRef,
} from '../format';
import { useCompanyCreateOptionsQuery, useCreateCompanyMutation } from '../hooks';
import { createCompanyFormSchema } from '../schemas';
import { CompanyDualRoleField } from './company-dual-role-field';
import { CompanyEvidenceDrop } from './company-evidence-drop';
import { CompanySelectField, CompanyTextField } from './company-form-field';
import styles from './company.module.css';

import type { TCreateCompanyFormInput, TCreateCompanyFormValues } from '../schemas';

interface ICreateCompanyDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Lives only while the dialog is open, and what was typed with it. */
const CreateCompanyForm = ({ onClose }: Pick<ICreateCompanyDialogProps, 'onClose'>) => {
  const { t } = useTranslation('company');
  const form = useForm<TCreateCompanyFormValues, unknown, TCreateCompanyFormInput>({
    resolver: zodResolver(createCompanyFormSchema),
    defaultValues: EMPTY_CREATE_COMPANY_FORM,
  });
  const { errors } = form.formState;
  const parents = useCompanyCreateOptionsQuery().data?.parentCompanies ?? [];
  const { mutate, isPending } = useCreateCompanyMutation();
  const isMarked = useWatch({ control: form.control, name: 'isDualRoleAllowed' });
  const errorText = (name: keyof TCreateCompanyFormInput, label: string): string | undefined => {
    const message = errors[name]?.message;
    return message ? t(message, { field: label }) : undefined;
  };

  const handleSave = (input: TCreateCompanyFormInput): void =>
    mutate(input, {
      onSuccess: onClose,
      onError: (failure) =>
        pickDrawnFieldErrors(failure, CREATE_COMPANY_DRAWN_ERRORS).forEach(({ field, key }) =>
          form.setError(field, { type: 'server', message: key }),
        ),
    });

  return (
    <form noValidate className={styles.dialogForm} onSubmit={form.handleSubmit(handleSave)}>
      <DialogHeader>
        <DialogTitle>{t('form.createTitle')}</DialogTitle>
        <DialogDescription>{t('form.createDescription')}</DialogDescription>
      </DialogHeader>
      <div className={styles.formFields}>
        <CompanyTextField
          isRequired
          error={errorText('code', t('form.code'))}
          id="company-code"
          inputProps={{ maxLength: COMPANY_CODE_MAX_LENGTH, ...form.register('code') }}
          label={t('form.code')}
        />
        <CompanyTextField
          id="company-short-name"
          inputProps={{ maxLength: COMPANY_SHORT_NAME_MAX_LENGTH, ...form.register('shortName') }}
          label={t('form.shortName')}
        />
        <CompanyTextField
          isRequired
          isWide
          error={errorText('name', t('form.name'))}
          id="company-name"
          label={t('form.name')}
          inputProps={{
            maxLength: COMPANY_NAME_MAX_LENGTH,
            placeholder: t('form.namePlaceholder'),
            ...form.register('name'),
          }}
        />
        <CompanyTextField
          error={errorText('taxCode', t('form.taxCode'))}
          id="company-tax-code"
          inputProps={form.register('taxCode')}
          label={t('form.taxCode')}
        />
        <CompanyTextField
          id="company-currency"
          inputProps={{ readOnly: true, value: COMPANY_CURRENCY }}
          label={t('form.currency')}
        />
        <CompanySelectField
          isRequired
          id="company-parent"
          label={t('form.parent')}
          selectProps={form.register('parentId')}
        >
          <SelectOption value="" />
          {parents.map((parent) => (
            <SelectOption key={parent.id} value={parent.id}>
              {formatCompanyRef(parent)}
            </SelectOption>
          ))}
        </CompanySelectField>
        <CompanyTextField
          id="company-ownership-ratio"
          inputProps={{ inputMode: 'decimal', ...form.register('ownershipRatio') }}
          label={t('form.ownershipRatio')}
        />
        <CompanyDualRoleField inputProps={form.register('isDualRoleAllowed')} />
        {isMarked ? <CompanyEvidenceDrop error={errorText('isDualRoleAllowed', '')} /> : null}
      </div>
      <DialogFooter className={styles.dialogFooter}>
        <Button onClick={onClose} type="button" variant="outline">
          {t('form.cancel')}
        </Button>
        <Button disabled={isPending} type="submit">
          {t('form.save')}
        </Button>
      </DialogFooter>
    </form>
  );
};

/** "Thêm pháp nhân" (FIN-01 UC 4.6, main flow; Figma 739:96454), over the company list. */
export const CreateCompanyDialog = ({ isOpen, onClose }: ICreateCompanyDialogProps) => (
  <Dialog className={styles.dialog} onOpenChange={onClose} open={isOpen}>
    <CreateCompanyForm onClose={onClose} />
  </Dialog>
);
