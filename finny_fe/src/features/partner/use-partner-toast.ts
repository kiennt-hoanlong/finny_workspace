import { EPartnerCodeChangeStepStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatVnNumber, useToast } from '@mindra-ui';

import { getBankAccountEnding } from './bank-account-format';
import { formatCodeChangeMisaReminder, formatCodeChangeStepActor } from './code-change-format';
import { formatPartnerMergeOutcome, formatUsedPartner } from './format';
import { getPartnerImportDecision } from './import-pending';

import type {
  ICodedRef,
  IPartner,
  IPartnerBankAccount,
  IPartnerCodeChange,
  IPartnerGroup,
  IPartnerMergeDecision,
  IPartnerUsage,
  IPartnerWithSavedAlias,
  ISavedPartner,
  TPartnerCodeChangeStepRole,
} from '@finny/shared';

import type { IPartnerImportDecided } from './import-pending';
import type { TPartnerRole } from './types';

type TPartnerCode = Pick<IPartner, 'code'>;

/**
 * What a write that went through says in the corner of the screen for 5 seconds (FIN-03 mục 6,
 * FIN-01 mục 6 dòng 19): the box closed, the page stays and shows the new state.
 */
export const usePartnerToast = () => {
  const { t } = useTranslation('partner');
  const { showToast } = useToast();
  const showDone = (key: string, values: Record<string, string>, description?: string): void =>
    showToast(t(`toast.${key}`, values), 'success', description);

  return {
    /** UC 4.2 step 6; QT-22 f tells of the merge suggestions the save opened. */
    showCreated: ({ code, createdMergeSuggestions }: ISavedPartner): void =>
      showDone(createdMergeSuggestions.length > 0 ? 'createdWithMerge' : 'created', { code }),
    /** UC 4.2, steps 3 and 4 of the edit: the partners it now looks like. */
    showSaved: ({ code, createdMergeSuggestions }: ISavedPartner): void => {
      const others = createdMergeSuggestions.map(({ other }) => other.code).join(', ');
      showDone(others ? 'savedWithMerge' : 'saved', { code, others });
    },
    /** QT-22 b: used in place of a new one. */
    showUsedExisting: (used: IPartnerWithSavedAlias): void => showToast(formatUsedPartner(used, t)),
    /**
     * UC 4.6 step 6. A row that added no partner is told above the cards, where its reason stays;
     * here only once the user has left them.
     */
    showImportRowDecided: (
      decided: IPartnerImportDecided,
      { isListLeft }: { isListLeft: boolean },
    ): void => {
      const { tone, text, more } = getPartnerImportDecision(decided, t);
      if (tone === 'success') showToast(text, tone, more);
      else if (isListLeft) showToast(text, 'destructive');
    },
    /** QT-33 d: the role the account of the journal line asks for. */
    showRoleAdded: ({ code }: TPartnerCode, role: TPartnerRole): void =>
      showDone('roleAdded', { code, role: t(`role.${role}`) }),
    /** QT-22 c. `filled`: a key of `toast.supplemented`. */
    showSupplemented: ({ code }: TPartnerCode, filled: 'taxCode' | 'address' | 'both'): void =>
      showDone(`supplemented.${filled}`, { code }),
    showDeactivated: ({ code }: TPartnerCode): void => showDone('deactivated', { code }),
    showReactivated: ({ code }: TPartnerCode): void => showDone('reactivated', { code }),
    showDeleted: ({ code }: TPartnerCode): void => showDone('deleted', { code }),
    /**
     * `action`: a key of `toast.bank`. `newDefault`: the account the flag went to by itself, as the
     * default was taken out of use (UC 4.5 step 5, QT-07 c). An account used again that comes back
     * as the default has just become it (QT-07 e): none out of use is. The CEOs are told of either,
     * and of an account added, once the partner is in the books (steps 3 and 5, QT-27.3 a, c).
     */
    showBankAccountDone: (
      action: 'added' | 'saved' | 'deactivated' | 'reactivated' | 'deleted',
      account: IPartnerBankAccount & Partial<IPartnerUsage>,
      newDefault?: IPartnerBankAccount,
    ): void => {
      const ending = getBankAccountEnding(account);
      const becameDefault = action === 'reactivated' && account.isDefault;
      const isForCeo = action === 'added' || becameDefault || newDefault !== undefined;
      const more = [
        ...(newDefault ? [t('toast.bank.defaultMoved', getBankAccountEnding(newDefault))] : []),
        ...(becameDefault ? [t('toast.bank.nowDefault', ending)] : []),
        ...(isForCeo && account.hasPostedEntry ? [t('toast.bank.ceoTold')] : []),
      ];
      showDone(`bank.${action}`, ending, more.join('. '));
    },
    showSettingSaved: ({ code }: TPartnerCode, company: Pick<ICodedRef, 'name'>): void =>
      showDone('settingSaved', { code, company: company.name }),
    /** UC 4.3 step 5. */
    showAliasRemoved: (name: string): void => showDone('aliasRemoved', { name }),
    /** UC 4.3 step 7. */
    showOldCodeRemoved: (code: string): void => showDone('oldCodeRemoved', { code }),
    /** FIN-21 UC-05 step 8. `failed`: how many of the files chosen were not attached. */
    showFilesAttached: (attached: number, failed: number): void =>
      failed > 0
        ? showToast(t('toast.filesAttachedInPart', { attached, failed }), 'warning')
        : showToast(t('toast.filesAttached', { attached })),
    /** FIN-21 UC-05 A3. */
    showFileSaved: (): void => showDone('fileSaved', {}),
    /** FIN-21 UC-07 A1. */
    showFileRemoved: (): void => showDone('fileRemoved', {}),
    /** UC 4.1 step 6: how many partners the file holds. */
    showExported: (count: number): void =>
      showToast(t('toast.exported', { count, total: formatVnNumber(count, 0) })),
    /** UC 4.1 step 8. */
    showGroupAdded: ({ code, name }: Pick<IPartnerGroup, 'code' | 'name'>): void =>
      showDone('group.added', { code, name }),
    showGroupSaved: ({ code }: Pick<IPartnerGroup, 'code'>): void =>
      showDone('group.saved', { code }),
    showGroupDeleted: ({ code }: Pick<IPartnerGroup, 'code'>): void =>
      showDone('group.deleted', { code }),
    /** UC 4.9 step 1: the pair now waits for an accountant. */
    showMergeSuggested: (first: TPartnerCode, second: TPartnerCode): void =>
      showDone('mergeSuggested', { first: first.code, second: second.code }),
    /** UC 4.9 step 7, with the reminder about MISA (QT-13.7 c): for whoever left the page. */
    showMerged: (decision: IPartnerMergeDecision): void => {
      const outcome = formatPartnerMergeOutcome(decision, decision.misaCompanies, t);
      if (outcome) showToast(outcome.merged, 'success', outcome.misaReminder);
    },
    /** UC 4.9 3a: the pair is remembered. */
    showMergeRejected: (first: TPartnerCode, second: TPartnerCode): void =>
      showDone('mergeRejected', { first: first.code, second: second.code }),
    /**
     * UC 4.10 steps 4 and 5: who decides next, or the code now in force. Told from the steps, not
     * from what the request waits for: the same press again says the same, whatever was decided
     * since. `isPageLeft`: the page that reminds of MISA (step 8) is gone, so this does.
     */
    showCodeChangeApproved: (
      change: IPartnerCodeChange,
      role: TPartnerCodeChangeStepRole,
      { isPageLeft }: { isPageLeft: boolean },
    ): void => {
      const { steps, newCode } = change;
      const step = t(`toast.codeChange.step.${role}`);
      const own = steps.findIndex((each) => each.role === role);
      const next = steps
        .slice(own + 1)
        .find(({ status }) => status !== EPartnerCodeChangeStepStatus.Skipped);
      if (next) {
        showDone('codeChange.passedOn', { step, next: formatCodeChangeStepActor(next, t) });
        return;
      }
      const misaReminder = isPageLeft ? formatCodeChangeMisaReminder(change, t) : undefined;
      showDone('codeChange.approved', { step, newCode }, misaReminder);
    },
    /** UC 4.10 4a, 5a. */
    showCodeChangeRejected: ({ oldCode, newCode }: IPartnerCodeChange): void =>
      showDone('codeChange.rejected', { oldCode, newCode }),
    /** UC 4.10 3d (MSG-CHUNG-45). */
    showCodeChangeWithdrawn: ({ oldCode, newCode }: IPartnerCodeChange): void =>
      showDone('codeChange.withdrawn', { oldCode, newCode }),
  };
};
