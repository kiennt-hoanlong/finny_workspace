import {
  AUDIT_ACTION_SORT_NAMES,
  AUDIT_MODULE_SORT_NAMES,
  AUDIT_OBJECT_TYPE_SORT_NAMES,
} from '@finny/shared';

import auditLog from '@/i18n/locales/vi/audit-log.json';
import role from '@/i18n/locales/vi/role.json';

/**
 * The server sorts the three columns of codes by the name the screen shows (decision D4). The
 * names live twice: these tests fail when one side changes without the other.
 */
describe('the names the server sorts the audit lines by', () => {
  it('are the names the screen gives the actions', () => {
    expect(AUDIT_ACTION_SORT_NAMES).toEqual(auditLog.action);
  });

  it('are the names the screen gives the object types', () => {
    expect(AUDIT_OBJECT_TYPE_SORT_NAMES).toEqual(auditLog.objectType);
  });

  it('are the names the permission matrix gives the modules', () => {
    expect(role.module).toMatchObject(AUDIT_MODULE_SORT_NAMES);
  });
});
