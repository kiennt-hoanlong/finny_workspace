import { IResendOutcome, ISetupOutcome } from './initial-setup.service';

export interface ISetupReport {
  lines: string[];
  /** 0 when all went through, 2 when something the runner has to act on did not. */
  exitCode: number;
}

const ACTION_NEEDED = 2;

export const composeSetupReport = ({
  isAlreadySetUp,
  failedEmails,
}: ISetupOutcome): ISetupReport => {
  if (isAlreadySetUp) {
    return { lines: ['Finny is already set up: nothing was changed.'], exitCode: 0 };
  }
  const saved =
    'Setup done: companies, departments, accounts, roles and the permission matrix are saved.';
  if (failedEmails.length === 0) {
    return { lines: [saved, 'A temporary password was mailed to every account.'], exitCode: 0 };
  }
  return {
    lines: [
      saved,
      `The temporary password could NOT be mailed to: ${failedEmails.join(', ')}.`,
      'Check the mail settings (MAIL_*), then issue new passwords (see docs/operations.md, 8).',
    ],
    exitCode: ACTION_NEEDED,
  };
};

export const composeResendReport = (
  email: string,
  { isMailed, failedNotices }: IResendOutcome,
): ISetupReport => {
  const lines: string[] = [];
  if (failedNotices > 0) {
    lines.push(
      `${failedNotices} control notice(s) to the general directors could NOT be mailed: tell them yourself.`,
    );
  }
  if (isMailed) {
    lines.push(`A new temporary password was mailed to ${email}.`);
  } else {
    lines.push(
      `The new temporary password could NOT be mailed to ${email}.`,
      'The old one no longer works. Check the mail settings (MAIL_*) and run this again.',
    );
  }
  return { lines, exitCode: isMailed && failedNotices === 0 ? 0 : ACTION_NEEDED };
};
