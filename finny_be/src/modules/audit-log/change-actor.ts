import { ECompanyRole } from '@finny/shared';
import { ILastChange } from './audit-log.service';

/**
 * Who wrote the line, the role they did it by and when, as a "changed since read" refusal names
 * them (FIN-01 mục 6 dòng 7). `findRole` answers the role of the moment of the save, `null` when
 * it cannot be told: the sentence then names no role. Without a line, `fallback` is the only moment
 * known.
 */
export const describeChangeActor = async (
  line: ILastChange | null,
  fallback: Date,
  findRole: (line: ILastChange) => Promise<ECompanyRole | null>,
): Promise<[string, string, string]> => {
  if (!line) {
    return ['', '', fallback.toISOString()];
  }
  const role = line.actorId ? await findRole(line) : null;
  return [line.actorName ?? '', role ?? '', line.occurredAt.toISOString()];
};
