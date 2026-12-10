import { useTranslation } from 'react-i18next';

import { Callout } from '@mindra-ui';

import type { EPartnerIdentityField } from '@finny/shared';

interface IPartnerMergeIdentityCalloutProps {
  /** The identity fields that differ between the two partners: at least one. */
  fields: EPartnerIdentityField[];
}

/**
 * Warning 2a and 2b of UC 4.9 (design 4.9, S5): the two partners differ in tax code or ID
 * number, so the merge needs a verification note and is reported as an exception.
 */
export const PartnerMergeIdentityCallout = ({ fields }: IPartnerMergeIdentityCalloutProps) => {
  const { t } = useTranslation('partner');
  const [field] = fields;
  const title =
    fields.length === 1 && field !== undefined
      ? t(`merge.compare.mismatch.${field}`)
      : t('merge.compare.mismatch.BOTH');

  return (
    <Callout title={title} tone="destructive">
      {t('merge.compare.mismatchNote')}
    </Callout>
  );
};
