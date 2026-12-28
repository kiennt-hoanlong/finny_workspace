import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { PageTitle } from '@/components/common';
import {
  RefusedScreen,
  ResignedScreenReport,
  useCatalogGroups,
  useWasOpen,
} from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { Card, cn } from '@mindra-ui';

import styles from './catalogs-page.module.css';

import type { ICatalogGroup } from '@/constants';

const CatalogGroup = ({ group }: { group: ICatalogGroup }) => {
  const { t } = useTranslation('common');
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className={styles.group}>
      <h2 className={cn(styles.groupTitle, 'mindra-text-sm-semibold')} id={titleId}>
        {t(group.titleKey)}
      </h2>
      <ul className={styles.entries}>
        {group.entries.map((entry) => (
          <li key={entry.id}>
            <Link className={cn(styles.entry, 'mindra-text-sm-regular')} to={entry.path}>
              {t(entry.labelKey)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

/**
 * "Danh mục" of the side menu (Figma 383:700 "Lối vào Danh mục"): the way to the catalogue
 * screens, by group. An entry shows when its screen exists and the user may view its module; a
 * group left without an entry is hidden (issue #12).
 */
export const CatalogsPage = () => {
  const { t } = useTranslation('common');
  const groups = useCatalogGroups();
  const isSessionRead = useSessionQuery().data !== undefined;
  const wasOpen = useWasOpen(groups.length > 0);

  if (!isSessionRead) return null;
  if (groups.length === 0) {
    return (
      <>
        {wasOpen ? null : <ResignedScreenReport />}
        <RefusedScreen />
      </>
    );
  }

  return (
    <div className={styles.page}>
      <PageTitle title={t('module.catalogs')} />
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('module.catalogs')}</h1>
      <Card className={styles.card}>
        {groups.map((group) => (
          <CatalogGroup key={group.id} group={group} />
        ))}
      </Card>
    </div>
  );
};
