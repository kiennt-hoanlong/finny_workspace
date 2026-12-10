import { composeResendReport, composeSetupReport } from './setup-report';

describe('what the setup script tells whoever runs it', () => {
  it('says nothing changed on a database that is already set up', () => {
    expect(composeSetupReport({ isAlreadySetUp: true, failedEmails: [] })).toEqual({
      lines: ['Finny is already set up: nothing was changed.'],
      exitCode: 0,
    });
  });

  it('ends well when every temporary password was mailed', () => {
    const report = composeSetupReport({ isAlreadySetUp: false, failedEmails: [] });

    expect(report.exitCode).toBe(0);
    expect(report.lines.join(' ')).toContain('mailed to every account');
  });

  it('names every mailbox that got nothing, and ends with an error', () => {
    const report = composeSetupReport({
      isAlreadySetUp: false,
      failedEmails: ['qc@mindra.vn', 'quantri@mindra.vn'],
    });

    expect(report.exitCode).toBe(2);
    expect(report.lines.join(' ')).toContain(
      'could NOT be mailed to: qc@mindra.vn, quantri@mindra.vn',
    );
  });

  it.each([
    [{ isMailed: true, failedNotices: 0 }, 0, 'was mailed to quantri@mindra.vn'],
    [{ isMailed: false, failedNotices: 0 }, 2, 'could NOT be mailed to quantri@mindra.vn'],
    [{ isMailed: true, failedNotices: 1 }, 2, '1 control notice(s)'],
  ])('reports a reissue that ended as %o', (outcome, exitCode, text) => {
    const report = composeResendReport('quantri@mindra.vn', outcome);

    expect(report.exitCode).toBe(exitCode);
    expect(report.lines.join(' ')).toContain(text);
  });
});
