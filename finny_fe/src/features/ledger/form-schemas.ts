import { z } from 'zod';

// The messages are keys of the `ledger` namespace.

/**
 * "Từ ngày" and "Đến ngày" of "Sổ cái" and "Sổ chi tiết" (UC 4.7, 1c). The same day twice is a
 * range; a range that runs backwards is refused under "Đến ngày", in the words of design 4.7.
 */
export const ledgerDaysSchema = z
  .object({
    from: z.string().nullable(),
    to: z.string().nullable(),
  })
  .superRefine(({ from, to }, context) => {
    if (from === null)
      context.addIssue({ code: 'custom', path: ['from'], message: 'filter.dayRequired' });
    if (to === null)
      context.addIssue({ code: 'custom', path: ['to'], message: 'filter.dayRequired' });
    if (from !== null && to !== null && from > to) {
      context.addIssue({ code: 'custom', path: ['to'], message: 'filter.daysOrder' });
    }
  });

export type TLedgerDaysInput = z.infer<typeof ledgerDaysSchema>;
