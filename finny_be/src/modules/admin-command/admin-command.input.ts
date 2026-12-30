import { parseArgs } from 'node:util';
import { normalizeEmail } from '@finny/shared';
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
}

const JOBS = Object.values(EAdminCommandJob);
const REASONS = Object.values(EAdminsUnavailable);

const USAGE = `Usage:
  node dist/admin-command.js --job ${JOBS.join('|')} --run-by "<full name>" --signed-by "<full name>"
    --document-no <number> --document-date <YYYY-MM-DD> --email <email> --company <code> [--company <code>]
    [--admins-unavailable ${REASONS.join('|')}] (not with ${EAdminCommandJob.AssignCeo})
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
    };
  } catch (error) {
    throw misuse(error instanceof Error ? error.message : String(error));
  }
};

const isOneOf = <T extends string>(allowed: readonly T[], value: string): value is T =>
  (allowed as readonly string[]).includes(value);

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
  // The director role asks for no reason (QT-48 d): taking one would let the runner think it counted.
  if (adminsUnavailable !== null && job === EAdminCommandJob.AssignCeo) {
    throw misuse(`--admins-unavailable does not apply to --job ${EAdminCommandJob.AssignCeo}`);
  }
  return { ...text, job, companyCodes, adminsUnavailable };
};
