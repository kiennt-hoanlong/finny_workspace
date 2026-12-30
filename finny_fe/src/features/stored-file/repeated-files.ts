/**
 * Whether two files hold the same bytes, whatever their names. Only files of one size are read. One
 * that can no longer be read, as it was moved since, is like none: sending it tells so.
 */
const haveSameContent = async (first: File, second: File): Promise<boolean> => {
  if (first.size !== second.size) return false;
  const read = await Promise.all([first.arrayBuffer(), second.arrayBuffer()]).catch(() => null);
  if (read === null) return false;
  const [one, other] = read.map((buffer) => new Uint8Array(buffer));
  return one?.every((byte, index) => byte === other?.[index]) ?? false;
};

/**
 * The files that hold the same content as one chosen before them, each with the first such file
 * (FIN-21 UC-05 E6): only that one is sent.
 */
export const findRepeatedFiles = async (
  files: readonly File[],
): Promise<ReadonlyMap<File, File>> => {
  const pairs = await Promise.all(
    files.map(async (file, place) => {
      const earlier = files.slice(0, place);
      const isSame = await Promise.all(earlier.map(async (each) => haveSameContent(each, file)));
      return { file, first: earlier.find((_, index) => isSame[index]) };
    }),
  );
  return new Map(pairs.flatMap(({ file, first }) => (first ? [[file, first] as const] : [])));
};
