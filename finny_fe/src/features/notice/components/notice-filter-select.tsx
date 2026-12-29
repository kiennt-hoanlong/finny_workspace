import { useTranslation } from 'react-i18next';

import { OptionFilter } from '@/features/list-filter';
import { SelectOption } from '@mindra-ui';

/** Value of the option that keeps every notice: a select has no `null`. */
const ALL = '';

export interface INoticeFilterOption {
  value: string;
  text: string;
}

interface INoticeFilterSelectProps {
  /** The name of the filter: what the box shows while it keeps everything. */
  label: string;
  value: string | null;
  /** `undefined` until the server has named them. */
  options: INoticeFilterOption[] | undefined;
  isReading?: boolean;
  className?: string;
  onValueChange: (value: string | null) => void;
}

/** One filter of the list: its name while empty, "<name>: <value>" once chosen. */
export const NoticeFilterSelect = ({
  label,
  value,
  options,
  isReading = false,
  className,
  onValueChange,
}: INoticeFilterSelectProps) => {
  const { t } = useTranslation('notice');
  const composeText = (text: string): string => t('filter.value', { filter: label, value: text });

  return (
    <OptionFilter
      aria-label={label}
      className={className}
      composeText={composeText}
      isReading={isReading}
      offered={options?.map((option) => option.value)}
      onChange={(event) => onValueChange(event.target.value || null)}
      value={value ?? ALL}
    >
      <SelectOption value={ALL}>{label}</SelectOption>
      {options?.map((option) => (
        <SelectOption key={option.value} value={option.value}>
          {composeText(option.text)}
        </SelectOption>
      ))}
    </OptionFilter>
  );
};
