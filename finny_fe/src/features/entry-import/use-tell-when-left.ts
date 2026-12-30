import { isApiError, useIsMounted } from '@/lib';
import { useToast } from '@mindra-ui';

const SESSION_ENDED = 401;

/**
 * For a write whose page may be left while it is on its way: a refusal is then told in a toast, as
 * there is no dialog any more to tell it in. An ended session leads to the login page by itself.
 */
export const useTellWhenLeft = (describe: (error: Error) => string) => {
  const isMounted = useIsMounted();
  const { showToast } = useToast();
  return (error: Error): void => {
    if (isMounted() || isApiError(error, SESSION_ENDED)) return;
    showToast(describe(error), 'destructive');
  };
};
