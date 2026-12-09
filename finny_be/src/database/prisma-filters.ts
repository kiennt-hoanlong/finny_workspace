/** `contains` becomes LIKE, and Prisma leaves its wildcards in place: match them literally. */
export const escapeLikePattern = (value: string): string => value.replace(/[\\%_]/g, '\\$&');
