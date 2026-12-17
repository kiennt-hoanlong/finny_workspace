import { ECompanyRole } from '@finny/shared';
import {
  chooseCatalogueRecipients,
  chooseCompanyRecipients,
  chooseControlRecipients,
  chooseCompanyStatusRecipients,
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

  describe('with three companies (QT-46.7 b, QT-26.1c b, Bảng 3.3a row of a director)', () => {
    const AAA = 'company-aaa';
    const ZZZ = 'company-zzz';
    const CEO_AAA = 'ceo-aaa';
    const CEO_ZZZ = 'ceo-zzz';
    const THREE: [string, string[]][] = [
      [AAA, [CEO_AAA]],
      [HL, [CEO_HL]],
      [ZZZ, [CEO_ZZZ]],
    ];
    /** The director of Hoàn Long, also an accountant at Mindra, which has no director (TC-04 H12). */
    const rootDirectorAndAccountant: IRoleHeld[] = [
      { companyId: HL, role: ECompanyRole.Ceo },
      { companyId: MDR, role: ECompanyRole.Accountant },
    ];

    it('tells only the director of the other company with the lowest code (H12)', () => {
      expect(choose(rootDirectorAndAccountant, THREE, CEO_HL)).toEqual([CEO_AAA]);
    });

    it('skips a company left without an active director (H13)', () => {
      expect(
        choose(
          rootDirectorAndAccountant,
          [
            [HL, [CEO_HL]],
            [ZZZ, [CEO_ZZZ]],
          ],
          CEO_HL,
        ),
      ).toEqual([CEO_ZZZ]);
    });

    it('tells only the director of Hoàn Long about the director of another company', () => {
      expect(choose([{ companyId: ZZZ, role: ECompanyRole.Ceo }], THREE, CEO_ZZZ)).toEqual([
        CEO_HL,
      ]);
    });

    it('tells the director of another company, not a second director of the same one', () => {
      const CEO_HL_2 = 'ceo-hl-2';
      expect(
        choose(
          [{ companyId: HL, role: ECompanyRole.Ceo }],
          [
            [AAA, [CEO_AAA]],
            [HL, [CEO_HL, CEO_HL_2]],
          ],
          CEO_HL,
        ),
      ).toEqual([CEO_AAA]);
    });

    it('still tells every director about an administrator', () => {
      expect(choose([{ companyId: MDR, role: ECompanyRole.CompanyAdmin }], THREE)).toEqual([
        CEO_AAA,
        CEO_HL,
        CEO_ZZZ,
      ]);
    });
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

describe('chooseCatalogueRecipients (FIN-02 QT-84 j, Bảng 3.1 row 9)', () => {
  const directorsByCompany = new Map([
    [HL, [CEO_HL]],
    [MDR, [CEO_MDR]],
  ]);
  const choose = (companyId: string | null, actorId: string): string[] =>
    chooseCatalogueRecipients({ companyId, actorId, directorsByCompany, rootCompanyId: HL });

  it('a shared catalogue entry: the CEO of every company', () => {
    expect(choose(null, SOMEONE)).toEqual([CEO_HL, CEO_MDR]);
  });

  it("a company's own entry: its CEO", () => {
    expect(choose(MDR, SOMEONE)).toEqual([CEO_MDR]);
  });

  it('never the CEO who made the change: the other company is told', () => {
    expect(choose(HL, CEO_HL)).toEqual([CEO_MDR]);
    expect(choose(MDR, CEO_MDR)).toEqual([CEO_HL]);
    expect(choose(null, CEO_HL)).toEqual([CEO_MDR]);
  });

  it('a company with no active CEO: the CEO of Hoàn Long', () => {
    expect(
      chooseCatalogueRecipients({
        companyId: MDR,
        actorId: SOMEONE,
        directorsByCompany: new Map([[HL, [CEO_HL]]]),
        rootCompanyId: HL,
      }),
    ).toEqual([CEO_HL]);
  });
});
