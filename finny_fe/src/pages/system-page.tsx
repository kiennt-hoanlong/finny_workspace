import { useId } from 'react';

import { useTranslation } from 'react-i18next';
import { Link, Navigate } from 'react-router';

import { ListSkeleton, PageTitle } from '@/components/common';
import { APP_PATHS, AUDIT_SECTION_ID } from '@/constants';
import {
  RefusedScreen,
  ResignedScreenReport,
  useApprovalParticipation,
  useSystemSections,
  useWasOpen,
} from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { Card, ChevronRightIcon, cn } from '@mindra-ui';

import styles from './system-page.module.css';

import type { ISystemSection, ISystemTile } from '@/constants';

/** Placeholder rows while it is not known where a user without a tile goes. */
const LOADING_ROWS = 2;

const SystemTile = ({ tile }: { tile: ISystemTile & { path: string } }) => {
  const { t } = useTranslation('common');
  const title = t(tile.titleKey);
  const TileIcon = tile.icon;

  return (
    <li className={styles.item}>
      <Card className={styles.tile}>
        <div className={styles.tileHeader}>
          <TileIcon aria-hidden="true" className={styles.tileIcon} />
          <h3 className={cn(styles.tileTitle, 'mindra-text-sm-semibold')}>{title}</h3>
        </div>
        <p className={cn(styles.tileText, 'mindra-text-xs-regular')}>{t(tile.descriptionKey)}</p>
        <Link
          aria-label={t('system.openTile', { title })}
          className={cn(styles.open, 'mindra-text-xs-medium')}
          to={tile.path}
        >
          {t('system.open')}
          <ChevronRightIcon aria-hidden="true" />
        </Link>
      </Card>
    </li>
  );
};

const SystemSection = ({ section }: { section: ISystemSection }) => {
  const { t } = useTranslation('common');
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={cn(styles.sectionTitle, 'mindra-text-base-semibold')} id={titleId}>
          {t(section.titleKey)}
        </h2>
        <span className={cn(styles.count, 'mindra-text-xs-regular')}>
          {t('system.count', { count: section.tiles.length })}
        </span>
      </div>
      <ul className={styles.tiles}>
        {section.tiles.map(({ path, ...tile }) =>
          path === undefined ? null : <SystemTile key={tile.id} tile={{ ...tile, path }} />,
        )}
      </ul>
    </section>
  );
};

/**
 * "Hệ thống tổng quan" (FIN-01 UC 4.12; Figma "Hệ thống — tổng quan"): the way to the
 * administration screens. It only leads on: a tile shows when its screen exists and the user may
 * view its module (QT-33). The figures and status labels of the design need data this page does
 * not have (the spec gives it none), so a tile carries its title, its description and its link.
 */
export const SystemPage = () => {
  const { t } = useTranslation(['common', 'auditLog']);
  const sections = useSystemSections();
  const isApprovalParticipant = useApprovalParticipation();
  const wasOpen = useWasOpen(sections.length > 0);
  const session = useSessionQuery().data;
  const company = session?.activeCompany;
  // FIN-21 UC-02 E1: an administrator is told who reads the log, where its tile would be.
  const hasAuditNote =
    session?.isAdministrator === true && !sections.some(({ id }) => id === AUDIT_SECTION_ID);

  // A CEO or a requester who may view no screen of the overview has one way on: their requests.
  if (sections.length === 0 && isApprovalParticipant) {
    return <Navigate replace to={APP_PATHS.ceoApprovals} />;
  }
  if (sections.length === 0 && isApprovalParticipant === undefined) {
    return <ListSkeleton rows={LOADING_ROWS} />;
  }
  if (sections.length === 0) {
    return (
      <>
        {wasOpen ? null : <ResignedScreenReport />}
        <RefusedScreen />
      </>
    );
  }

  return (
    <div className={styles.page}>
      <PageTitle title={t('system.title')} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('system.title')}</h1>
        {company ? (
          <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>
            {t('system.subtitle', { company: company.name })}
          </p>
        ) : null}
      </header>
      {sections.map((section) => (
        <SystemSection key={section.id} section={section} />
      ))}
      {hasAuditNote ? (
        <p className={cn(styles.note, 'mindra-text-xs-regular')}>{t('auditLog:menuNote')}</p>
      ) : null}
    </div>
  );
};
