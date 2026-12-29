import { PageTitle } from '@/components/common';
import {
  PartnerBankAccountCard,
  PartnerBreadcrumb,
  PartnerCodeChangeDialog,
  PartnerDetailHeader,
  PartnerInfoCard,
  PartnerMergedNotice,
  PartnerMergeSuggestDialog,
  PartnerPendingCodeChangeNotice,
  usePartnerCodeChangeAction,
  usePartnerMergeSuggestAction,
} from '@/features/partner';

import { PartnerLoader } from './partner-loader';
import styles from './partner-page.module.css';

import type { IPartner } from '@finny/shared';

interface IPartnerDetailProps {
  partner: IPartner;
}

/**
 * The page once the partner is here. "Đổi mã" opens the send dialog of design 4.10, "Đề xuất gộp"
 * the dialog of design 4.9 Bước 2.
 */
const PartnerDetail = ({ partner }: IPartnerDetailProps) => {
  const changeCode = usePartnerCodeChangeAction(partner.id);
  const suggestMerge = usePartnerMergeSuggestAction();

  return (
    <article className={styles.page}>
      <PageTitle title={`${partner.code} ${partner.name}`} />
      <PartnerBreadcrumb />
      <PartnerDetailHeader
        actions={[...changeCode.actions, ...suggestMerge.actions]}
        partner={partner}
      />
      <PartnerPendingCodeChangeNotice partnerId={partner.id} />
      {partner.mergedInto ? <PartnerMergedNotice mergedInto={partner.mergedInto} /> : null}
      <PartnerInfoCard partner={partner} />
      <PartnerBankAccountCard partner={partner} />
      {changeCode.isDialogOpen ? (
        <PartnerCodeChangeDialog
          onDismiss={changeCode.closeDialog}
          onSent={changeCode.openSentChange}
          partner={partner}
        />
      ) : null}
      {suggestMerge.isDialogOpen ? (
        <PartnerMergeSuggestDialog onDismiss={suggestMerge.closeDialog} partner={partner} />
      ) : null}
    </article>
  );
};

const renderPage = (partner: IPartner) => <PartnerDetail key={partner.id} partner={partner} />;

/**
 * FIN-03 design 4.3 "Xem chi tiết đối tác" (Figma 383:23724), with the bank accounts of design
 * 4.5, "Đổi mã" of design 4.10 and "Đề xuất gộp" of design 4.9. The cards for per-company settings
 * and the change history wait for their APIs.
 */
export const PartnerDetailPage = () => <PartnerLoader>{renderPage}</PartnerLoader>;
