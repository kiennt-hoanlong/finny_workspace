import { AUDIT_ACTION_NAMES, AUDIT_MODULE_NAMES, AUDIT_OBJECT_TYPE_NAMES } from '@finny/shared';

import auditLog from '@/i18n/locales/vi/audit-log.json';
import role from '@/i18n/locales/vi/role.json';

/**
 * The Excel file the backend writes takes its names from `@finny/shared`, the screen from its
 * locale files (spec v2.51: the same name in both). These fail when one side changes alone.
 */
describe('the Vietnamese names of the codes of an audit line', () => {
  it('are the names the screen gives the actions', () => {
    expect(AUDIT_ACTION_NAMES).toEqual(auditLog.action);
  });

  it('are the names the screen gives the object types', () => {
    expect(AUDIT_OBJECT_TYPE_NAMES).toEqual(auditLog.objectType);
  });

  it('are the names the permission matrix gives the modules', () => {
    expect(role.module).toMatchObject(AUDIT_MODULE_NAMES);
  });
});
