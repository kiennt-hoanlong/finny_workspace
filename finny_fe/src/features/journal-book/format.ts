/** A calendar day `yyyy-mm-dd` as the month the books name a period by: `10/2027`. */
export const formatPeriodMonth = (day: string): string => `${day.slice(5, 7)}/${day.slice(0, 4)}`;
