import {
  chooseAlertRecipients,
  chooseStandIns,
  compareCompanyCodes,
  ICompanyDirectors,
} from './notice-recipients.rules';

const company = (companyId: string, directorIds: string[] = []): ICompanyDirectors => ({
  companyId,
  companyCode: companyId,
  directorIds,
});

describe('the order of company codes ("Xếp mã pháp nhân")', () => {
  it('sorts as a spreadsheet sorts text: HL, HL-10, HL-2, MDR', () => {
    expect(['MDR', 'HL-2', 'hl-10', 'HL'].sort(compareCompanyCodes)).toEqual([
      'HL',
      'hl-10',
      'HL-2',
      'MDR',
    ]);
  });

  it('ignores the case', () => {
    expect(compareCompanyCodes('hl', 'HL')).toBe(0);
  });
});

describe('choosing who is told when nobody is left ("Chọn người nhận khi không còn ai")', () => {
  const input = { rootCompanyId: 'HL', excludedIds: [] };

  it('takes the active CEOs of the company of the event', () => {
    expect(
      chooseStandIns({
        ...input,
        companyId: 'MDR',
        companies: [company('HL', ['ceo-hl']), company('MDR', ['ceo-mdr'])],
      }),
    ).toEqual(['ceo-mdr']);
  });

  it('then those of the root company', () => {
    expect(
      chooseStandIns({
        ...input,
        companyId: 'MDR',
        companies: [company('HL', ['ceo-hl']), company('MDR')],
      }),
    ).toEqual(['ceo-hl']);
  });

  it('then those of the other company with the lowest code that has one', () => {
    expect(
      chooseStandIns({
        ...input,
        companyId: 'MDR',
        companies: [
          company('HL'),
          company('MDR'),
          company('HL-2', ['ceo-2']),
          company('HL-10', ['ceo-10']),
          company('ABC'),
        ],
      }),
    ).toEqual(['ceo-10']);
  });

  it('starts at the root company for an event of no company', () => {
    expect(
      chooseStandIns({
        ...input,
        companyId: null,
        companies: [company('HL', ['ceo-hl']), company('MDR', ['ceo-mdr'])],
      }),
    ).toEqual(['ceo-hl']);
  });

  it('never takes whoever the notice is about: the CEO of Mindra changed their own link', () => {
    expect(
      chooseStandIns({
        rootCompanyId: 'HL',
        companyId: 'MDR',
        excludedIds: ['ceo-mdr'],
        companies: [company('HL', ['ceo-hl']), company('MDR', ['ceo-mdr'])],
      }),
    ).toEqual(['ceo-hl']);
  });

  it('answers nobody when no CEO is active anywhere: no notice is written', () => {
    expect(
      chooseStandIns({ ...input, companyId: 'MDR', companies: [company('HL'), company('MDR')] }),
    ).toEqual([]);
  });
});

describe('who is told that a notice failed ("Báo quản trị viên khi tin lỗi hẳn")', () => {
  const companies = [company('HL', ['ceo-hl']), company('MDR', ['ceo-mdr'])];
  const input = {
    companyId: 'MDR',
    recipientId: 'chief',
    companyAdministratorIds: ['admin-mdr'],
    rootAdministratorIds: ['admin-hl'],
    rootCompanyId: 'HL',
    companies,
  };

  it('the administrators of the company of the notice', () => {
    expect(chooseAlertRecipients(input)).toEqual({
      recipientIds: ['admin-mdr'],
      areAdministrators: true,
      isStandInForRecipient: false,
      hasNoCompanyAdministrator: false,
    });
  });

  it('those of the root company when the company has none: they cannot send it again there', () => {
    expect(chooseAlertRecipients({ ...input, companyAdministratorIds: [] })).toEqual({
      recipientIds: ['admin-hl'],
      areAdministrators: true,
      isStandInForRecipient: false,
      hasNoCompanyAdministrator: true,
    });
  });

  it('those of the root company for a notice of no company', () => {
    expect(
      chooseAlertRecipients({ ...input, companyId: null, companyAdministratorIds: [] }),
    ).toMatchObject({ recipientIds: ['admin-hl'], hasNoCompanyAdministrator: false });
  });

  it('never the administrator the failed notice was for: the others are told', () => {
    expect(
      chooseAlertRecipients({
        ...input,
        recipientId: 'admin-mdr',
        companyAdministratorIds: ['admin-mdr', 'admin-2'],
      }),
    ).toMatchObject({ recipientIds: ['admin-2'], isStandInForRecipient: false });
  });

  it('a CEO stands in when the failed notice was for the only administrator', () => {
    expect(chooseAlertRecipients({ ...input, recipientId: 'admin-mdr' })).toEqual({
      recipientIds: ['ceo-mdr'],
      areAdministrators: false,
      isStandInForRecipient: true,
      hasNoCompanyAdministrator: false,
    });
  });

  it('a CEO is told when no administrator is active anywhere', () => {
    expect(
      chooseAlertRecipients({ ...input, companyAdministratorIds: [], rootAdministratorIds: [] }),
    ).toEqual({
      recipientIds: ['ceo-mdr'],
      areAdministrators: false,
      isStandInForRecipient: false,
      hasNoCompanyAdministrator: true,
    });
  });
});
