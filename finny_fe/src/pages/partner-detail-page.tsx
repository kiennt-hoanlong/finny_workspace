import { PageTitle } from '@/components/common';
import {
  PartnerBankAccountCard,
  PartnerBreadcrumb,
  PartnerDetailHeader,
  PartnerInfoCard,
  PartnerMergedNotice,
  PartnerMergeSuggestDialog,
  usePartnerMergeSuggestAction,
} from '@/features/partner';

import { PartnerLoader } from './partner-loader';
import styles from './partner-page.module.css';

import type { IPartner } from '@finny/shared';

interface IPartnerDetailProps {
  partner: IPartner;
}

/** The page once the partner is here. "Đề xuất gộp" opens the dialog of design 4.9 Bước 2. */
const PartnerDetail = ({ partner }: IPartnerDetailProps) => {
  const suggestMerge = usePartnerMergeSuggestAction();

  return (
    <article className={styles.page}>
      <PageTitle title={`${partner.code} ${partner.name}`} />
      <PartnerBreadcrumb />
      <PartnerDetailHeader actions={suggestMerge.actions} partner={partner} />
      {partner.mergedInto ? <PartnerMergedNotice mergedInto={partner.mergedInto} /> : null}
      <PartnerInfoCard partner={partner} />
      <PartnerBankAccountCard partner={partner} />
      {suggestMerge.isDialogOpen ? (
        <PartnerMergeSuggestDialog onDismiss={suggestMerge.closeDialog} partner={partner} />
      ) : null}
    </article>
  );
};

const renderPage = (partner: IPartner) => <PartnerDetail partner={partner} />;

/**
 * FIN-03 design 4.3 "Xem chi tiết đối tác" (Figma 383:23724), with the bank accounts of design
 * 4.5 and "Đề xuất gộp" of design 4.9. The cards for per-company settings and the change history
 * wait for their APIs.
 */
export const PartnerDetailPage = () => <PartnerLoader>{renderPage}</PartnerLoader>;
