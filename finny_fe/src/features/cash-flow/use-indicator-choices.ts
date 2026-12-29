import { useTranslation } from 'react-i18next';

import { useAccountingLookupsQuery } from '@/features/journal';
import { useKeptRead } from '@/lib';

import { choosableIndicators, EXCLUDED_CHOICE, formatCodedName } from './format';

import type { ICashFlowIndicatorLookup } from '@finny/shared';

/** An option of a select of indicators. */
export interface IIndicatorChoice {
  value: string;
  label: string;
}

const NO_INDICATORS: ICashFlowIndicatorLookup[] = [];

/**
 * What a cash line may be set to (QT-79, chốt 6b D5): the detail lines of B03, then "Không tính".
 * The boxes wait for `read`: a select whose value is not among its options takes another one.
 */
export const useIndicatorChoices = () => {
  const { t } = useTranslation('cashFlow');
  const read = useKeptRead(useAccountingLookupsQuery(), { isKeptWhenRefused: true });
  const indicators = read.data?.cashFlowIndicators ?? NO_INDICATORS;
  const choices: IIndicatorChoice[] = [
    ...choosableIndicators(indicators).map((indicator) => ({
      value: indicator.id,
      label: formatCodedName(indicator),
    })),
    { value: EXCLUDED_CHOICE, label: t('classification.EXCLUDED') },
  ];
  return {
    read,
    choices,
    /** "20" of the sentence of 4b. */
    codeOf: (id: string | null | undefined): string =>
      indicators.find((indicator) => indicator.id === id)?.code ?? '',
  };
};

export type TIndicatorChoices = ReturnType<typeof useIndicatorChoices>;
