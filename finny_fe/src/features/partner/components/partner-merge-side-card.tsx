import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatPartnerBalanceLabel, formatPartnerBalanceValue } from '../balance-format';
import { formatBankAccount } from '../bank-account-format';
import { formatPartnerLabel, formatPartnerRoles } from '../format';
import styles from './partner-merge-card.module.css';
import { PartnerSectionCard } from './partner-section-card';

import type { IPartnerMergeSide } from '@finny/shared';
import type { ReactNode } from 'react';

interface IPartnerMergeSideCardProps {
  side: IPartnerMergeSide;
  /** Names the balance line of a partner with nothing open: the company the user works in. */
  workingCompanyName: string | null;
  /**
   * Shows the row "Số giấy tờ" when either partner is a person, an organization having no ID
   * number: set alike on both cards, so that the two list the same rows side by side.
   */
  showsIdentityNo: boolean;
  /** Red rows: what differs from the partner kept, on the partner merged away (2a, 2b and 2c). */
  isTaxCodeMismatch: boolean;
  isIdentityNoMismatch: boolean;
  isInternalCompanyMismatch: boolean;
  /** Which of the two partners to keep, while the suggestion waits. */
  keepOption?: ReactNode;
}

interface IPartnerMergeSideRow {
  label: string;
  /** One line each, e.g. one bank account a line; none reads "Chưa có". */
  lines: string[];
  isMismatch?: boolean;
}

const toLines = (value: string | null): string[] => (value ? [value] : []);

/**
 * One of the two partners of a merge suggestion (design 4.9), titled by its code and name: what
 * an accountant weighs before merging, the balances included (QT-11.1 b, c).
 */
export const PartnerMergeSideCard = ({
  side: { partner, bankAccounts, balances },
  workingCompanyName,
  showsIdentityNo,
  isTaxCodeMismatch,
  isIdentityNoMismatch,
  isInternalCompanyMismatch,
  keepOption,
}: IPartnerMergeSideCardProps) => {
  const { t } = useTranslation('partner');
  const internalCompany = partner.internalCompany
    ? t('merge.compare.internalCompanyYes', { company: partner.internalCompany.name })
    : t('detail.notInternal');
  const accounts = bankAccounts.map((account) =>
    account.isActive
      ? formatBankAccount(account)
      : t('merge.compare.inactiveAccount', { account: formatBankAccount(account) }),
  );
  // Nothing open at any company: one line, at the company the user works in (design 4.9).
  const balanceRows: IPartnerMergeSideRow[] =
    balances.length > 0
      ? balances.map((balance) => ({
          label: formatPartnerBalanceLabel(balance.company?.name ?? null, t),
          lines: [formatPartnerBalanceValue(balance, t)],
        }))
      : [
          {
            label: formatPartnerBalanceLabel(workingCompanyName, t),
            lines: [t('merge.compare.nothing')],
          },
        ];
  // As the API sends it, masked for a person (QT-34).
  const identityNoRows: IPartnerMergeSideRow[] = showsIdentityNo
    ? [
        {
          label: t('field.identityNo'),
          lines: toLines(partner.identityNo),
          isMismatch: isIdentityNoMismatch,
        },
      ]
    : [];
  const rows: IPartnerMergeSideRow[] = [
    { label: t('field.taxCode'), lines: toLines(partner.taxCode), isMismatch: isTaxCodeMismatch },
    ...identityNoRows,
    { label: t('field.roles'), lines: toLines(formatPartnerRoles(partner, t)) },
    {
      label: t('field.internalCompany'),
      lines: [internalCompany],
      isMismatch: isInternalCompanyMismatch,
    },
    { label: t('field.address'), lines: toLines(partner.address) },
    { label: t('merge.compare.bankAccounts'), lines: accounts },
    ...balanceRows,
  ];

  return (
    <PartnerSectionCard title={formatPartnerLabel(partner)}>
      {keepOption}
      <dl className={styles.list}>
        {rows.map(({ label, lines, isMismatch }) => (
          <div key={label} className={styles.item}>
            <dt className={cn(styles.label, 'mindra-text-xs-regular')}>{label}</dt>
            <dd
              className={cn(styles.value, 'mindra-text-sm-medium')}
              data-mismatch={isMismatch ? '' : undefined}
            >
              {lines.length > 0
                ? lines.map((line) => (
                    <span key={line} className={styles.line}>
                      {line}
                    </span>
                  ))
                : t('detail.none')}
            </dd>
          </div>
        ))}
      </dl>
    </PartnerSectionCard>
  );
};
