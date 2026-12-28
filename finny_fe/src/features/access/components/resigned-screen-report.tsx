import { EPermissionAction } from '@finny/shared';
import { useLocation, useMatches } from 'react-router';

import { useScreenPermission } from '../hooks';
import { findScreenModule } from '../screen-module';

import type { EAuditModule } from '@finny/shared';

const ScreenReport = ({ module }: { module: EAuditModule }) => {
  useScreenPermission(module, EPermissionAction.View);
  return null;
};

/**
 * Tells the server, once, of the page opened by its address by someone who only has their profile:
 * they resigned everywhere, or hold no role at any company; and of an overview that any of several
 * cells opens, by someone who holds none. They are led away before the page shows, so none of its
 * own reads would be refused and logged (FIN-01 QT-34 h, QT-43.4 e, 5b).
 * Says nothing of a page that needs no cell or does not exist. The answer is a refusal, or that
 * there were too many: either way nothing shows and nothing is sent again.
 */
export const ResignedScreenReport = () => {
  const { pathname } = useLocation();
  const isUnknownPage = useMatches().some(({ params }) => '*' in params);
  const module = isUnknownPage ? null : findScreenModule(pathname);

  return module ? <ScreenReport module={module} /> : null;
};
