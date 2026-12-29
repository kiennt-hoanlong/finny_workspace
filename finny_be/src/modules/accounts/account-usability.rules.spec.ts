import { EAccountPostingBlock, ECatalogStatus } from '@finny/shared';
import {
  composeAccountUse,
  findSubstituteCode,
  IUsabilityAccount,
} from './account-usability.rules';

const HL = { id: 'hl', name: 'Hoàn Long' };
const MD = { id: 'md', name: 'Mindra' };

const account = (
  code: string,
  parent: string | null,
  rest: Partial<IUsabilityAccount> = {},
): IUsabilityAccount => ({
  id: code,
  code,
  name: `Tài khoản ${code}`,
  parentId: parent,
  companyId: null,
  company: null,
  status: ECatalogStatus.Active,
  postingLocked: false,
  ...rest,
});

const own = (code: string, parent: string, company: { id: string; name: string }) =>
  account(code, parent, { companyId: company.id, company });

const CHART = [
  account('112', null),
  account('1121', '112'),
  account('1122', '112'),
  account('4111', null),
  account('41111', '4111'),
  account('6417', null),
  own('64171', '6417', HL),
];

const useOf = (code: string, chart = CHART, companyId = HL.id) =>
  composeAccountUse(chart, companyId).get(code);

describe('whether an account may be used at a company (QT-04, QT-07, QT-30 f)', () => {
  it('a shared active leaf is usable', () => {
    expect(useOf('1121')).toEqual({
      id: '1121',
      code: '1121',
      name: 'Tài khoản 1121',
      ownerName: null,
      block: null,
      substituteCode: null,
    });
  });

  it('4111 is usable with children (QT-64)', () => {
    expect(useOf('4111')?.block).toBeNull();
  });

  it('issue #64: a shared account with an own child is blocked at that company only', () => {
    expect(useOf('6417')?.block).toBe(EAccountPostingBlock.NotLeaf);
    expect(useOf('6417', CHART, MD.id)?.block).toBeNull();
  });

  it('names the company of an own account, and does not show the one of another company', () => {
    expect(useOf('64171')?.ownerName).toBe('Hoàn Long');
    expect(useOf('64171', CHART, MD.id)).toBeUndefined();
  });

  it('R41 gives one reason, the same each time, for an account stopped and locked', () => {
    const chart = [account('5111', null, { status: ECatalogStatus.Inactive, postingLocked: true })];

    expect(useOf('5111', chart)?.block).toBe(EAccountPostingBlock.Inactive);
  });

  describe('the account to choose instead (issue #65)', () => {
    it('R04 is the lowest code below', () => {
      expect(useOf('112')?.substituteCode).toBe('1121');
    });

    it('skips what cannot be chosen: stopped, locked, own, with children', () => {
      const chart = [
        account('112', null),
        account('1121', '112', { status: ECatalogStatus.Inactive }),
        account('1122', '112', { postingLocked: true }),
        own('1123', '112', HL),
        account('1124', '112'),
        account('11241', '1124'),
      ];

      expect(useOf('112', chart)?.substituteCode).toBe('11241');
    });

    it('R06, R08, R10 is none when nothing below can be chosen', () => {
      expect(useOf('64171')?.substituteCode).toBeNull();
      expect(useOf('6417')?.substituteCode).toBeNull();
    });

    it('is an own account where the caller takes one: a line of an entry does', () => {
      expect(findSubstituteCode(CHART, '6417', () => true)).toBe('64171');
      expect(findSubstituteCode(CHART, '112', ({ code }) => code !== '1121')).toBe('1122');
      expect(findSubstituteCode(CHART, '1121', () => true)).toBeNull();
    });
  });
});
