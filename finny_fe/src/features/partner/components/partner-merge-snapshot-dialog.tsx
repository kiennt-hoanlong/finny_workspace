import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';

import { formatMergeBankAccounts } from '../bank-account-format';
import { composeIdentityFields, composePartnerFields } from '../partner-fields';
import { usePartnerMergeSnapshotQuery } from '../use-partner-details';
import { PartnerDialogRead } from './partner-dialog-read';
import { PartnerFieldList } from './partner-field-list';
import { PartnerMovedVouchersCard } from './partner-moved-vouchers-card';
import { PartnerReadDialog } from './partner-read-dialog';
import { PartnerSectionCard } from './partner-section-card';
import { PartnerSource } from './partner-source';

import type { IPartnerMerge, IPartnerMergeSnapshot } from '@finny/shared';

import type { IPartnerField } from '../types';

/** The partner merged as it was just before: what "Thông tin chung" says, its names and accounts. */
const PartnerMergedDataCard = ({
  partner,
  bankAccounts,
}: Pick<IPartnerMergeSnapshot, 'partner' | 'bankAccounts'>) => {
  const { t } = useTranslation('partner');
  const fields: IPartnerField[] = [
    ...composePartnerFields(partner, t),
    {
      label: t('field.aliases'),
      value: partner.aliases.length > 0 ? partner.aliases.join(', ') : null,
    },
    {
      label: t('merge.compare.bankAccounts'),
      value:
        bankAccounts.length > 0
          ? formatMergeBankAccounts(bankAccounts, t).join('\n')
          : t('detail.none'),
    },
    { label: t('field.source'), value: <PartnerSource partner={partner} /> },
    ...composeIdentityFields(partner, t),
  ];

  return (
    <PartnerSectionCard isInDialog title={t('mergeHistory.snapshot.data', { code: partner.code })}>
      <PartnerFieldList fields={fields} />
    </PartnerSectionCard>
  );
};

interface IPartnerMergeSnapshotDialogProps {
  /** The partner whose page this is. */
  partnerId: string;
  merge: IPartnerMerge;
  onClose: () => void;
}

/**
 * "Xem bản chụp" of a merge (UC 4.3 step 6, QT-14 e; Figma 3426:1090778), only read: the partner merged
 * as it was, a person's numbers masked (QT-34 a), and the vouchers that moved.
 */
export const PartnerMergeSnapshotDialog = ({
  partnerId,
  merge,
  onClose,
}: IPartnerMergeSnapshotDialogProps) => {
  const { t } = useTranslation('partner');
  const query = usePartnerMergeSnapshotQuery({ partnerId, mergeId: merge.id });
  const details = t('mergeHistory.snapshot.details', {
    merged: merge.merged.code,
    kept: merge.kept.code,
    time: formatVnDateTime(new Date(merge.mergedAt)),
  });

  return (
    <PartnerReadDialog details={details} onClose={onClose} title={t('mergeHistory.snapshot.title')}>
      <PartnerDialogRead query={query}>
        {({ partner, bankAccounts, vouchers, unlistedVoucherCount }) => (
          <>
            <PartnerMergedDataCard bankAccounts={bankAccounts} partner={partner} />
            <PartnerMovedVouchersCard
              keptCode={merge.kept.code}
              total={merge.movedVoucherCount}
              unlistedCount={unlistedVoucherCount}
              vouchers={vouchers}
            />
          </>
        )}
      </PartnerDialogRead>
    </PartnerReadDialog>
  );
};
