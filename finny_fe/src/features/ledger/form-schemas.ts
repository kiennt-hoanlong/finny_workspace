import { z } from 'zod';

import { dayBoxSchema } from '@/lib';
import { readIsoDate } from '@mindra-ui';

// The messages are keys of the `ledger` namespace.

/**
 * "Từ ngày" and "Đến ngày" of "Sổ cái" and "Sổ chi tiết" (UC 4.7, 1c). The same day twice is a
 * range; a text that is no real day is refused under its own box, and a range that runs backwards under "Đến ngày", in the words of design 4.7.
 */
export const ledgerDaysSchema = z
  .object({
    from: dayBoxSchema,
    to: dayBoxSchema,
  })
  .superRefine(({ from, to }, context) => {
    if (from === null)
      context.addIssue({ code: 'custom', path: ['from'], message: 'filter.dayRequired' });
    if (to === null)
      context.addIssue({ code: 'custom', path: ['to'], message: 'filter.dayRequired' });
    const [firstDay, lastDay] = [readIsoDate(from), readIsoDate(to)];
    if (firstDay !== null && lastDay !== null && firstDay > lastDay) {
      context.addIssue({ code: 'custom', path: ['to'], message: 'filter.daysOrder' });
    }
  });

export type TLedgerDaysInput = z.infer<typeof ledgerDaysSchema>;
