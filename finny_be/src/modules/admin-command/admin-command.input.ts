import { parseArgs } from 'node:util';
import { ECompanyRole, normalizeEmail } from '@finny/shared';
import { z } from 'zod';
import { EAdminCommandJob, TAdminCommandJob } from '../../common/rules/admin-command-job';
import { ADMIN_COMMAND_TEXT, AdminCommandStop } from './admin-command.report';
import { tidyText } from './admin-command.rules';

/** Why the document says the other administrators cannot do it on screen (FIN-01 QT-48 b). */
export const EAdminsUnavailable = {
  ForgotPassword: 'forgot-password',
  LongAbsence: 'long-absence',
} as const;

export type TAdminsUnavailable = (typeof EAdminsUnavailable)[keyof typeof EAdminsUnavailable];

/** What was typed, before anything is checked. */
export interface IAdminCommandArguments {
  job?: string;
  runBy?: string;
  signedBy?: string;
  documentNo?: string;
  documentDate?: string;
  email?: string;
  companies?: string[];
  adminsUnavailable?: string;
  name?: string;
  removeRoles?: string[];
}

/** A role to take away, as the document writes it. */
export interface IRemovalInput {
  companyCode: string;
  role: ECompanyRole;
}

export interface IAdminCommand {
  job: TAdminCommandJob;
  runBy: string;
  signedBy: string;
  documentNo: string;
  /** `YYYY-MM-DD`. */
  documentDate: string;
  email: string;
  /** In the order of the document, each once. */
  companyCodes: string[];
  /** `null`: the document does not say so. */
  adminsUnavailable: TAdminsUnavailable | null;
  /** The full name for an account to add; `null` when it was not typed. */
  name: string | null;
  /** Each once. */
  removals: IRemovalInput[];
}

const JOBS = Object.values(EAdminCommandJob);
const REASONS = Object.values(EAdminsUnavailable);
const ROLES = Object.values(ECompanyRole);

/** The jobs an option means something to; typed with another one, it is refused, not ignored. */
const NAME_JOBS: readonly TAdminCommandJob[] = [EAdminCommandJob.GrantAdmin];
const REMOVAL_JOBS: readonly TAdminCommandJob[] = [
  EAdminCommandJob.GrantAdmin,
  EAdminCommandJob.AssignCeo,
];

const USAGE = `Usage:
  node dist/admin-command.js --job ${JOBS.join('|')} --run-by "<full name>" --signed-by "<full name>"
    --document-no <number> --document-date <YYYY-MM-DD> --email <email> --company <code> [--company <code>]
    [--admins-unavailable ${REASONS.join('|')}]
    [--name "<full name>"]                 ${NAME_JOBS.join(', ')}: who has no account yet
    [--remove-role <company code>:<role>]  ${REMOVAL_JOBS.join(', ')}: once for each role to take away
      roles: ${ROLES.join(', ')}
Carries out a paper document signed by a general director (FIN-01 QT-48); see docs/operations.md, 14.`;

/** Something is written in a way the command cannot read. */
const misuse = (reason: string): AdminCommandStop => new AdminCommandStop([reason, USAGE]);

export const readAdminCommandArguments = (argv: string[]): IAdminCommandArguments => {
  try {
    const { values } = parseArgs({
      args: argv,
      options: {
        job: { type: 'string' },
        'run-by': { type: 'string' },
        'signed-by': { type: 'string' },
        'document-no': { type: 'string' },
        'document-date': { type: 'string' },
        email: { type: 'string' },
        company: { type: 'string', multiple: true },
        'admins-unavailable': { type: 'string' },
        name: { type: 'string' },
        'remove-role': { type: 'string', multiple: true },
      },
    });
    return {
      job: values.job,
      runBy: values['run-by'],
      signedBy: values['signed-by'],
      documentNo: values['document-no'],
      documentDate: values['document-date'],
      email: values.email,
      companies: values.company,
      adminsUnavailable: values['admins-unavailable'],
      name: values.name,
      removeRoles: values['remove-role'],
    };
  } catch (error) {
    throw misuse(error instanceof Error ? error.message : String(error));
  }
};

