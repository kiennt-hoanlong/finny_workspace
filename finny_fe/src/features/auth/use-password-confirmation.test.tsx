import { EApiErrorCode } from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { ApiError } from '@/lib';

import { usePasswordConfirmation } from './use-password-confirmation';

import type { ReactNode } from 'react';

const queryClient = new QueryClient();
const Wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

/** The action held back until the test answers it, by what it was asked for. */
const renderHeld = () => {
  const held = new Map<string, PromiseWithResolvers<string>>();
  const passwords: string[] = [];
  const onSuccess = vi.fn();
  const onRefusal = vi.fn(() => true);
  const hook = renderHook(
    () =>
      usePasswordConfirmation({
        mutationFn: async (name: string, password: string) => {
          passwords.push(password);
          const answer = Promise.withResolvers<string>();
          held.set(name, answer);
          return answer.promise;
        },
        onSuccess,
        onRefusal,
      }),
    { wrapper: Wrapper },
  );
  const send = async (name: string, password: string): Promise<void> => {
    act(() => hook.result.current.ask(name));
    act(() => hook.result.current.dialog.onConfirm(password));
    await waitFor(() => expect(held.has(name)).toBe(true));
  };
  return { ...hook, held, passwords, onSuccess, onRefusal, send };
};

const refused = new ApiError(409, 'refused', { code: EApiErrorCode.LastHolder });

describe('usePasswordConfirmation', () => {
  it('closes on success, and says what was asked for', async () => {
    const { result, held, onSuccess, send } = renderHeld();
    await send('A', 'secret-a');

    act(() => held.get('A')?.resolve('done'));

    await waitFor(() => expect(result.current.dialog.isOpen).toBe(false));
    expect(onSuccess).toHaveBeenCalledWith('done', 'A');
  });

  it.each([
    ['done', (answer?: PromiseWithResolvers<string>) => answer?.resolve('done')],
    ['refused', (answer?: PromiseWithResolvers<string>) => answer?.reject(refused)],
  ])('TC-06 E50 a question left, then %s, leaves the one asked since open', async (how, settle) => {
    const { result, held, onSuccess, onRefusal, send } = renderHeld();
    await send('A', 'secret-a');
    act(() => result.current.dialog.onCancel());
    act(() => result.current.ask('B'));

    act(() => settle(held.get('A')));

    const told = how === 'done' ? onSuccess : onRefusal;
    await waitFor(() => expect(told).toHaveBeenCalledOnce());
    expect(result.current.dialog.isOpen).toBe(true);
    expect(result.current.dialog.error).toBeNull();
  });

  it('TC-06 E50 the same thing asked again is another question', async () => {
    const { result, held, onSuccess, passwords, send } = renderHeld();
    await send('A', 'secret-a');
    act(() => result.current.dialog.onCancel());
    act(() => result.current.ask('A'));

    act(() => held.get('A')?.resolve('done'));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
    expect(result.current.dialog.isOpen).toBe(true);

    held.clear();
    act(() => result.current.dialog.onConfirm('secret-b'));
    await waitFor(() => expect(passwords).toEqual(['secret-a', 'secret-b']));
  });
});
