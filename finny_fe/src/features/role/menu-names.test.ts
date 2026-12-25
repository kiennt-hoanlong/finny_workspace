import { MENU_ITEM_NAMES } from '@finny/shared';

import { ADMIN_TABS, CATALOG_GROUPS, SIDEBAR_MODULES } from '@/constants';
import { createI18n } from '@/i18n';

/** The items of the menus, in Vietnamese as the app shows them (FIN-01 UC 4.11, S1b). */
const readMenuNames = (): string[] => {
  const t = createI18n('vi').getFixedT('vi', 'common');
  const labelKeys = [
    ...SIDEBAR_MODULES,
    ...ADMIN_TABS,
    ...CATALOG_GROUPS.flatMap(({ entries }) => entries),
  ].map(({ labelKey }) => labelKey);
  return [...labelKeys, 'auth.profile', 'auth.logout'].map((key) => t(key));
};

describe('MENU_ITEM_NAMES (R28)', () => {
  it('holds every item of the side menu, the tabs, "Danh mục" and the account menu, and no other', () => {
    expect([...MENU_ITEM_NAMES].sort()).toEqual(readMenuNames().sort());
  });
});
