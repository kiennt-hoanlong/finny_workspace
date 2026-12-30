import { AdminCommandStop } from './admin-command.report';
import { runAdminCommand } from './admin-command.runner';

const OUTCOME = {
  job: 'unlock',
  accountName: 'Trưởng bộ phận QC',
  email: 'qc@mindra.vn',
  companyNames: ['Mindra'],
  documentNo: '12/2027',
  isMailed: true,
  failedNotices: 0,
  failedOtherNotices: 0,
};
const UNLOCKED =
  'Đã mở khóa tài khoản của Trưởng bộ phận QC tại Mindra và gửi mật khẩu tạm mới theo văn bản số 12/2027\n';

describe('one run of the administration command', () => {
  const run = jest.fn();
  const close = jest.fn();
  const open = jest.fn();
  let printed: string[];
  let complained: string[];

  beforeEach(() => {
    jest.resetAllMocks();
    [printed, complained] = [[], []];
    jest.spyOn(process.stdout, 'write').mockImplementation((text) => {
      printed.push(String(text));
      return true;
    });
    jest.spyOn(process.stderr, 'write').mockImplementation((text) => {
      complained.push(String(text));
      return true;
    });
    open.mockResolvedValue({ get: () => ({ run }), close });
    run.mockResolvedValue(OUTCOME);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('prints what was done and closes the application', async () => {
    expect(await runAdminCommand(['--job', 'unlock'], open)).toBe(0);

    expect(run).toHaveBeenCalledWith(expect.objectContaining({ job: 'unlock' }));
    expect(printed).toEqual([UNLOCKED]);
    expect(complained).toEqual([]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it.each([
    [0, true],
    [2, false],
  ])('keeps exit code %i when the application does not close cleanly', async (code, isMailed) => {
    run.mockResolvedValue({ ...OUTCOME, isMailed });
    close.mockRejectedValue(new Error('redis is gone'));

    // Code 1 would tell the runner that nothing was changed.
    expect(await runAdminCommand([], open)).toBe(code);

    expect(printed).toHaveLength(1);
    expect(complained).toEqual([expect.stringContaining('redis is gone')]);
  });

  it.each([
    ['a stop', new AdminCommandStop(['Lý do một', 'Lý do hai']), 'Lý do một\nLý do hai\n'],
    ['a failure', new Error('database is gone'), 'Error: database is gone\n'],
  ])('answers 1 to %s, says why and still closes', async (_what, error, text) => {
    run.mockRejectedValue(error);

    expect(await runAdminCommand([], open)).toBe(1);

    expect(printed).toEqual([]);
    expect(complained).toEqual([text]);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('does not start the application for arguments it cannot read', async () => {
    expect(await runAdminCommand(['--unknown'], open)).toBe(1);

    expect(open).not.toHaveBeenCalled();
    expect(complained.join('')).toContain('Usage:');
  });
});
