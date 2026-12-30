import { EBooksVersion } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

const VERSIONS = Object.values(EBooksVersion);

interface IBooksVersionSelectProps {
  value: EBooksVersion;
  onVersionChange: (version: EBooksVersion) => void;
  /** For a book that draws the label "Version" next to it; without one, the select names itself. */
  id?: string;
  className?: string;
}

/**
 * "Version" above a book (UC 4.7 bước 14): the original, or the copy the accountants fit to MISA.
 */
export const BooksVersionSelect = ({
  value,
  onVersionChange,
  id,
  className,
}: IBooksVersionSelectProps) => {
  const { t } = useTranslation('journalBook');

  return (
    <Select
      aria-label={id ? undefined : t('version.label')}
      className={className}
      id={id}
      value={value}
      onChange={(event) => {
        const chosen = VERSIONS.find((version) => version === event.target.value);
        if (chosen) onVersionChange(chosen);
      }}
    >
      {VERSIONS.map((version) => (
        <SelectOption key={version} value={version}>
          {t(`version.value.${version}`)}
        </SelectOption>
      ))}
    </Select>
  );
};
