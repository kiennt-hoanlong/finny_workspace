import { useState } from 'react';

import { EAuditRecordAccess } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { AuditRecordHistoryDialog } from '@/features/record-history';
import { formatVnDateTimeSeconds, useKeptRead } from '@/lib';
import { Button, Callout, Card, cn, Tooltip } from '@mindra-ui';

import { useAuditLogQuery } from '../hooks';
import { getRecordPath } from '../record-paths';
import { useAuditLabels } from '../use-audit-labels';
import { useRecordHistoryFormat } from '../use-record-history-format';
import styles from './audit-log.module.css';
import { AuditValueTable } from './audit-value-table';

import type { IAuditLogDetail } from '@finny/shared';

import type { IAuditLogListProps } from '../types';

interface IAuditLogDetailProps extends IAuditLogListProps {
  seq: number;
}

/** "Mở bản ghi" (UC-02 step 6): a link, a dimmed button that says why (A3), or nothing. */
const OpenRecord = ({ line }: { line: IAuditLogDetail }) => {
  const { t } = useTranslation('auditLog');
  const navigate = useNavigate();
  const path = getRecordPath(line.objectType, line.objectId);

  if (line.recordAccess === EAuditRecordAccess.Forbidden) {
    return (
      <Tooltip isWrapped content={t('detail.openRecordForbidden')}>
        <Button aria-disabled="true">{t('detail.openRecord')}</Button>
      </Tooltip>
    );
  }
  if (line.recordAccess !== EAuditRecordAccess.Open || path === null) return null;
  return (
    <Button
      onClick={() => {
        void navigate(path);
      }}
    >
      {t('detail.openRecord')}
    </Button>
  );
};

/**
 * "Xem lịch sử bản ghi" (UC-02 step 6): every change of the record of the line, in a frame at the
 * right of the screen. A deleted record still has it (A4); a line about no record has none.
 */
const RecordHistory = ({ line }: { line: IAuditLogDetail & { objectId: string } }) => {
  const { t } = useTranslation('common');
  const [isShown, setIsShown] = useState(false);
  const formatEntry = useRecordHistoryFormat(line.objectType);

  return (
    <>
      <Button onClick={() => setIsShown(true)} variant="outline">
        {t('history.open')}
      </Button>
      <AuditRecordHistoryDialog
        formatEntry={formatEntry}
        label={line.objectLabel}
        onClose={() => setIsShown(false)}
        target={isShown ? { objectType: line.objectType, objectId: line.objectId } : null}
      />
    </>
  );
};

const hasRecord = (line: IAuditLogDetail): line is IAuditLogDetail & { objectId: string } =>
  line.objectId !== null;

/**
 * The details of one line, under the list (UC-02 step 5; Figma 1667:211141): everything the line
 * holds but its hash, then the comparison table, or the sentence that stands for it when the
 * viewer may not see the values (E5). Nothing here changes the line (QT-06).
 */
export const AuditLogDetail = ({ seq, loading, renderError }: IAuditLogDetailProps) => {
  const { t } = useTranslation(['auditLog', 'common']);
  const { actionName, moduleName, objectTypeName, sourceName } = useAuditLabels();
  const { data: line, failure } = useKeptRead(useAuditLogQuery(seq));
  const titleId = 'audit-detail-title';

  if (failure) return renderError(failure);
  if (!line) return loading;

  const fields: [string, string | null][] = [
    [t('detail.seq'), String(line.seq)],
    [t('column.action'), actionName(line.action)],
    [t('column.module'), moduleName(line.module)],
    [t('column.objectType'), objectTypeName(line.objectType)],
    [t('column.subject'), line.objectLabel],
    [t('column.company'), line.companyName ?? t('shared')],
    [t('column.actor'), line.actorName ?? t('common:history.system')],
    [t('column.occurredAt'), formatVnDateTimeSeconds(new Date(line.occurredAt))],
    [t('detail.source'), sourceName(line.source)],
    [t('detail.ip'), line.ip],
    [t('detail.userAgent'), line.userAgent],
    [t('detail.traceId'), line.traceId],
  ];
  if (line.relatedCompanyNames.length > 0) {
    fields.push([t('detail.relatedCompanies'), line.relatedCompanyNames.join(', ')]);
  }

  return (
    <>
      <Card aria-labelledby={titleId} className={styles.detailCard} role="region">
        <div className={styles.cardHeader}>
          <h2 className={cn(styles.cardHeading, 'mindra-text-base-semibold')} id={titleId}>
            {t('detail.title')}
          </h2>
          <p className={cn(styles.cardNote, 'mindra-text-sm-regular')}>{t('detail.readOnly')}</p>
        </div>
        <dl className={styles.detailFields}>
          {fields.map(([label, value]) => (
            <div key={label} className={styles.detailField}>
              <dt className="mindra-text-sm-regular">{label}</dt>
              <dd className="mindra-text-sm-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {line.recordAccess === EAuditRecordAccess.Deleted ? (
          <p className={cn(styles.muted, 'mindra-text-sm-regular')}>{t('detail.recordDeleted')}</p>
        ) : null}
        <div className={styles.detailActions}>
          {hasRecord(line) ? <RecordHistory line={line} /> : null}
          <OpenRecord line={line} />
        </div>
      </Card>
      {line.areValuesHidden ? <Callout title={t('detail.valuesHidden')} tone="info" /> : null}
      {line.values ? <AuditValueTable rows={line.values} /> : null}
    </>
  );
};
