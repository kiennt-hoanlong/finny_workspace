/**
 * Index one step away from `from` among `length` items, wrapping around both ends. With
 * nothing focused yet (`from` = -1), stepping forward gives the first item, back the last.
 */
export const getWrappedIndex = (from: number, step: 1 | -1, length: number): number => {
  if (from < 0) return step === 1 ? 0 : length - 1;
  return (from + step + length) % length;
};
