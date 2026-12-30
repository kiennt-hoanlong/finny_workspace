/**
 * Whether `current` already holds `changes`: a save or a decision sent again finds it done and
 * writes nothing twice (FIN-03 mục 6). A field left out is not asked about.
 */
export const isAlreadySaved = <T extends object>(current: T, changes: Partial<T>): boolean =>
  (Object.keys(changes) as (keyof T)[]).every(
    (field) => changes[field] === undefined || changes[field] === current[field],
  );

/** Whether a save sends none of these fields. */
export const isLeftOut = (fields: object): boolean =>
  Object.values(fields).every((value) => value === undefined);
