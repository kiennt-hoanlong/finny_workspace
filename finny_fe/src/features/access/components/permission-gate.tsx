import { useScreenPermission } from '../hooks';
import { RefusedScreen } from './refused-screen';

import type { EAuditModule, EPermissionAction } from '@finny/shared';
import type { ReactNode } from 'react';

import type { IRefusalLink } from '@/features/auth';

interface IPermissionGateProps {
  module: EAuditModule;
  action: EPermissionAction;
  /** Why, for a module with a sentence of its own; the common sentence without it. */
  refusalTitle?: string;
  /** A way on under that sentence; give the same object at each render. */
  refusalLink?: IRefusalLink;
  /** Around a page that is a form; told by the cell, unless a gate inside asks for another one. */
  isFormPage?: boolean;
  /** Something else than the cell lets this user in; the server must know the same rule. */
  isOpenWithoutCell?: boolean;
  children: ReactNode;
}

/**
 * FIN-01 NFR 11: a page that needs one cell. Without it the user is led to the home page and told why,
 * the page's own reads never start, and the server logs one rejected access to the address opened.
 * What reads for the page goes inside, in a component of its own.
 */
export const PermissionGate = ({
  module,
  action,
  refusalTitle,
  refusalLink,
  isFormPage,
  isOpenWithoutCell,
  children,
}: IPermissionGateProps) => {
  const isAllowed = useScreenPermission(module, action, isFormPage, isOpenWithoutCell);
  if (isAllowed === undefined) return null;
  return isAllowed ? children : <RefusedScreen link={refusalLink} title={refusalTitle} />;
};
