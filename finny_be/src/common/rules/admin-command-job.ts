/**
 * What the administration command can do (FIN-01 QT-48a c), as typed after `--job`, stored with a run
 * and with its control notice. Four of the five jobs of the specification are not built yet.
 */
export const EAdminCommandJob = { Unlock: 'unlock' } as const;

export type TAdminCommandJob = (typeof EAdminCommandJob)[keyof typeof EAdminCommandJob];
