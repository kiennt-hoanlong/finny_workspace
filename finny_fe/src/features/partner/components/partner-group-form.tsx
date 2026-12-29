import { useEffect, useId } from 'react';

import {
  normalizePartnerCode,
  PARTNER_GROUP_CODE_MAX_LENGTH,
  PARTNER_GROUP_NAME_MAX_LENGTH,
  PARTNER_TYPED_CODE_PATTERN,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { filterTypedCode } from '@/lib';
import { Button, Callout, cn } from '@mindra-ui';

import { getPartnerGroupErrorText } from '../partner-error-text';
import styles from './partner-group-dialog.module.css';
import { PartnerTextField } from './partner-text-field';

import type { TPartnerGroupRow } from '../use-partner-group-row';

interface IPartnerGroupFormProps {
  groupRow: TPartnerGroupRow;
}

/**
 * The open row of dialog "Nhóm đối tác" (Figma 738:10656): the code, the name, "Hủy" and "Lưu". The
 * code of a saved group never changes (QT-35 b), so its box is locked. The cursor starts in the box
 * to fill in.
 */
export const PartnerGroupForm = ({ groupRow }: IPartnerGroupFormProps) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const id = useId();
  const { form, row, isSaving, error } = groupRow;
  const { register, setFocus, getValues } = form;
  const { errors } = form.formState;
  const isNew = !row?.group;
  const codeBox = register('code');
  const hintId = `${id}-code-hint`;

  useEffect(() => setFocus(isNew ? 'code' : 'name'), [isNew, setFocus]);

  /** Messages of the schema are i18n keys, some of which name the limit or the code taken. */
  const getErrorText = (message: string | undefined, max: number): string | undefined =>
    message ? t(message, { max, code: normalizePartnerCode(getValues('code')) }) : undefined;

  return (
    <form noValidate className={styles.form} onSubmit={groupRow.submit}>
      {error ? (
        <Callout title={t('group.saveFailed')} tone="destructive">
          {getPartnerGroupErrorText(error, 'save', t, tCommon)}
        </Callout>
      ) : null}
      <div className={styles.fields}>
        <PartnerTextField
          isRequired
          aria-describedby={isNew ? hintId : undefined}
          autoComplete="off"
          disabled={!isNew}
          error={getErrorText(errors.code?.message, PARTNER_GROUP_CODE_MAX_LENGTH)}
          fieldClassName={styles.code}
          id={`${id}-code`}
          label={t('group.code')}
          maxLength={PARTNER_GROUP_CODE_MAX_LENGTH}
          {...codeBox}
          onChange={(event) => {
            filterTypedCode(event, PARTNER_TYPED_CODE_PATTERN);
            void codeBox.onChange(event);
          }}
        />
        <PartnerTextField
          isRequired
          autoComplete="off"
          error={getErrorText(errors.name?.message, PARTNER_GROUP_NAME_MAX_LENGTH)}
          fieldClassName={styles.name}
          id={`${id}-name`}
          label={t('group.name')}
          maxLength={PARTNER_GROUP_NAME_MAX_LENGTH}
          {...register('name')}
        />
        <div className={styles.formActions}>
          <Button disabled={isSaving} onClick={groupRow.cancel} type="button" variant="outline">
            {t('form.cancel')}
          </Button>
          <Button disabled={isSaving} type="submit">
            {isSaving ? t('form.saving') : t('form.save')}
          </Button>
        </div>
      </div>
      {isNew ? (
        <p className={cn(styles.hint, 'mindra-text-xs-regular')} id={hintId}>
          {t('group.codeHint', { max: PARTNER_GROUP_CODE_MAX_LENGTH })}
        </p>
      ) : null}
    </form>
  );
};
