/**
 * A `@db.Date` column and the calendar date (`YYYY-MM-DD`) it stands for. Prisma hands such a
 * column over as midnight UTC of that day, and reads one the same way.
 */
export const toDateColumn = (date: string): Date => new Date(`${date}T00:00:00Z`);

export const fromDateColumn = (value: Date): string => value.toISOString().slice(0, 10);
