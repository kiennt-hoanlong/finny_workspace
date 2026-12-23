import { useTranslation } from 'react-i18next';

import type { EEntryLineRole, EEntrySide, IDefaultAccount } from '@finny/shared';

/** The words of a row on the list, in the dialogs and in the sentences after a write. */
export const useDefaultAccountLabels = () => {
  const { t } = useTranslation('defaultAccount');
  const lineRoleOf = (role: EEntryLineRole): string => t(`lineRole.${role}`);
  const sideOf = (side: EEntrySide): string => t(`side.${side}`);
  return {
    lineRoleOf,
    sideOf,
    /** "Riêng Hoàn Long" or "Dùng chung cả nhóm" (Figma 383:1013). */
    scopeOf: ({ company }: IDefaultAccount): string =>
      company ? t('scope.companyRow', { company: company.name }) : t('scope.SHARED'),
    voucherTypeOf: ({ voucherType }: IDefaultAccount): string =>
      voucherType ? voucherType.name : t('anyVoucherType'),
    transactionKindOf: ({ transactionKind }: IDefaultAccount): string =>
      transactionKind ? t(`transactionKind.${transactionKind}`) : t('anyTransactionKind'),
    /** "Phiếu chi, Tiền" of the sentences of 4.12; a blank voucher type is "Mọi loại chứng từ". */
    rowNameOf: (row: IDefaultAccount) => ({
      voucherType: row.voucherType ? row.voucherType.name : t('field.anyVoucherType'),
      lineRole: lineRoleOf(row.lineRole),
    }),
  };
};
