import { ECompanyRole } from '@finny/shared';
import {
  chooseControlRecipients,
  chooseRoleRecipients,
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

describe('chooseRoleRecipients', () => {
  const KTT = 'chief-accountant';
  const KTT_MDR = 'chief-accountant-mdr';

  const choose = (
    companyIds: string[],
    holders: [string, string[]][],
    directors: [string, string[]][] = [
      [HL, [CEO_HL]],
      [MDR, [CEO_MDR]],
    ],
  ): string[] =>
    chooseRoleRecipients({
      companyIds,
      holdersByCompany: new Map(holders),
      directorsByCompany: new Map(directors),
      rootCompanyId: HL,
    });

  it('tells every holder of the role at each company, once a person (FIN-04 QT-44 a)', () => {
    expect(
      choose(
        [HL, MDR],
        [
          [HL, [KTT]],
          [MDR, [KTT, KTT_MDR]],
        ],
      ),
    ).toEqual([KTT, KTT_MDR]);
  });

  it('tells the director of a company with nobody left in the role (QT-44 c)', () => {
    expect(choose([MDR], [[HL, [KTT]]])).toEqual([CEO_MDR]);
  });

  it('tells the director of the root company when the company has none (QT-35 b)', () => {
    expect(choose([MDR], [], [[HL, [CEO_HL]]])).toEqual([CEO_HL]);
  });

  it('tells nobody when nobody holds the role and no director is left', () => {
    expect(choose([MDR], [], [])).toEqual([]);
  });
});
