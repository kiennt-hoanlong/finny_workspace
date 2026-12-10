import { useTranslation } from 'react-i18next';

import { Callout, formatVnNumber } from '@mindra-ui';

import { getPartnerImportName } from '../import-format';

import type { IPartnerImport } from '@finny/shared';

/**
 * Exception 3a of UC 4.6 (design 4.6, step 3): the newest import stopped part way. Shown to the
 * user who uploaded it, when they open the page again.
 */
export const PartnerImportFailedCallout = ({ run }: { run: IPartnerImport }) => {
  const { t } = useTranslation('partner');
  const row = formatVnNumber(run.failedAtRowNumber ?? 1, 0);

  return (
    <Callout
      title={t('import.result.failedTitle', { name: getPartnerImportName(run), row })}
      tone="destructive"
    >
      {t('import.result.failedNote', { row })}
    </Callout>
  );
};
