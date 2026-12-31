import { useTranslation } from 'react-i18next';

/**
 * The names the screen gives the codes of a line. A code the locale files do not know yet (a new
 * action of another release) shows as it is stored.
 */
export const useAuditLabels = () => {
  const { t } = useTranslation(['auditLog', 'role']);
  return {
    actionName: (action: string): string =>
      t(`auditLog:action.${action}`, { defaultValue: action }),
    /** The name the permission matrix gives the module (decided by the owner, 31/12/2026). */
    moduleName: (module: string | null): string =>
      module === null ? '' : t(`role:module.${module}`, { defaultValue: module }),
    objectTypeName: (objectType: string): string =>
      t(`auditLog:objectType.${objectType}`, { defaultValue: objectType }),
    sourceName: (source: string): string =>
      t(`auditLog:source.${source}`, { defaultValue: source }),
  };
};
