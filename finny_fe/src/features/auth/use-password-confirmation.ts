import { useRef, useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useMutation } from '@tanstack/react-query';

import { hasErrorCode, isApiError } from '@/lib';

import { PASSWORD_REFUSAL_CODES } from './format';

import type { IConfirmPasswordDialogProps } from './types';

interface IPasswordConfirmationOptions<TVariables, TData> {
  mutationFn: (variables: TVariables, password: string) => Promise<TData>;
  /** Given what was sent: by the time of the answer something else may be asked about. */
  onSuccess?: (data: TData, variables: TVariables) => void;
  /**
   * Called when the backend refuses the action itself, not the password: the dialog closes, since
   * another password would not help. Return `false` to keep it open, when the dialog itself
   * says why. Without it every failure stays in the dialog.
   */
  onRefusal?: (error: unknown) => boolean;
}

const PASSWORD_CODES: EApiErrorCode[] = [
  ...PASSWORD_REFUSAL_CODES,
  EApiErrorCode.PasswordConfirmationRequired,
];

/** One question. Asked again about the same thing, it is another one. */
interface IAsked<TVariables> {
  variables: TVariables;
}

interface IPasswordConfirmation<TVariables> {
  ask: (variables: TVariables) => void;
  dialog: IConfirmPasswordDialogProps;
}

/**
 * Runs an action the backend marks as sensitive (FIN-01 QT-03b): asks for the user's own
 * password in `ConfirmPasswordDialog` and passes it to `mutationFn`. The dialog stays open on a
 * refusal of the password and closes on success. An answer closes the question it was sent from and
 * no other: closed while it was on its way, another may have been asked since.
 *
 * The password does not go through the variables of the mutation, which the mutation cache
 * keeps: it waits in a ref for the one call and is dropped when the call ends.
 */
export const usePasswordConfirmation = <TVariables, TData>({
  mutationFn,
  onSuccess,
  onRefusal,
}: IPasswordConfirmationOptions<TVariables, TData>): IPasswordConfirmation<TVariables> => {
  const [asked, setAsked] = useState<IAsked<TVariables> | null>(null);
  const password = useRef('');
  const settle = (sent: IAsked<TVariables>): void => setAsked((now) => (now === sent ? null : now));
  const { mutate, reset, error, isPending, submittedAt } = useMutation({
    mutationFn: async ({ variables }: IAsked<TVariables>) =>
      mutationFn(variables, password.current),
    onSettled: () => {
      password.current = '';
    },
    onSuccess: (data, sent) => {
      settle(sent);
      onSuccess?.(data, sent.variables);
    },
    onError: (failure, sent) => {
      if (!onRefusal || !isApiError(failure) || hasErrorCode(failure, ...PASSWORD_CODES)) return;
      if (onRefusal(failure)) settle(sent);
    },
  });

  return {
    ask: (variables) => {
      reset();
      setAsked({ variables });
    },
    dialog: {
      isOpen: asked !== null,
      error,
      isPending,
      attemptedAt: submittedAt,
      onCancel: () => setAsked(null),
      onConfirm: (value) => {
        if (!asked) return;
        password.current = value;
        mutate(asked);
      },
    },
  };
};
