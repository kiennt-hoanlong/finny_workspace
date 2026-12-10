import { useRef, useState } from 'react';

import { useMutation } from '@tanstack/react-query';

import type { IConfirmPasswordDialogProps } from './types';

interface IPasswordConfirmationOptions<TVariables, TData> {
  mutationFn: (variables: TVariables, password: string) => Promise<TData>;
  onSuccess?: (data: TData) => void;
}

interface IPasswordConfirmation<TVariables> {
  ask: (variables: TVariables) => void;
  dialog: IConfirmPasswordDialogProps;
}

/**
 * Runs an action the backend marks as sensitive (FIN-01 QT-03b): asks for the user's own
 * password in `ConfirmPasswordDialog` and passes it to `mutationFn`. The dialog stays open on a
 * refusal and closes on success.
 *
 * The password does not go through the variables of the mutation, which the mutation cache
 * keeps: it waits in a ref for the one call and is dropped when the call ends.
 */
export const usePasswordConfirmation = <TVariables, TData>({
  mutationFn,
  onSuccess,
}: IPasswordConfirmationOptions<TVariables, TData>): IPasswordConfirmation<TVariables> => {
  const [asked, setAsked] = useState<{ variables: TVariables } | null>(null);
  const password = useRef('');
  const { mutate, reset, error, isPending, submittedAt } = useMutation({
    mutationFn: async (variables: TVariables) => mutationFn(variables, password.current),
    onSettled: () => {
      password.current = '';
    },
    onSuccess: (data) => {
      setAsked(null);
      onSuccess?.(data);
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
        mutate(asked.variables);
      },
    },
  };
};
