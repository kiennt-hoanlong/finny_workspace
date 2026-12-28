/**
 * What a date box may hold that is no real day (FIN-02 US-02, MSG-CHUNG-16): dd/mm/yyyy, a day off the
 * calendar, and a day with a time. A write takes none of them and keeps what it had.
 */
export const UNREAL_DAYS = ['31/06/2027', '2027-06-31', '2027-02-29', '2027-06-30T10:00:00Z'];
