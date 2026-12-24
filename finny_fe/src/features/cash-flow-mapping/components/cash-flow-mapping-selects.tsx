import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

import { composeRefText } from '../cash-flow-mapping-view';
import { DIRECTIONS } from '../search-params';

import type { ICodedRef } from '@finny/shared';
import type { ComponentProps } from 'react';

type TSelectProps = Omit<ComponentProps<typeof Select>, 'children'>;

/** "Chiều" (Bảng 4.19a dòng 1), nothing chosen to start with. */
export const DirectionSelect = (props: TSelectProps) => {
  const { t } = useTranslation('cashFlowMapping');
  return (
    <Select {...props}>
      <SelectOption value="">{t('field.directionPlaceholder')}</SelectOption>
      {DIRECTIONS.map((direction) => (
        <SelectOption key={direction} value={direction}>
          {t(`direction.${direction}`)}
        </SelectOption>
      ))}
    </Select>
  );
};

/** "Nghiệp vụ mẫu" (Bảng 4.19a dòng 3), not required. */
export const SampleEntrySelect = ({
  entries,
  ...props
}: TSelectProps & { entries: readonly ICodedRef[] }) => {
  const { t } = useTranslation('cashFlowMapping');
  return (
    <Select {...props}>
      <SelectOption value="">{t('field.sampleEntryNone')}</SelectOption>
      {entries.map((entry) => (
        <SelectOption key={entry.id} value={entry.id}>
          {composeRefText(entry)}
        </SelectOption>
      ))}
    </Select>
  );
};
