import { PartnerRoleQuestion, QuickAddPartnerDialog } from '@/features/partner';

import type { TLinePartnersApi } from './use-line-partners';

interface ILinePartnerDialogsProps {
  partners: TLinePartnersApi;
}

/**
 * What the boxes "Đối tác" of an entry open: "Thêm đối tác", and the question about the role a
 * partner lacks. It goes outside the form of the entry: the first is a form of its own.
 */
export const LinePartnerDialogs = ({ partners }: ILinePartnerDialogsProps) => {
  const { addition } = partners;
  return (
    <>
      {addition ? (
        <QuickAddPartnerDialog
          account={addition.account}
          onClose={partners.endAddition}
          onPick={addition.put}
          typedName={addition.typedName}
        />
      ) : null}
      <PartnerRoleQuestion roleQuestion={partners.roleQuestion} />
    </>
  );
};
