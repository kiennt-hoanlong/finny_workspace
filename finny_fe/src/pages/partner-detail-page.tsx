import { PageTitle } from '@/components/common';
import {
  PartnerBankAccountCard,
  PartnerBreadcrumb,
  PartnerDetailHeader,
  PartnerInfoCard,
  PartnerMergedNotice,
} from '@/features/partner';

import { PartnerLoader } from './partner-loader';
import styles from './partner-page.module.css';

import type { IPartner } from '@finny/shared';

const renderPage = (partner: IPartner) => (
  <article className={styles.page}>
    <PageTitle title={`${partner.code} ${partner.name}`} />
    <PartnerBreadcrumb />
    <PartnerDetailHeader partner={partner} />
    {partner.mergedInto ? <PartnerMergedNotice mergedInto={partner.mergedInto} /> : null}
    <PartnerInfoCard partner={partner} />
    <PartnerBankAccountCard partner={partner} />
  </article>
);

/**
 * FIN-03 design 4.3 "Xem chi tiết đối tác" (Figma 383:23724), with the bank accounts of design
 * 4.5. The cards for per-company settings and the change history wait for their APIs.
 */
export const PartnerDetailPage = () => <PartnerLoader>{renderPage}</PartnerLoader>;
