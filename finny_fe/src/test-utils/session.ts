import { composePermissionCode, EAuditModule, EPermissionAction } from '@finny/shared';
import { http, HttpResponse } from 'msw';

import { hoanLongFixture, sessionUserFixture } from './msw/fixtures';
import { server } from './msw/server';

import type { IWorkingCompany, TPermissionCode } from '@finny/shared';

/** Cells of FIN-03 in the permission matrix: View, which every other action needs, and `actions`. */
export const fin03Cells = (...actions: EPermissionAction[]): TPermissionCode[] =>
  [EPermissionAction.View, ...actions].map((action) =>
    composePermissionCode(EAuditModule.Fin03, action),
  );

/**
 * Signs the test user in with `permissions` at `activeCompany`. The default session holds no
 * cell, so a control hidden by cell shows only after this, once the session has loaded: look it
 * up with `findBy…`.
 */
export const signInWith = (
  permissions: TPermissionCode[],
  activeCompany: IWorkingCompany = hoanLongFixture,
): void => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, permissions, activeCompany }),
    ),
  );
};
