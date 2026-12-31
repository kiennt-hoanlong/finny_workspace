import {
  EApiErrorCode,
  EAuditModule,
  EPartnerCodeChangeStatus,
  EPartnerCodeChangeStepStatus,
  EPermissionAction,
} from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { usePermission } from '@/features/access';
import { hasErrorCode } from '@/lib';
import { Callout } from '@mindra-ui';

import {
  formatCodeChangeStepActor,
  formatCompanyInactive,
  getCodeChangeCommandErrorText,
} from '../code-change-format';
import { getPartnerPath } from '../config';
import styles from './partner-merged-notice.module.css';
import { showOnScreen } from './show-on-screen';

import type { IPartnerCodeChange } from '@finny/shared';

interface IPartnerCodeChangeNoticeProps {
  change: IPartnerCodeChange;
}

/** Why the viewer's withdrawal, approval or rejection was not carried out. */
const PartnerCodeChangeCommandError = ({
  error,
  companyName,
}: Pick<IPartnerCodeChangeNoticesProps, 'error' | 'companyName'>) => {
  const { t } = useTranslation('partner');

  // Someone else decided the request first: it was read again and shows as it stands.
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeChangeDecided)) {
    return (
      <Callout ref={showOnScreen} title={t('codeChange.notice.decided')} tone="warning">
        {t('codeChange.notice.decidedDescription')}
      </Callout>
    );
  }
  return (
    <Callout ref={showOnScreen} title={t('codeChange.notice.failed')} tone="destructive">
      {getCodeChangeCommandErrorText(error, companyName, t)}
    </Callout>
  );
};

/** UC 4.10 step 8 (QT-25 d): the new code is in force here, and MISA still has the old one. */
const PartnerCodeChangeMisaReminder = ({ change }: IPartnerCodeChangeNoticeProps) => {
  const { t } = useTranslation('partner');
  const companies = change.misaCompanies.map(({ name }) => name).join(', ');

  return (
    <Callout
      ref={showOnScreen}
      tone="warning"
      title={t('codeChange.notice.misa', {
        companies,
        oldCode: change.oldCode,
        newCode: change.newCode,
      })}
    />
  );
};

/**
 * Why a request was rejected. A request whose partner was merged (UC 4.10 6a) or deleted (QT-12)
 * meanwhile is rejected by nobody; otherwise the step that was rejected carries the reason. A
 * tablet has no "Ghi chú" column, so the reason is told here on every screen. The page of a
 * deleted partner no longer opens, so nothing links to it; nor does the partner a merge kept
 * link for a viewer without the View cell of FIN-03, whom its page would turn away.
 */
const PartnerCodeChangeRejection = ({ change }: IPartnerCodeChangeNoticeProps) => {
  const { t } = useTranslation('partner');
  const canViewPartners = usePermission(EAuditModule.Fin03, EPermissionAction.View);
  const { mergedInto } = change;

  if (mergedInto) {
    return (
      <Callout title={t('codeChange.notice.merged', { code: mergedInto.code })} tone="info">
        {canViewPartners ? (
          <Link className={styles.link} to={getPartnerPath(mergedInto.id)}>
            {t('detail.mergedLink', { code: mergedInto.code, name: mergedInto.name })}
          </Link>
        ) : null}
      </Callout>
    );
  }
  if (change.isPartnerDeleted) {
    return <Callout title={t('codeChange.notice.partnerDeleted')} tone="info" />;
  }
  const rejected = change.steps.find(
    ({ status }) => status === EPartnerCodeChangeStepStatus.Rejected,
  );
  if (!rejected) return null;
  return (
    <Callout
      title={t('codeChange.notice.rejected', { actor: formatCodeChangeStepActor(rejected, t) })}
      tone="warning"
    >
      {rejected.rejectReason}
    </Callout>
  );
};

interface IPartnerCodeChangeNoticesProps extends IPartnerCodeChangeNoticeProps {
  /** The company of the request, as the sentences name it. */
  companyName: string;
  /** Nobody acts on the request while its company is inactive (UC 4.10 4f). */
  isFrozen: boolean;
  /** The request as the viewer's approval of its last step left it, else `null`. */
  approved: IPartnerCodeChange | null;
  /** Why the viewer's last command failed, if it did. */
  error: unknown;
}

/**
 * What the request page of design 4.10 tells above its cards. The design draws none of these
 * notices: the words of the reminder are those of UC 4.10, those of an inactive company
 * MSG-CHUNG-08 (issue #119).
 */
export const PartnerCodeChangeNotices = ({
  change,
  companyName,
  isFrozen,
  approved,
  error,
}: IPartnerCodeChangeNoticesProps) => {
  const { t } = useTranslation('partner');

  return (
    <>
      {error ? <PartnerCodeChangeCommandError companyName={companyName} error={error} /> : null}
      {approved && approved.misaCompanies.length > 0 ? (
        <PartnerCodeChangeMisaReminder change={approved} />
      ) : null}
      {isFrozen ? <Callout title={formatCompanyInactive(companyName, t)} tone="warning" /> : null}
      {change.status === EPartnerCodeChangeStatus.Rejected ? (
        <PartnerCodeChangeRejection change={change} />
      ) : null}
    </>
  );
};
