import {
  EApiErrorCode,
  EProductStatus,
  PRODUCT_NAME_MAX_LENGTH,
  PRODUCT_NAME_MIN_LENGTH,
} from '@finny/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { getErrorTextKey, hasErrorCode, useUnsavedChanges } from '@/lib';
import {
  Button,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Select,
  SelectOption,
} from '@mindra-ui';

import { useCreateProductMutation } from '../hooks';
import { createProductSchema } from '../schemas';
import styles from './create-product-form.module.css';

import type { IProduct } from '@finny/shared';

import type { TCreateProductInput } from '../schemas';

export const CreateProductForm = () => {
  const { t } = useTranslation(['product', 'common']);
  const navigate = useNavigate();
  const { mutate, isPending, error } = useCreateProductMutation();
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<TCreateProductInput>({
    resolver: zodResolver(createProductSchema),
    defaultValues: { name: '', price: 0, status: EProductStatus.Draft },
  });

  useUnsavedChanges(isDirty);

  const handleCreateProduct = (values: TCreateProductInput): void => {
    mutate(values, {
      onSuccess: (product: IProduct) => {
        void navigate(`/products/${product.id}`);
      },
    });
  };

  const getErrorText = (message?: string): string =>
    message ? t(message, { ns: 'common', count: PRODUCT_NAME_MIN_LENGTH }) : '';

  return (
    <form noValidate className={styles.form} onSubmit={handleSubmit(handleCreateProduct)}>
      <FieldGroup>
        <Field data-invalid={Boolean(errors.name)}>
          <FieldLabel htmlFor="product-name">{t('form.name')}</FieldLabel>
          <Input
            aria-invalid={Boolean(errors.name)}
            id="product-name"
            maxLength={PRODUCT_NAME_MAX_LENGTH}
            {...register('name')}
          />
          {errors.name ? <FieldError>{getErrorText(errors.name.message)}</FieldError> : null}
        </Field>
        <Field data-invalid={Boolean(errors.price)}>
          <FieldLabel htmlFor="product-price">{t('form.price')}</FieldLabel>
          <Input
            aria-invalid={Boolean(errors.price)}
            id="product-price"
            step="0.01"
            type="number"
            {...register('price', { valueAsNumber: true })}
          />
          {errors.price ? <FieldError>{getErrorText(errors.price.message)}</FieldError> : null}
        </Field>
        <Field>
          <FieldLabel htmlFor="product-status">{t('form.status')}</FieldLabel>
          <Select id="product-status" {...register('status')}>
            {Object.values(EProductStatus).map((status) => (
              <SelectOption key={status} value={status}>
                {t(`status.${status}`)}
              </SelectOption>
            ))}
          </Select>
        </Field>
        {error ? (
          <FieldError>
            {hasErrorCode(error, EApiErrorCode.Forbidden)
              ? t('form.forbidden')
              : t(getErrorTextKey(error), { ns: 'common' })}
          </FieldError>
        ) : null}
        <Button disabled={isPending} type="submit">
          {isPending ? t('form.submitting') : t('form.submit')}
        </Button>
      </FieldGroup>
    </form>
  );
};
