import { EAdminCommandJob } from '../../common/rules/admin-command-job';
import {
  EAdminsUnavailable,
  IAdminCommandArguments,
  parseAdminCommand,
  readAdminCommandArguments,
} from './admin-command.input';
import { AdminCommandStop } from './admin-command.report';

const COMPLETE: IAdminCommandArguments = {
  job: 'unlock',
  runBy: 'Kỹ sư trực',
  signedBy: 'Tổng giám đốc Hoàn Long',
  documentNo: '12/2027',
  documentDate: '2027-01-04',
  email: 'qc@mindra.vn',
  companies: ['MDR'],
};

const linesOf = (run: () => unknown): string[] => {
  try {
    run();
  } catch (error) {
    if (error instanceof AdminCommandStop) {
      return error.lines;
    }
    throw error;
  }
  throw new Error('The command did not stop');
};
const stopOf = (over: Partial<IAdminCommandArguments>): string[] =>
  linesOf(() => parseAdminCommand({ ...COMPLETE, ...over }));

describe('the arguments of the administration command', () => {
  it('reads them from the command line, a company as often as it is named', () => {
    expect(
      readAdminCommandArguments([
        '--job=unlock',
        '--run-by',
        'Kỹ sư trực',
        '--signed-by',
        'Tổng giám đốc Hoàn Long',
        '--document-no',
        '12/2027',
        '--document-date',
        '2027-01-04',
        '--email',
        'qc@mindra.vn',
        '--company',
        'HL',
        '--company',
        'MDR',
        '--admins-unavailable',
        'long-absence',
      ]),
    ).toEqual({ ...COMPLETE, companies: ['HL', 'MDR'], adminsUnavailable: 'long-absence' });
  });

  it.each([[['--unknown', 'x']], [['unlock']], [['--email']]])(
    'answers how to use it to arguments it does not know: %j',
    (argv) => {
      expect(linesOf(() => readAdminCommandArguments(argv)).join('\n')).toContain('Usage:');
    },
  );

  it('tidies what was typed', () => {
    expect(
      parseAdminCommand({
        ...COMPLETE,
        runBy: '  Kỹ sư \n trực ',
        documentNo: ' 05/2027/VB-HL ',
        email: ' QC@Mindra.vn ',
        companies: [' MDR ', 'HL', 'MDR', ' '],
      }),
    ).toEqual({
      job: EAdminCommandJob.Unlock,
      runBy: 'Kỹ sư trực',
      signedBy: 'Tổng giám đốc Hoàn Long',
      documentNo: '05/2027/VB-HL',
      documentDate: '2027-01-04',
      email: 'qc@mindra.vn',
      companyCodes: ['MDR', 'HL'],
      adminsUnavailable: null,
      name: null,
      removals: [],
    });
  });

  it.each([EAdminsUnavailable.ForgotPassword, EAdminsUnavailable.LongAbsence])(
    'takes what the document says of the other administrators: %s',
    (reason) => {
      expect(parseAdminCommand({ ...COMPLETE, adminsUnavailable: reason }).adminsUnavailable).toBe(
        reason,
      );
    },
  );

  it('reads who has no account yet and the roles to take away, each once', () => {
    const typed = readAdminCommandArguments([
      '--name= Người  mới ',
      '--remove-role=HL:ACCOUNTANT',
      '--remove-role',
      ' MDR : CASHIER',
      '--remove-role=HL:ACCOUNTANT',
    ]);

    expect(parseAdminCommand({ ...typed, ...COMPLETE, job: 'grant-admin' })).toMatchObject({
      name: 'Người mới',
      removals: [
        { companyCode: 'HL', role: 'ACCOUNTANT' },
        { companyCode: 'MDR', role: 'CASHIER' },
      ],
    });
  });

  describe('something the document must have is missing (3a, R01)', () => {
    it.each<[keyof IAdminCommandArguments, string]>([
      ['runBy', 'họ tên người chạy lệnh'],
      ['signedBy', 'họ tên người ký'],
      ['documentNo', 'số văn bản'],
      ['documentDate', 'ngày văn bản'],
      ['job', 'việc cần làm'],
      ['email', 'email người được giao'],
    ])('names %s', (field, name) => {
      const sentence = `Thiếu ${name}. Hãy nhập đủ theo văn bản`;

      expect(stopOf({ [field]: undefined })).toEqual([sentence]);
      expect(stopOf({ [field]: '  ' })).toEqual([sentence]);
    });

    it('has a sentence for each when several are', () => {
      expect(stopOf({ signedBy: undefined, email: '' })).toEqual([
        'Thiếu họ tên người ký. Hãy nhập đủ theo văn bản',
        'Thiếu email người được giao. Hãy nhập đủ theo văn bản',
      ]);
    });

    it('comes before what is badly written', () => {
      expect(stopOf({ runBy: '', documentDate: '30/02/2027' })).toEqual([
        'Thiếu họ tên người chạy lệnh. Hãy nhập đủ theo văn bản',
      ]);
    });
  });

  it.each([[undefined], [[]], [[' ']]])('stops without a company (R13): %j', (companies) => {
    expect(stopOf({ companies })).toEqual(['Thiếu pháp nhân. Hãy nhập đủ theo văn bản']);
  });

  it.each<[Partial<IAdminCommandArguments>, string]>([
    [{ documentDate: '2027-02-30' }, '--document-date'],
    [{ documentDate: '04/01/2027' }, '--document-date'],
    [{ job: 'change-email' }, '--job'],
    [{ name: 'Người mới' }, '--name'],
    [{ job: 'assign-ceo', name: 'Người mới' }, '--name'],
    [{ removeRoles: ['MDR:ACCOUNTANT'] }, '--remove-role'],
    [{ job: 'grant-admin', removeRoles: ['ACCOUNTANT'] }, '--remove-role'],
    [{ job: 'grant-admin', removeRoles: ['MDR:Kế toán'] }, '--remove-role'],
    [{ job: 'assign-ceo', removeRoles: [':ACCOUNTANT'] }, '--remove-role'],
    [{ adminsUnavailable: 'on-holiday' }, '--admins-unavailable'],
  ])('says what is badly written and how to use it (R14): %j', (over, option) => {
    const [reason, usage] = stopOf(over);

    expect(reason).toContain(option);
    expect(usage).toContain('Usage:');
  });
});
