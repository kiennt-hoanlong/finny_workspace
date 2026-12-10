import { z } from 'zod';

import { apiClient } from '@/lib';

import type { IScreenCheckInput } from '@finny/shared';

/**
 * FIN-01 NFR 11: `null` when the user may open the page. A refusal is `403 PERMISSION_DENIED`, and
 * the server logs it as a rejected access.
 */
export const checkScreenAccess = (input: IScreenCheckInput): Promise<null> =>
  apiClient('/access/screen-checks', z.null(), {
    method: 'POST',
    body: JSON.stringify(input),
  });
