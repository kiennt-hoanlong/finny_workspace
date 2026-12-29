import { EPartnerKind } from '@finny/shared';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { buttonVariants, cn, Field } from '@mindra-ui';

import styles from './partner-form.module.css';
import choiceStyles from './partner-kind-choice.module.css';

import type { TPartnerFormApi } from '../use-partner-form';

interface IPartnerKindChoiceProps {
  form: TPartnerFormApi;
  /** Prefix of the ids. */
  id: string;
}

/**
 * "Loại đối tác" as design 4.4 draws it: the two kinds side by side as buttons, the chosen one
 * filled. They are radio buttons, so the arrow keys go from one to the other.
 */
export const PartnerKindChoice = ({ form, id }: IPartnerKindChoiceProps) => {
  const { t } = useTranslation('partner');
  const kind = useWatch({ control: form.control, name: 'kind' });
  // An individual may have no tax code: the tax code is checked again with the type.
  const field = form.register('kind', { deps: ['taxCode'] });

  return (
    <Field aria-required aria-labelledby={`${id}-kind`} role="radiogroup">
      <span
        className={cn(styles.groupTitle, styles.required, 'mindra-text-sm-medium')}
        id={`${id}-kind`}
      >
        {t('field.kind')}
      </span>
      <div className={choiceStyles.options}>
        {Object.values(EPartnerKind).map((value) => (
          <label
            key={value}
            className={buttonVariants({
              className: choiceStyles.option,
              size: 'sm',
              variant: value === kind ? 'default' : 'outline',
            })}
          >
            <input className={choiceStyles.radio} type="radio" value={value} {...field} />
            {t(`kind.${value}`)}
          </label>
        ))}
      </div>
    </Field>
  );
};
