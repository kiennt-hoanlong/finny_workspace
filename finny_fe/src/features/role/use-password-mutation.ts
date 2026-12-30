import { useRef } from 'react';

import { useMutation } from '@tanstack/react-query';

interface IPasswordMutationOptions<TVariables, TData> {
  mutationFn: (variables: TVariables, password: string) => Promise<TData>;
  onSuccess?: (data: TData, variables: TVariables) => void;
  onError?: (error: unknown) => void;
}

/**
 * A write that may carry the caller's password (FIN-01 QT-03b), sent from a form of its own. As
 * in `usePasswordConfirmation`, the password waits in a ref for the one call and is never a
 * variable of the mutation, which the mutation cache keeps.
 */
export const usePasswordMutation = <TVariables, TData>({
  mutationFn,
  onSuccess,
  onError,
}: IPasswordMutationOptions<TVariables, TData>) => {
  const password = useRef('');
  const { mutate, reset, error, isPending, submittedAt } = useMutation({
    mutationFn: async (variables: TVariables) => mutationFn(variables, password.current),
    onSettled: () => {
      password.current = '';
    },
    onSuccess,
    onError,
  });

  return {
    error,
    isPending,
    attemptedAt: submittedAt,
    reset,
    /** `value` is empty when the action needs no password this time. */
    submit: (variables: TVariables, value = '') => {
      password.current = value;
      mutate(variables);
    },
  };
};
