import { useRef, useState } from 'react';

import { EAuditModule, EPermissionAction } from '@finny/shared';

import { useWritePermission } from '@/features/access';
import { usePartnerRoleQuestion } from '@/features/partner';

import type { IAccountView, ICodedRef, IPartnerListItem } from '@finny/shared';

/** What the box "Đối tác" of one line does. */
export interface IPartnerBox {
  /** A partner was taken from the list, or the box was emptied. */
  onChange: (partner: IPartnerListItem | null) => void;
  /** "+ Thêm đối tác", with what was typed. Left out for a user who may not add partners. */
  onAdd?: (typedName: string) => void;
}

/** A partner with its roles, as far as the question about them needs. */
type TPickedPartner = Parameters<ReturnType<typeof usePartnerRoleQuestion>['ask']>[0];

interface IPartnerAddition {
  typedName: string;
  account: IAccountView | null;
  /** Puts the partner on the line that asked for it. */
  put: (partner: TPickedPartner) => void;
}

/**
 * The boxes "Đối tác" of an entry (FIN-03 UC 4.4). The box offers partners of any role: one that
 * lacks the role the account of the line expects is asked about once both are on the line (QT-33 d),
 * once for each time it is picked. A partner the directory does not have is added without leaving
 * the entry. One per form, whose dialogs `LinePartnerDialogs` shows. `onPut`: a partner, by its id,
 * is on a line.
 */
export const useLinePartners = (onPut: (partnerId: string) => void) => {
  const canAdd = useWritePermission(EAuditModule.Fin03, EPermissionAction.Create);
  const roleQuestion = usePartnerRoleQuestion();
  const [addition, setAddition] = useState<IPartnerAddition | null>(null);
  /** The partners picked and not asked about yet: a line keeps no role of its partner. */
  const picked = useRef(new Map<string, TPickedPartner>());

  const ask = (partner: TPickedPartner, account: IAccountView | null): void => {
    if (roleQuestion.ask(partner, account)) picked.current.delete(partner.id);
    else picked.current.set(partner.id, partner);
  };

  return {
    /** The box of one line, from the account of the line and what puts a partner on it. */
    getBox: (
      account: IAccountView | undefined,
      changePartner: (partner: ICodedRef | null) => void,
    ): IPartnerBox => {
      const put = (partner: ICodedRef): void => {
        changePartner(partner);
        onPut(partner.id);
      };
      return {
        onChange: (partner) => {
          if (partner === null) {
            changePartner(null);
            return;
          }
          put(partner);
          ask(partner, account ?? null);
        },
        onAdd: canAdd
          ? (typedName) =>
              setAddition({
                typedName,
                account: account ?? null,
                put: (partner) => {
                  put(partner);
                  // The dialog asks about it itself, but has nothing to ask without an account.
                  if (!account) ask(partner, null);
                },
              })
          : undefined,
      };
    },
    /** The user chose this account for a line whose partner was picked before it. */
    followAccount: (partner: ICodedRef | null, account: IAccountView): void => {
      const known = partner ? picked.current.get(partner.id) : undefined;
      if (known && account.tracksPartner) ask(known, account);
    },
    addition,
    endAddition: (): void => setAddition(null),
    roleQuestion,
  };
};

export type TLinePartnersApi = ReturnType<typeof useLinePartners>;
