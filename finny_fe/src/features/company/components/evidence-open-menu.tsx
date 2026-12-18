import { useTranslation } from 'react-i18next';

import { getErrorTextKey, saveBlob, showBlob } from '@/lib';
import { Button, ChevronDownIcon, Menu, MenuItem, useToast } from '@mindra-ui';

import { useEvidenceFileMutation } from '../hooks';

import type { IDualRoleEvidence } from '@finny/shared';

interface IEvidenceOpenMenuProps {
  companyId: string;
  evidence: IDualRoleEvidence;
}

/**
 * "Mở ▾" of a row of "Tệp căn cứ" (Figma 822:12494): view the file in a new tab or save it, for
 * whoever may view the company (UC 4.6, step 4; QT-36c f). Figma draws the button, not its menu;
 * the two items are the two things step 4 names.
 */
export const EvidenceOpenMenu = ({ companyId, evidence }: IEvidenceOpenMenuProps) => {
  const { t } = useTranslation(['company', 'common']);
  const { showToast } = useToast();
  const { mutate, isPending } = useEvidenceFileMutation();

  const fetchFile = (use: (file: Blob) => void, onFail?: () => void): void =>
    mutate(
      { companyId, evidenceId: evidence.id },
      {
        onSuccess: use,
        onError: (error) => {
          onFail?.();
          showToast(t(getErrorTextKey(error), { ns: 'common' }), 'destructive');
        },
      },
    );

  // The tab opens with the click: one opened once the file is here would be blocked.
  const handleView = (): void => {
    const tab = window.open('', '_blank');
    fetchFile(
      (file) => showBlob(file, evidence.fileName, tab),
      () => tab?.close(),
    );
  };

  const handleSave = (): void => fetchFile((file) => saveBlob(file, evidence.fileName));

  return (
    <Menu
      align="end"
      label={t('evidence.openMenu', { name: evidence.fileName })}
      trigger={
        <Button disabled={isPending} size="sm" variant="link">
          {t('evidence.open')}
          <ChevronDownIcon aria-hidden="true" />
        </Button>
      }
    >
      <MenuItem onSelect={handleView}>{t('evidence.view')}</MenuItem>
      <MenuItem onSelect={handleSave}>{t('evidence.download')}</MenuItem>
    </Menu>
  );
};
