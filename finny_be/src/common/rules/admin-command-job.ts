/**
 * What the administration command can do (FIN-01 QT-48a c), as typed after `--job`, stored with a run
 * and with its control notice. Two of the five jobs of the specification are not built yet: changing
 * an email and handing over the administration.
 */
export const EAdminCommandJob = {
  Unlock: 'unlock',
  ReissuePassword: 'reissue-password',
  AssignCeo: 'assign-ceo',
} as const;

export type TAdminCommandJob = (typeof EAdminCommandJob)[keyof typeof EAdminCommandJob];
