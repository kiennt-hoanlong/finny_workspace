import { PageTitle } from '@/components/common';
import {
  DeactivatePartnerDialog,
  DeletePartnerDialog,
  PartnerAliasCard,
  PartnerBankAccountCard,
  PartnerBreadcrumb,
  PartnerCodeChangeDialog,
  PartnerCodeChangeListCard,
  PartnerCompanySettingCard,
  PartnerDeleteBlockedNotice,
  PartnerDetailHeader,
  PartnerHistoryCard,
  PartnerInactiveNotice,
  PartnerInfoCard,
  PartnerMergedNotice,
  PartnerMergeSuggestDialog,
  PartnerPendingCodeChangeNotice,
  usePartnerCodeChangeAction,
  usePartnerDeleteAction,
  usePartnerMergeSuggestAction,
  usePartnerNumberReveal,
  usePartnerStatusAction,
} from '@/features/partner';
import { Skeleton } from '@mindra-ui';

import { PartnerLoader } from './partner-loader';
import styles from './partner-page.module.css';

import type { IPartner } from '@finny/shared';

interface IPartnerDetailPageProps {
  /** The address asks for "Đổi mã": its dialog opens by itself, unless it cannot (UC 4.10). */
  isChangingCode?: boolean;
}

interface IPartnerDetailProps extends Required<IPartnerDetailPageProps> {
  partner: IPartner;
}

/**
 * The page once the partner is here. "Đổi mã" opens the send dialog of design 4.10, "Đề xuất gộp"
 * the dialog of design 4.9 Bước 2, "Ngừng dùng" and "Xóa" the questions of design 4.8.
 */
const PartnerDetail = ({ partner, isChangingCode }: IPartnerDetailProps) => {
  const changeCode = usePartnerCodeChangeAction(partner, isChangingCode);
  const suggestMerge = usePartnerMergeSuggestAction();
  const status = usePartnerStatusAction(partner);
  const deletion = usePartnerDeleteAction(partner);
  const reveal = usePartnerNumberReveal(partner);

  if (changeCode.isSettling) return <Skeleton aria-busy="true" className={styles.skeleton} />;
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
      {partner.mergedInto ? (
        <PartnerMergedNotice mergedInto={partner.mergedInto} refusal={changeCode.refusal} />
      ) : null}
      <PartnerInactiveNotice
        activateError={status.activateError}
        canActivate={status.actions.length > 0}
        partner={partner}
      />
      <PartnerInfoCard partner={partner} reveal={reveal} />
      <PartnerCodeChangeListCard partnerId={partner.id} />
      <PartnerAliasCard partner={partner} />
      <PartnerBankAccountCard partner={partner} reveal={reveal} />
      <PartnerCompanySettingCard partner={partner} />
      <PartnerHistoryCard partnerId={partner.id} />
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
          error={status.deactivateError}
          isConfirmDisabled={status.isConfirmDisabled}
          isPending={status.isDeactivating}
          onCancel={status.closeDialog}
          onConfirm={status.deactivate}
          partner={partner}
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

/**
 * FIN-03 design 4.3 "Xem chi tiết đối tác" (Figma 383:23724), with the bank accounts of design
 * 4.5, the settings per company of 4.7, "Ngừng dùng" and "Xóa" of 4.8, "Đề xuất gộp" of 4.9 and
 * "Đổi mã" of 4.10.
 */
export const PartnerDetailPage = ({ isChangingCode = false }: IPartnerDetailPageProps) => {
  const renderPage = (partner: IPartner) => (
    <PartnerDetail key={partner.id} isChangingCode={isChangingCode} partner={partner} />
  );

  return <PartnerLoader>{renderPage}</PartnerLoader>;
};
