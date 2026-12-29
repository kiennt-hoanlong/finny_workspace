import { useState } from 'react';

import {
  EAuditModule,
  EPermissionAction,
  partnerRolesForAccount,
  WALK_IN_PARTNER_CODE,
} from '@finny/shared';

import { useWritePermission } from '@/features/access';
import { useIsMounted } from '@/lib';

import { useUpdatePartnerMutation } from './hooks';
import { usePartnerToast } from './use-partner-toast';

import type { IPartner } from '@finny/shared';

import type { TPartnerLineAccount, TPartnerRole } from './types';

/** The partner put on a journal line, as a list or the server gives it. */
type TPickedPartner = Pick<IPartner, 'id' | 'code' | 'name' | 'isCustomer' | 'isSupplier'>;

/** "Thêm tư cách Nhà cung cấp cho KH-03?": a partner on a line whose account expects the role. */
interface IMissingPartnerRole {
  partner: TPickedPartner;
  role: TPartnerRole;
  account: TPartnerLineAccount;
}

/** The role the account presets (QT-33 a) and the partner lacks. "Khách lẻ" keeps its own (QT-37 e). */
const findMissingRole = (
  partner: TPickedPartner,
  account: TPartnerLineAccount,
): TPartnerRole | null => {
  const preset = partnerRolesForAccount(account.dueDateSource);
  if (!preset || partner.code === WALK_IN_PARTNER_CODE) return null;
  if (preset.isCustomer && !partner.isCustomer) return 'customer';
  return preset.isSupplier && !partner.isSupplier ? 'supplier' : null;
};

/**
 * QT-33 d, for a partner picked from the list of the box "Đối tác" of a journal line (UC 4.4 4c):
 * the box offers partners of any role, and one that lacks the role its account expects is asked
 * about after it is on the line. `QuickAddPartnerDialog` asks about the partner used in it itself;
 * nothing is asked about one just added, whose roles the user left as they wanted them. Only a user
 * who holds the Update cell is asked; whatever they answer, the partner stays on the line. Call
 * `ask` once the partner is on the line, and show `PartnerRoleQuestion` with what this hook returns.
 * `onDone`: answered, nothing is asked any more.
 */
export const usePartnerRoleQuestion = (onDone?: () => void) => {
  const toast = usePartnerToast();
  const isMounted = useIsMounted();
  const canUpdate = useWritePermission(EAuditModule.Fin03, EPermissionAction.Update);
  const [missing, setMissing] = useState<IMissingPartnerRole | null>(null);

  const finish = (): void => {
    setMissing(null);
    onDone?.();
  };
  const addition = useUpdatePartnerMutation((saved, { input }) => {
    toast.showRoleAdded(saved, input.isCustomer ? 'customer' : 'supplier');
    if (isMounted()) finish();
  });

  /** Opens the question where there is one to ask; says whether it did. */
  const ask = (partner: TPickedPartner, account: TPartnerLineAccount | null): boolean => {
    const role = canUpdate && account ? findMissingRole(partner, account) : null;
    if (!account || !role) return false;
    addition.reset();
    setMissing({ partner, role, account });
    return true;
  };

  /**
   * "Thêm". The body holds the role alone and no version of the partner: the role joins whatever
   * someone else saved meanwhile, and takes nothing away.
   */
  const confirm = (): void => {
    if (!missing) return;
    addition.mutate({
      id: missing.partner.id,
      input: missing.role === 'customer' ? { isCustomer: true } : { isSupplier: true },
    });
  };

  return {
    ask,
    missing,
    confirm,
    /** "Bỏ qua", or any other request to close: the partner stays as it is, and on the line. */
    skip: finish,
    isPending: addition.isPending,
    error: addition.error,
  };
};
