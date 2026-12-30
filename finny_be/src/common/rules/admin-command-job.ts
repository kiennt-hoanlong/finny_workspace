/**
 * What the administration command can do (FIN-01 QT-48a c), as typed after `--job`, stored with a run
 * and with its control notice. The fifth job of the specification, changing an email, is not built.
 */
export const EAdminCommandJob = {
  Unlock: 'unlock',
  ReissuePassword: 'reissue-password',
  GrantAdmin: 'grant-admin',
  AssignCeo: 'assign-ceo',
} as const;

export type TAdminCommandJob = (typeof EAdminCommandJob)[keyof typeof EAdminCommandJob];
