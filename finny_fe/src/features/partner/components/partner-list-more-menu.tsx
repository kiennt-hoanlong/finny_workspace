import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { IconButton, Menu, MenuItem, MoreHorizontalIcon } from '@mindra-ui';

/**
 * "…" button of the title row on a phone (Figma 191:1093). It holds "Nhập từ Excel", which the
 * row has no room for.
 */
export const PartnerListMoreMenu = () => {
  const { t } = useTranslation('partner');
  const navigate = useNavigate();

  const handleImport = (): void => {
    void navigate('/partners/import');
  };

  return (
    <Menu
      align="end"
      trigger={
        <IconButton aria-label={t('list.more')} variant="outline">
          <MoreHorizontalIcon />
        </IconButton>
      }
    >
      <MenuItem onSelect={handleImport}>{t('list.import')}</MenuItem>
    </Menu>
  );
};