const isOneOf = <T extends string>(allowed: readonly T[], value: string): value is T =>
  (allowed as readonly string[]).includes(value);

const parseRemoval = (typed: string): IRemovalInput => {
  const text = tidyText(typed);
  const colon = text.lastIndexOf(':');
  const [companyCode, role] = [text.slice(0, colon).trim(), text.slice(colon + 1).trim()];
  if (colon < 1 || companyCode === '' || !isOneOf(ROLES, role)) {
    throw misuse(`--remove-role must be <company code>:<role>, not "${text}"`);
  }
  return { companyCode, role };
};

const parseRemovals = (job: TAdminCommandJob, typed: string[]): IRemovalInput[] => {
  if (typed.length > 0 && !REMOVAL_JOBS.includes(job)) {
    throw misuse(`--remove-role does not go with --job ${job}`);
  }
  const removals = typed.map(parseRemoval);
  return removals.filter(
    ({ companyCode, role }, index) =>
      removals.findIndex((other) => other.companyCode === companyCode && other.role === role) ===
      index,
  );
};

const parseName = (job: TAdminCommandJob, typed: string | undefined): string | null => {
  if (typed !== undefined && !NAME_JOBS.includes(job)) {
    throw misuse(`--name does not go with --job ${job}`);
  }
  return tidyText(typed ?? '') || null;
};

/** What the document must say (Bảng 3.4 step 2), as 3a names it, in the order it is asked for. */
const REQUIRED = [
  ['runBy', 'họ tên người chạy lệnh'],
  ['signedBy', 'họ tên người ký'],
  ['documentNo', 'số văn bản'],
  ['documentDate', 'ngày văn bản'],
  ['job', 'việc cần làm'],
  ['email', 'email người được giao'],
] as const satisfies readonly (readonly [keyof IAdminCommandArguments, string])[];

/** Checks and tidies what was typed. Stops on everything missing at once, then on what is wrong. */
export const parseAdminCommand = (typed: IAdminCommandArguments): IAdminCommand => {
  const text = {
    job: tidyText(typed.job ?? ''),
    runBy: tidyText(typed.runBy ?? ''),
    signedBy: tidyText(typed.signedBy ?? ''),
    documentNo: tidyText(typed.documentNo ?? ''),
    documentDate: tidyText(typed.documentDate ?? ''),
    email: normalizeEmail(typed.email ?? ''),
  };
  const companyCodes = [...new Set((typed.companies ?? []).map(tidyText))].filter(Boolean);
  const missing: string[] = REQUIRED.filter(([field]) => text[field] === '').map(([, name]) =>
    ADMIN_COMMAND_TEXT.missing(name),
  );
  // Not in the list of 3a; the project owner chose it on 2026-12-25 (story US-15, question 1).
  if (companyCodes.length === 0) {
    missing.push(ADMIN_COMMAND_TEXT.missing('pháp nhân'));
  }
  if (missing.length > 0) {
    throw new AdminCommandStop(missing);
  }
  const { job } = text;
  if (!isOneOf(JOBS, job)) {
    throw misuse(`--job must be one of: ${JOBS.join(', ')}`);
  }
  if (!z.iso.date().safeParse(text.documentDate).success) {
    throw misuse('--document-date must be a real day, written YYYY-MM-DD');
  }
  const adminsUnavailable = typed.adminsUnavailable ?? null;
  if (adminsUnavailable !== null && !isOneOf(REASONS, adminsUnavailable)) {
    throw misuse(`--admins-unavailable must be one of: ${REASONS.join(', ')}`);
  }
  return {
    ...text,
    job,
    companyCodes,
    adminsUnavailable,
    name: parseName(job, typed.name),
    removals: parseRemovals(job, typed.removeRoles ?? []),
  };
};
