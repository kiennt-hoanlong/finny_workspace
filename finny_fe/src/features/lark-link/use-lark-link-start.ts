import { usePasswordConfirmation } from '@/features/auth';

import { startLarkLink } from './api';
import { leaveForLark } from './leave';

/**
 * "Đăng nhập Lark" and "Đổi tài khoản Lark" (FIN-04 UC-03, step 3): the password is asked again,
 * and only once it is right does the browser leave for the page of Lark. Lark then sends the
 * person back to the return page.
 */
export const useLarkLinkStart = () =>
  usePasswordConfirmation<undefined, { authorizeUrl: string }>({
    mutationFn: async (_variables, password) => startLarkLink(password),
    onSuccess: ({ authorizeUrl }) => leaveForLark(authorizeUrl),
  });
