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
import { focusOnMount, hasErrorCode } from '@/lib';
import { Callout } from '@mindra-ui';

import {
  formatCodeChangeMisaReminder,
  formatCodeChangeStepActor,
  formatCompanyInactive,
  getCodeChangeCommandErrorText,
  isLastCodeChangeStep,
} from '../code-change-format';
import { getPartnerPath } from '../config';
import styles from './partner-merged-notice.module.css';
import { showOnScreen } from './show-on-screen';

import type { IPartnerCodeChange, TPartnerCodeChangeStepRole } from '@finny/shared';

interface IPartnerCodeChangeNoticeProps {
  change: IPartnerCodeChange;
}

/** Why the viewer's withdrawal, approval or rejection was not carried out. */
const PartnerCodeChangeCommandError = ({
  change: { newCode, steps },
  companyName,
  error,
  failedApproval,
}: Pick<IPartnerCodeChangeNoticesProps, 'change' | 'companyName' | 'error' | 'failedApproval'>) => {
  const { t } = useTranslation('partner');
  const { t: tCommon } = useTranslation('common');
  const isLastApproval = failedApproval !== null && isLastCodeChangeStep(steps, failedApproval);
  const facts = { company: companyName, newCode, isLastApproval };
  const errorText = getCodeChangeCommandErrorText(error, facts, t, tCommon);

  // Someone else decided the request first: it was read again and shows as it stands.
  if (hasErrorCode(error, EApiErrorCode.PartnerCodeChangeDecided)) {
    return <Callout ref={showOnScreen} title={errorText} tone="warning" />;
  }
  return (
    <Callout ref={showOnScreen} title={t('codeChange.notice.failed')} tone="destructive">
      {errorText}
    </Callout>
  );
};

/**
 * UC 4.10 step 8 (QT-25 d): the new code is in force here, and MISA still has the old one. It takes
 * the focus, "Duyệt" being gone: it shows once.
 */
const PartnerCodeChangeMisaReminder = ({ change }: IPartnerCodeChangeNoticeProps) => {
  const { t } = useTranslation('partner');
  const reminder = formatCodeChangeMisaReminder(change, t);

  return reminder ? (
    <Callout ref={focusOnMount} tabIndex={-1} title={reminder} tone="warning" />
  ) : null;
};

/**
 * Why a request was rejected: the step that somebody rejected carries the reason. A tablet has no
 * "Ghi chú" column, so the reason is told here on every screen. One rejected by nobody still waited
 * when its partner was merged (UC 4.10 6a) or deleted (6b). The page of a deleted partner no longer
 * opens, so nothing links to it; nor does the partner a merge kept link for a viewer without the
 * View cell of FIN-03, whom its page would turn away.
 */
const PartnerCodeChangeRejection = ({ change }: IPartnerCodeChangeNoticeProps) => {
  const { t } = useTranslation('partner');
  const canViewPartners = usePermission(EAuditModule.Fin03, EPermissionAction.View);
  const { mergedInto, partner } = change;
  const rejected = change.steps.find(
    ({ status }) => status === EPartnerCodeChangeStepStatus.Rejected,
  );

  if (rejected) {
    return (
      <Callout
        title={t('codeChange.notice.rejected', { actor: formatCodeChangeStepActor(rejected, t) })}
        tone="warning"
      >
        {rejected.rejectReason}
      </Callout>
    );
  }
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
  if (!change.isPartnerDeleted) return null;
  return (
    <Callout title={t('codeChange.notice.partnerDeleted', { code: partner.code })} tone="info" />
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
  /**
   * The step whose approval `error` is about, once the request was read again; else `null`. Until
   * then nobody knows whether the code changed.
   */
  failedApproval: TPartnerCodeChangeStepRole | null;
}

/**
 * What the request page of design 4.10 tells above its cards. The design draws none of these
 * notices: their words are those of UC 4.10, those of an inactive company MSG-CHUNG-08 (issue
 * #119).
 */
export const PartnerCodeChangeNotices = ({
  change,
  companyName,
  isFrozen,
  approved,
  error,
  failedApproval,
}: IPartnerCodeChangeNoticesProps) => {
  const { t } = useTranslation('partner');

  return (
    <>
      {error ? (
        <PartnerCodeChangeCommandError
          change={change}
          companyName={companyName}
          error={error}
          failedApproval={failedApproval}
        />
      ) : null}
      {approved ? <PartnerCodeChangeMisaReminder change={approved} /> : null}
      {isFrozen ? <Callout title={formatCompanyInactive(companyName, t)} tone="warning" /> : null}
      {change.viewer.isKeptOffCeoStep ? (
        <Callout title={t('codeChange.notice.keptOffCeoStep')} tone="info" />
      ) : null}
      {change.status === EPartnerCodeChangeStatus.Rejected ? (
        <PartnerCodeChangeRejection change={change} />
      ) : null}
    </>
  );
};
