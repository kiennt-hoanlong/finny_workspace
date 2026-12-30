import { useState } from 'react';

import { isHeldByPartner } from '@finny/shared';

import type { IPartner } from '@finny/shared';

/**
 * UC 4.5, 3g (QT-27.1 e): an account whose holder is not the partner is saved only once the user,
 * asked to call the partner first, says so ("Vẫn lưu"). "Không" goes back to the dialog with what
 * was typed. `savedHolder`: the holder a saved account has, asked about when it was saved; left as it
 * is, it is not asked about again. The question stops nobody, so the backend does not ask it.
 */
export const useAccountHolderQuestion = <TInput extends { accountHolder: string }>(
  partner: Pick<IPartner, 'name' | 'aliases'>,
  onSave: (input: TInput) => void,
  savedHolder: string | null = null,
) => {
  const [asked, setAsked] = useState<TInput | null>(null);

  return {
    /** Saves, or asks first. */
    save: (input: TInput): void => {
      const { accountHolder } = input;
      if (accountHolder === savedHolder || isHeldByPartner(accountHolder, partner)) onSave(input);
      else setAsked(input);
    },
    /** The props of `AccountHolderQuestion`. */
    question: {
      isOpen: asked !== null,
      onCancel: (): void => setAsked(null),
      onConfirm: (): void => {
        if (asked === null) return;
        setAsked(null);
        onSave(asked);
      },
    },
  };
};
