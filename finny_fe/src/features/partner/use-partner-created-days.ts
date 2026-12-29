import { isRangeBackwards } from '@/lib';
import { useDayFilter } from '@mindra-ui';

import { usePartnerListParams } from './use-partner-list';

/**
 * "Ngày tạo" of the partner list: the partners created from one day to another (UC 4.1 step 4), both
 * days kept in the URL. A range that runs backwards goes there too, so its sentence outlives a
 * reload; the list is then asked for without days (`toPartnerListFilter`). A change goes back to
 * page 1, as every filter does.
 */
export const usePartnerCreatedDays = () => {
  const [{ createdFrom, createdTo }, setParams] = usePartnerListParams();
  const from = useDayFilter({
    day: createdFrom,
    onDayChange: (day) => {
      void setParams({ createdFrom: day, page: null });
    },
  });
  const to = useDayFilter({
    day: createdTo,
    onDayChange: (day) => {
      void setParams({ createdTo: day, page: null });
    },
  });

  return {
    /** The state of each box, for its `DayFilterBox`. */
    from,
    to,
    createdFrom,
    createdTo,
    isBackwards: isRangeBackwards({ from: createdFrom, to: createdTo }),
    /** Either box holds something, a text that is no day included. */
    hasEntry: createdFrom !== null || createdTo !== null || from.hasDraft || to.hasDraft,
    /** Drops the texts that are no day: the boxes then show the days of the URL again. */
    dropDrafts: (): void => {
      from.dropDraft();
      to.dropDraft();
    },
  };
};

export type TPartnerCreatedDays = ReturnType<typeof usePartnerCreatedDays>;
