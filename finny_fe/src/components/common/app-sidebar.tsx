import { useTranslation } from 'react-i18next';
import { Link, matchPath, useLocation } from 'react-router';

import { APP_PATHS, SIDEBAR_MODULES } from '@/constants';
import { Sidebar } from '@mindra-ui';

import type { ISidebarLinkProps, ISidebarSection, TSidebarMode } from '@mindra-ui';

const RouterLink = ({ href, ...props }: ISidebarLinkProps) => <Link to={href} {...props} />;

/** The overview is the root path, so it is current on its own page only; a module on all of its pages. */
const isCurrentModule = (path: string, pathname: string): boolean =>
  matchPath({ path, end: path === APP_PATHS.overview }, pathname) !== null;

interface IAppSidebarProps {
  mode: TSidebarMode;
  /** Shows the panel button; the caller switches `mode`. */
  onToggleMode?: () => void;
  className?: string;
}

/**
 * Side menu of the signed-in app: pinned features (none can be pinned yet, so the hint shows),
 * then the modules of `SIDEBAR_MODULES`, with the module of the current page marked.
 */
export const AppSidebar = ({ mode, onToggleMode, className }: IAppSidebarProps) => {
  const { t } = useTranslation('common');
  const { pathname } = useLocation();

  // FIN-01's permission check will leave out here the modules the user may not open.
  const modules = SIDEBAR_MODULES;
  const sections: ISidebarSection[] = [
    { id: 'pinned', title: t('sidebar.pinned'), items: [], emptyText: t('sidebar.pinnedEmpty') },
    {
      id: 'modules',
      title: t('sidebar.modules'),
      items: modules.map(({ id, labelKey, path, icon }) => ({
        id,
        label: t(labelKey),
        href: path,
        icon,
      })),
    },
  ];
  const currentModule = modules.find(({ path }) => isCurrentModule(path, pathname));

  return (
    <Sidebar
      activeItemId={currentModule?.id}
      aria-label={t('sidebar.label')}
      className={className}
      linkComponent={RouterLink}
      mode={mode}
      onToggleMode={onToggleMode}
      sections={sections}
      toggleModeLabel={t(mode === 'expanded' ? 'sidebar.collapse' : 'sidebar.expand')}
    />
  );
};
