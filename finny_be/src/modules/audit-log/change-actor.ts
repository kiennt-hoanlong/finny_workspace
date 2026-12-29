import { ILastChange } from './audit-log.service';

/**
 * Who wrote the line, their role at the company and when, as a "changed since read" refusal names
 * them (FIN-01 mục 6 dòng 7). The log keeps no role and nothing in Finny picks one of several: the
 * role is named only when the person holds exactly one there. Without a line, `fallback` is the
 * only moment known.
 */
export const describeChangeActor = async (
  line: Omit<ILastChange, 'companyId'> | null,
  fallback: Date,
  findRoles: (actorId: string) => Promise<readonly string[]>,
): Promise<[string, string, string]> => {
  if (!line) {
    return ['', '', fallback.toISOString()];
  }
  const roles = line.actorId ? await findRoles(line.actorId) : [];
  const [role] = roles;
  return [
    line.actorName ?? '',
    roles.length === 1 && role ? role : '',
    line.occurredAt.toISOString(),
  ];
};
