import { usePermission, useWritePermission } from '../hooks';

import type { EAuditModule, EPermissionAction } from '@finny/shared';
import type { ReactNode } from 'react';

interface ICanProps {
  module: EAuditModule;
  action: EPermissionAction;
  children: ReactNode;
}

/** Renders `children` only for a user who holds the permission at the working company. */
export const Can = ({ module, action, children }: ICanProps) =>
  usePermission(module, action) ? children : null;

/** `Can` for a button that writes: hidden as well while the working company is inactive. */
export const CanWrite = ({ module, action, children }: ICanProps) =>
  useWritePermission(module, action) ? children : null;
