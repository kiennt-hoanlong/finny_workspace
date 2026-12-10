import { ECompanyRole } from '@finny/shared';
import {
  chooseCompanyRecipients,
  chooseControlRecipients,
  chooseCompanyStatusRecipients,
  IRoleHeld,
} from './notification-recipients.rules';

const HL = 'company-hl';
const MDR = 'company-mdr';
const CEO_HL = 'ceo-hl';
const CEO_MDR = 'ceo-mdr';
const SOMEONE = 'someone';

describe('chooseControlRecipients', () => {
  const choose = (
    roles: IRoleHeld[],
    directors: [string, string[]][] = [
      [HL, [CEO_HL]],
      [MDR, [CEO_MDR]],
    ],
    id = SOMEONE,
  ): string[] =>
    chooseControlRecipients({
      subject: { id, roles },
      directorsByCompany: new Map(directors),
      rootCompanyId: HL,
    });

  it('tells every director about an administrator', () => {
    expect(choose([{ companyId: MDR, role: ECompanyRole.CompanyAdmin }])).toEqual([
      CEO_HL,
      CEO_MDR,
    ]);
  });

  it('tells the director of the company about an accountant there', () => {
    expect(choose([{ companyId: MDR, role: ECompanyRole.Accountant }])).toEqual([CEO_MDR]);
  });

  it('adds up the roles, one notice per director', () => {
    expect(
      choose([
        { companyId: HL, role: ECompanyRole.Hr },
        { companyId: MDR, role: ECompanyRole.Hr },
        { companyId: HL, role: ECompanyRole.Manager },
      ]),
    ).toEqual([CEO_HL, CEO_MDR]);
  });

  it('tells the director of the root company when the company has none', () => {
    expect(choose([{ companyId: MDR, role: ECompanyRole.Accountant }], [[HL, [CEO_HL]]])).toEqual([
      CEO_HL,
    ]);
  });

  it('tells nobody about someone who holds none of the seven roles', () => {
    expect(
      choose([
        { companyId: MDR, role: ECompanyRole.Manager },
        { companyId: MDR, role: ECompanyRole.Requester },
      ]),
    ).toEqual([]);
  });

  it('never tells the person the notice is about', () => {
    expect(choose([{ companyId: MDR, role: ECompanyRole.Ceo }], undefined, CEO_MDR)).toEqual([
      CEO_HL,
    ]);
  });

  it('tells the director of the other company about the director of the root company', () => {
    expect(choose([{ companyId: HL, role: ECompanyRole.Ceo }], undefined, CEO_HL)).toEqual([
      CEO_MDR,
    ]);
  });

  it('tells nobody when the only director is the person it is about', () => {
    expect(choose([{ companyId: HL, role: ECompanyRole.Ceo }], [[HL, [CEO_HL]]], CEO_HL)).toEqual(
      [],
    );
  });
});

describe('chooseCompanyRecipients', () => {
  const NEW = 'company-new';
  const choose = (
    companyId: string,
    directors: [string, string[]][],
    excludedIds: string[] = [],
  ): string[] =>
    chooseCompanyRecipients({
      companyId,
      excludedIds,
      directorsByCompany: new Map(directors),
      rootCompanyId: HL,
    });

  it('tells the director of the company', () => {
    expect(
      choose(MDR, [
        [HL, [CEO_HL]],
        [MDR, [CEO_MDR]],
      ]),
    ).toEqual([CEO_MDR]);
  });

  it('tells the director of the root company while the company has none (Bảng 3.3a)', () => {
    expect(
      choose(NEW, [
        [HL, [CEO_HL]],
        [MDR, [CEO_MDR]],
      ]),
    ).toEqual([CEO_HL]);
  });

  it('tells the directors of the other companies while the root has none either (FIN-04 QT-35 b)', () => {
    expect(choose(NEW, [[MDR, [CEO_MDR]]])).toEqual([CEO_MDR]);
  });

  it('never tells the person the notice is about, and then asks the next in line (QT-46.7)', () => {
    expect(
      choose(
        MDR,
        [
          [HL, [CEO_HL]],
          [MDR, [CEO_MDR]],
        ],
        [CEO_MDR],
      ),
    ).toEqual([CEO_HL]);
  });

  it('tells nobody when there is no director left', () => {
    expect(choose(MDR, [[MDR, [CEO_MDR]]], [CEO_MDR])).toEqual([]);
  });
});

describe('chooseCompanyStatusRecipients', () => {
  it('tells every director and every chief accountant of the company, once each (FIN-04 B5-37)', () => {
    expect(
      chooseCompanyStatusRecipients({
        directorsByCompany: new Map([
          [HL, [CEO_HL]],
          [MDR, [CEO_MDR]],
        ]),
        chiefAccountantIds: ['chief', CEO_MDR],
      }),
    ).toEqual([CEO_HL, CEO_MDR, 'chief']);
  });
});
