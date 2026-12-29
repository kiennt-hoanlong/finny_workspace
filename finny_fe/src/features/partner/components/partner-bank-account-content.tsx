import { useTranslation } from 'react-i18next';

import { BREAKPOINT_QUERIES, useMediaQuery } from '@mindra-ui';

import { usePartnerBankAccountsQuery } from '../use-partner-bank-accounts';
import { PartnerBankAccountItems } from './partner-bank-account-items';
import { PartnerBankAccountTable } from './partner-bank-account-table';
import { PartnerSectionRows } from './partner-section-rows';

import type { IPartnerRevealedNumbers } from '@finny/shared';

import type { IPartnerBankAccountRowActions } from '../types';

interface IPartnerBankAccountContentProps {
  partnerId: string;
  /** Left out when the accounts only read: a merged partner, or a user who may change none. */
  actions?: IPartnerBankAccountRowActions;
  /** The numbers of a person's accounts in full, while "Hiện" shows them (QT-34 b). */
  revealed: IPartnerRevealedNumbers | null;
}

/**
 * What the card "Tài khoản ngân hàng" holds under its header: the accounts as a grid from a
 * tablet up and as items on a phone.
 */
export const PartnerBankAccountContent = ({
  partnerId,
  actions,
  revealed,
}: IPartnerBankAccountContentProps) => {
  const { t } = useTranslation('partner');
  const query = usePartnerBankAccountsQuery(partnerId);
  const isTablet = useMediaQuery(BREAKPOINT_QUERIES.tablet);
  const isDesktop = useMediaQuery(BREAKPOINT_QUERIES.desktop);

  return (
    <PartnerSectionRows emptyText={t('bank.empty')} query={query}>
      {(accounts) =>
        isTablet ? (
          <PartnerBankAccountTable
            accounts={accounts}
            actions={actions}
            isWide={isDesktop}
            revealed={revealed}
          />
        ) : (
          <PartnerBankAccountItems accounts={accounts} actions={actions} revealed={revealed} />
        )
      }
    </PartnerSectionRows>
  );
};
