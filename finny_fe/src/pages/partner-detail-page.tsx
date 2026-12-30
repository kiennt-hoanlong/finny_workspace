import { PageTitle } from '@/components/common';
import {
  DeactivatePartnerDialog,
  DeletePartnerDialog,
  PartnerAliasCard,
  PartnerAttachmentCard,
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
  PartnerMergeDoneNotice,
  PartnerMergeHistoryCard,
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

import type { TPartnerAddressCommand } from '@/features/partner';

interface IPartnerDetailPageProps {
  /**
   * What the address asks for: its dialog opens by itself, unless it cannot. The page of a merged
   * partner says why not. "Sửa" (`save`) has a page of its own, which hands a merged partner here.
   */
  asked?: TPartnerAddressCommand;
}

interface IPartnerDetailProps extends IPartnerDetailPageProps {
  partner: IPartner;
}

/**
 * The page once the partner is here. "Đổi mã" opens the send dialog of design 4.10, "Đề xuất gộp"
 * the dialog of design 4.9 Bước 2, "Ngừng dùng" and "Xóa" the questions of design 4.8.
 */
const PartnerDetail = ({ partner, asked }: IPartnerDetailProps) => {
  const changeCode = usePartnerCodeChangeAction(partner, asked === 'changeCode');
  const suggestMerge = usePartnerMergeSuggestAction(partner);
  const status = usePartnerStatusAction(partner, asked === 'deactivate');
  const deletion = usePartnerDeleteAction(partner, asked === 'delete');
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
      <PartnerMergeDoneNotice />
      {deletion.block ? <PartnerDeleteBlockedNotice block={deletion.block} /> : null}
      <PartnerPendingCodeChangeNotice partnerId={partner.id} />
      {partner.mergedInto ? (
        <PartnerMergedNotice asked={asked} code={partner.code} mergedInto={partner.mergedInto} />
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
      <PartnerAttachmentCard partner={partner} />
      <PartnerMergeHistoryCard partnerId={partner.id} />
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
 * 4.5, the settings per company of 4.7, the files of FIN-21 UC-05 to UC-07, "Ngừng dùng" and "Xóa" of
 * 4.8, "Đề xuất gộp" of 4.9 and "Đổi mã" of 4.10.
 */
export const PartnerDetailPage = ({ asked }: IPartnerDetailPageProps) => {
  const renderPage = (partner: IPartner) => (
    <PartnerDetail key={partner.id} asked={asked} partner={partner} />
  );

  return <PartnerLoader>{renderPage}</PartnerLoader>;
};
