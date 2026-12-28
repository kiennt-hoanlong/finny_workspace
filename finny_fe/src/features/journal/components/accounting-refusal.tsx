import { EPermissionAction } from '@finny/shared';

import { Callout } from '@mindra-ui';

import { useBooksRefusalTitle } from '../use-books-refusal-title';

/**
 * FIN-13 mục 2.1: in the place of what the server refuses to read on a page already open, why.
 * Every screen of the group shows it.
 */
export const AccountingRefusal = () => (
  <Callout title={useBooksRefusalTitle(EPermissionAction.View) ?? ''} tone="destructive" />
);
