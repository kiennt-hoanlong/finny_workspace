import type { EAuditModule } from '@finny/shared';

export type TNavigationLabelKey = 'nav.home' | 'nav.products';

export interface INavigationItem {
  path: string;
  labelKey: TNavigationLabelKey;
  /** The module whose View permission the item needs; an item without one is open to everyone. */
  module?: EAuditModule;
}
