import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { BellIcon, MenuItem } from '@mindra-ui';

import { LARK_LINK_PATH } from '../config';

/** "Liên kết tài khoản Lark" of the account menu (FIN-04 UC-03, step 1). */
export const LarkLinkMenuItem = () => {
  const { t } = useTranslation('larkLink');
  const navigate = useNavigate();

  return (
    <MenuItem
      icon={<BellIcon />}
      onSelect={() => {
        void navigate(LARK_LINK_PATH);
      }}
    >
      {t('title')}
    </MenuItem>
  );
};
