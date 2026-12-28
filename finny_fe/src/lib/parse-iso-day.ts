import { createParser } from 'nuqs';

import { readIsoDate } from '@mindra-ui';

/**
 * A day of the address, `yyyy-mm-dd`. Anything that is no real day, as in an address edited by
 * hand, is no day at all: nothing is filtered by it, and it is never sent.
 */
export const parseAsIsoDay = createParser({ parse: readIsoDate, serialize: (day: string) => day });
