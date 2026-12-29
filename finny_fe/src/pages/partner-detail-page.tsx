import { PageTitle } from '@/components/common';
import {
  DeactivatePartnerDialog,
  DeletePartnerDialog,
  PartnerBankAccountCard,
  PartnerBreadcrumb,
  PartnerCodeChangeDialog,
  PartnerCompanySettingCard,
  PartnerDeleteBlockedNotice,
  PartnerDetailHeader,
  PartnerInactiveNotice,
  PartnerInfoCard,
  PartnerMergedNotice,
  PartnerMergeSuggestDialog,
  PartnerPendingCodeChangeNotice,
  usePartnerCodeChangeAction,
  usePartnerDeleteAction,
  usePartnerMergeSuggestAction,
  usePartnerStatusAction,
} from '@/features/partner';

import { PartnerLoader } from './partner-loader';
import styles from './partner-page.module.css';

import type { IPartner } from '@finny/shared';

interface IPartnerDetailProps {
  partner: IPartner;
}

/**
 * The page once the partner is here. "Đổi mã" opens the send dialog of design 4.10, "Đề xuất gộp"
 * the dialog of design 4.9 Bước 2, "Ngừng dùng" and "Xóa" the questions of design 4.8.
 */
const PartnerDetail = ({ partner }: IPartnerDetailProps) => {
  const changeCode = usePartnerCodeChangeAction(partner.id);
  const suggestMerge = usePartnerMergeSuggestAction();
  const status = usePartnerStatusAction(partner);
  const deletion = usePartnerDeleteAction(partner);

  return (
    <article className={styles.page}>
      <PageTitle title={`${partner.code} ${partner.name}`} />
      <PartnerBreadcrumb />
      <PartnerDetailHeader
        partner={partner}
        actions={[
          ...changeCode.actions,
          ...suggestMerge.actions,
          ...status.actions,
          ...deletion.actions,
        ]}
      />
      {deletion.block ? <PartnerDeleteBlockedNotice block={deletion.block} /> : null}
      <PartnerPendingCodeChangeNotice partnerId={partner.id} />
      {partner.mergedInto ? <PartnerMergedNotice mergedInto={partner.mergedInto} /> : null}
      <PartnerInactiveNotice
        activateError={status.activateError}
        canActivate={status.actions.length > 0}
        partner={partner}
      />
      <PartnerInfoCard partner={partner} />
      <PartnerBankAccountCard partner={partner} />
      <PartnerCompanySettingCard partner={partner} />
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
      {status.isDialogOpen ? (
        <DeactivatePartnerDialog
          code={partner.code}
          error={status.deactivateError}
          isConfirmDisabled={status.isConfirmDisabled}
          isPending={status.isDeactivating}
          onCancel={status.closeDialog}
          onConfirm={status.deactivate}
        />
      ) : null}
      {deletion.isDialogOpen ? (
        <DeletePartnerDialog
          code={partner.code}
          error={deletion.error}
          isConfirmDisabled={deletion.isConfirmDisabled}
          isPending={deletion.isDeleting}
          onCancel={deletion.closeDialog}
          onConfirm={deletion.remove}
        />
      ) : null}
    </article>
  );
};

const renderPage = (partner: IPartner) => <PartnerDetail key={partner.id} partner={partner} />;

/**
 * FIN-03 design 4.3 "Xem chi tiết đối tác" (Figma 383:23724), with the bank accounts of design
 * 4.5, the settings per company of 4.7, "Ngừng dùng" and "Xóa" of 4.8, "Đề xuất gộp" of 4.9 and
 * "Đổi mã" of 4.10. The card "Lịch sử thay đổi" waits for its API.
 */
export const PartnerDetailPage = () => <PartnerLoader>{renderPage}</PartnerLoader>;
