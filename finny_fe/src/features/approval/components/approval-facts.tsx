import { EApprovalRequestKind, EApprovalRequestStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ChevronRightIcon, cn, FileTextIcon } from '@mindra-ui';

import { composeApprovalFileUrl, composeApprovalTargetPath } from '../config';
import { formatApprovalChange, formatApprovalTarget, formatApprovalTime } from '../format';
import styles from './approval.module.css';

import type { IApprovalRequest } from '@finny/shared';
import type { ReactNode } from 'react';

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className={styles.fact}>
    <dt className={cn(styles.factLabel, 'mindra-text-xs-regular')}>{label}</dt>
    <dd className={cn(styles.factValue, 'mindra-text-sm-medium')}>{children}</dd>
  </div>
);

/**
 * What a request is (Bảng 4.9b, Figma 736:321965): company, kind, requester and time, the
 * content, the reason on its own line (issue #24 phần 15), the evidence files that open, the
 * decision once there is one, and "Mở bản ghi đích".
 */
export const ApprovalFacts = ({ request }: { request: IApprovalRequest }) => {
  const { t } = useTranslation('approval');
  const { decidedBy, decidedAt } = request;
  // FIN-02 4.7, Tham số 4a.
  const isOldValueKept =
    request.kind === EApprovalRequestKind.ControlSettingChange &&
    request.status === EApprovalRequestStatus.Rejected;

  return (
    <>
      <dl className={styles.facts}>
        <Fact label={t('detail.company')}>{request.company?.name}</Fact>
        <Fact label={t('detail.kind')}>{t(`kind.${request.kind}`)}</Fact>
        <Fact label={t('detail.requester')}>{request.requester.fullName}</Fact>
        <Fact label={t('detail.requestedAt')}>{formatApprovalTime(request.requestedAt)}</Fact>
        {decidedBy && decidedAt ? (
          <Fact label={t('detail.decidedBy')}>
            {t('detail.decision', {
              name: decidedBy.fullName,
              time: formatApprovalTime(decidedAt),
            })}
          </Fact>
        ) : null}
      </dl>
      <dl className={styles.facts}>
        <Fact label={t('detail.content')}>
          <ul className={styles.changes}>
            <li>{formatApprovalTarget(request, t)}</li>
            {request.changes.map((change) => (
              <li key={change.field}>{formatApprovalChange(change, t)}</li>
            ))}
          </ul>
        </Fact>
      </dl>
      {request.reason === null ? null : (
        <dl className={styles.facts}>
          <Fact label={t('detail.reason')}>{request.reason}</Fact>
        </dl>
      )}
      {request.decisionNote === null ? null : (
        <dl className={styles.facts}>
          <Fact label={t('detail.note')}>{request.decisionNote}</Fact>
        </dl>
      )}
      {isOldValueKept ? (
        <p className={cn(styles.muted, 'mindra-text-sm-regular')}>{t('detail.oldValueKept')}</p>
      ) : null}
      {request.evidenceFiles.length > 0 ? (
        <dl className={styles.facts}>
          <Fact label={t('detail.evidence')}>
            <ul className={styles.fileList}>
              {request.evidenceFiles.map((file) => (
                <li key={file.id}>
                  <a
                    className={cn(styles.fileLink, 'mindra-text-sm-regular')}
                    download={file.fileName}
                    href={composeApprovalFileUrl(request.id, file.id)}
                  >
                    <FileTextIcon aria-hidden="true" />
                    {file.fileName}
                  </a>
                </li>
              ))}
            </ul>
          </Fact>
        </dl>
      ) : null}
      {request.targetId === null ? null : (
        <Link
          className={cn(styles.targetLink, 'mindra-text-sm-medium')}
          to={composeApprovalTargetPath(request.targetType, request.targetId)}
        >
          {t('detail.openTarget')}
          <ChevronRightIcon aria-hidden="true" />
        </Link>
      )}
    </>
  );
};
