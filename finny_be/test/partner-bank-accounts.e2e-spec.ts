import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditRejectionReason,
  EAuditSource,
  EPartnerSearchMatchField,
  FOREIGN_BANK_CODE,
  IBank,
  ICreatePartnerBankAccountInput,
  IPartner,
  IPartnerBankAccount,
  IWorkingCompany,
} from '@finny/shared';
import { CompanyRole } from '@prisma/client';
import { z } from 'zod';
import { composeSystemAuditContext } from '../src/common/decorators/audit-context.decorator';
import { AppException } from '../src/common/exceptions/app.exception';
import { PartnerAuditService } from '../src/modules/partners/partner-audit.service';
import { PartnerBankAccountsService } from '../src/modules/partners/partner-bank-accounts.service';
import { createCompany, ICompanyActor, registerAt } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { mergeThroughSuggestion } from './support/merge';
import { allowPartnerDirectory, partnerBody } from './support/partners';
import {
  bankSchema,
  partnerBankAccountSchema,
  partnerListItemSchema,
  partnerSchema,
  savedPartnerBankAccountSchema,
} from './support/schemas';

/** Several rounds of a race: one lucky ordering must not be what makes a test pass. */
const ROUNDS = 5;

const bankOf = (banks: IBank[], code: string): IBank => {
  const bank = banks.find((candidate) => candidate.code === code);
  if (!bank) {
    throw new Error(`The bank catalogue has no ${code}`);
  }
  return bank;
};

describe('partner bank accounts', () => {
  let app: ITestApp;
  /** The working company of `actor`. */
  let company: IWorkingCompany;
  /** An accountant: the role that holds the whole row of FIN-03 (QT-19). */
  let actor: ICompanyActor;
  let banks: IBank[];

  const get = (path: string): Promise<IReply> => app.api.get(path, { token: actor.accessToken });
  const post = (path: string, body: object): Promise<IReply> =>
    app.api.post(path, { token: actor.accessToken, companyId: actor.companyId, body });
  const patch = (path: string, body: object): Promise<IReply> =>
    app.api.patch(path, { token: actor.accessToken, companyId: actor.companyId, body });
  const remove = (path: string): Promise<IReply> =>
    app.api.delete(path, { token: actor.accessToken, companyId: actor.companyId });

  const accountsPath = ({ id }: IPartner): string => `/partners/${id}/bank-accounts`;
  const accountPath = (partner: IPartner, { id }: IPartnerBankAccount): string =>
    `${accountsPath(partner)}/${id}`;

  const createPartner = async (code: string, change: object = {}): Promise<IPartner> => {
    const reply = await post(
      '/partners',
      partnerBody({ code, name: `Công ty ${code}`, taxCode: '0101234567', ...change }),
    );
    expect(reply.status).toBe(201);
    return partnerSchema.parse(reply.data);
  };

  /** A Vietcombank account, unless `change` says otherwise. */
  const accountBody = (accountNo: string, change: object = {}): ICreatePartnerBankAccountInput => ({
    bankId: bankOf(banks, 'VCB').id,
    accountNo,
    accountHolder: 'CONG TY AN PHAT',
    ...change,
  });

  const addAccount = async (
    partner: IPartner,
    accountNo: string,
    change: object = {},
  ): Promise<IPartnerBankAccount> => {
    const reply = await post(accountsPath(partner), accountBody(accountNo, change));
    expect(reply.status).toBe(201);
    return savedPartnerBankAccountSchema.parse(reply.data);
  };

  const listAccounts = async (partner: IPartner): Promise<IPartnerBankAccount[]> => {
    const reply = await get(accountsPath(partner));
    expect(reply.status).toBe(200);
    return z.array(partnerBankAccountSchema).parse(reply.data);
  };

  /** The account numbers of a partner in their order, the default one ending in `*`. */
  const numbersOf = async (partner: IPartner): Promise<string[]> =>
    (await listAccounts(partner)).map(({ accountNo, isDefault }) =>
      isDefault ? `${accountNo}*` : accountNo,
    );

  beforeAll(async () => {
    app = await startApp();
  });

  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await allowPartnerDirectory(app);
    company = await createCompany(app);
    actor = await registerAt(app, company, [CompanyRole.ACCOUNTANT]);
    banks = z.array(bankSchema).parse((await get('/banks')).data);
  });

  afterAll(() => app.close());

  it('answers only a signed-in user', async () => {
    const partner = await createPartner('NCC0001');

    const replies = [
      await app.api.get('/banks'),
      await app.api.get(accountsPath(partner)),
      await app.api.post(accountsPath(partner), { body: accountBody('0011004567890') }),
    ];

    expect(replies.map(({ status }) => status)).toEqual([401, 401, 401]);
  });

  it('lists the bank catalogue with full names and SWIFT codes, in the order of the short names (QT-31)', () => {
    const shortNames = banks.map(({ shortName }) => shortName);

    expect(banks).toHaveLength(71);
    expect(bankOf(banks, 'VCB')).toMatchObject({
      name: 'Ngân hàng TMCP Ngoại Thương Việt Nam',
      shortName: 'Vietcombank',
      swiftCode: 'BFTVVNVX',
    });
    expect(bankOf(banks, 'ICB')).toMatchObject({ shortName: 'VietinBank', swiftCode: 'ICBVVNVX' });
    expect(bankOf(banks, 'VBSP').swiftCode).toBeNull();
    // "Ngân hàng nước ngoài" comes last (QT-31 a).
    expect(banks.at(-1)).toMatchObject({
      code: FOREIGN_BANK_CODE,
      shortName: 'Ngân hàng nước ngoài',
      swiftCode: null,
    });
    const catalogued = shortNames.slice(0, -1);
    expect(catalogued).toEqual(
      catalogued.toSorted((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' })),
    );
  });

  it('lets a cashier, who holds no cell of FIN-03, read the bank catalogue (QT-31 c)', async () => {
    const cashier = await registerAt(app, company, [CompanyRole.CASHIER]);
    const partner = await createPartner('NCC0001');

    const catalogue = await app.api.get('/banks', { token: cashier.accessToken });
    const accounts = await app.api.get(accountsPath(partner), { token: cashier.accessToken });

    expect(catalogue.status).toBe(200);
    expect(z.array(bankSchema).parse(catalogue.data)).toEqual(banks);
    // The accounts of a partner stay out of reach: the catalogue owes nothing to FIN-03.
    expect([accounts.status, accounts.code]).toEqual([403, EApiErrorCode.PermissionDenied]);
  });

  describe('at "Ngân hàng nước ngoài" (QT-27.1 d)', () => {
    const iban = 'DE89370400440532013000';
    const foreignBody = (change: object = {}): ICreatePartnerBankAccountInput => ({
      bankId: bankOf(banks, FOREIGN_BANK_CODE).id,
      foreignBank: { name: ' Deutsche Bank ', swiftCode: 'deut deff' },
      accountNo: 'de89370400440532013000',
      accountHolder: 'MUELLER GMBH',
      ...change,
    });

    it('takes an account of a foreign partner, naming its bank, its SWIFT code and an IBAN', async () => {
      const partner = await createPartner('NCC0001', { isForeign: true });

      const reply = await post(accountsPath(partner), foreignBody());

      expect(reply.status).toBe(201);
      const account = savedPartnerBankAccountSchema.parse(reply.data);
      expect(account).toMatchObject({
        bank: { code: FOREIGN_BANK_CODE },
        foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEFF' },
        accountNo: iban,
        isDefault: true,
      });
      expect([account]).toMatchObject(await listAccounts(partner));
      const again = await post(accountsPath(partner), foreignBody({ accountNo: iban }));
      expect([again.status, again.code]).toEqual([409, EApiErrorCode.PartnerBankAccountTaken]);
      // The bank and the number do not change (QT-27.2 a).
      const moved = await patch(accountPath(partner, account), {
        foreignBank: { name: 'Commerzbank', swiftCode: 'COBADEFF' },
      });
      expect(moved.code).toBe(EApiErrorCode.ValidationFailed);
      // The bank typed in is what the search names (UC 4.1 step 3).
      const found = await get('/partners?q=de89%203704');
      expect(partnerListItemSchema.array().parse(found.data)).toMatchObject([
        {
          code: 'NCC0001',
          searchMatches: [
            { field: EPartnerSearchMatchField.BankAccount, value: iban, bankName: 'Deutsche Bank' },
          ],
        },
      ]);
    });

    it('refuses it on a partner not marked foreign, and without the bank or with a wrong code', async () => {
      const domestic = await createPartner('NCC0001');
      const foreign = await createPartner('NCC0002', { isForeign: true });

      const replies = [
        await post(accountsPath(domestic), foreignBody()),
        await post(accountsPath(foreign), foreignBody({ foreignBank: null })),
        await post(accountsPath(foreign), foreignBody({ foreignBank: { name: 'Deutsche Bank' } })),
        await post(
          accountsPath(foreign),
          foreignBody({ foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDE' } }),
        ),
        await post(accountsPath(foreign), foreignBody({ accountNo: 'x'.repeat(35) })),
        // A bank of the catalogue takes no bank typed in.
        await post(
          accountsPath(foreign),
          accountBody('0011004567890', {
            foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEFF' },
          }),
        ),
      ];

      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        [422, EApiErrorCode.PartnerBankForeignOnly],
        [400, EApiErrorCode.BadRequest],
        [400, EApiErrorCode.ValidationFailed],
        [400, EApiErrorCode.ValidationFailed],
        [400, EApiErrorCode.ValidationFailed],
        [400, EApiErrorCode.BadRequest],
      ]);
      expect(await app.prisma.partnerBankAccount.count()).toBe(0);
    });

    it('tells accounts of one number apart by their SWIFT codes, DEUTDEFFXXX being DEUTDEFF (QT-08)', async () => {
      const partner = await createPartner('NCC0001', { isForeign: true });
      const addAt = (swiftCode: string) =>
        post(
          accountsPath(partner),
          foreignBody({ foreignBank: { name: 'Deutsche Bank', swiftCode } }),
        );

      const replies = [
        await addAt('DEUTDEFF'),
        await addAt('DEUTDEFFXXX'),
        await addAt('COBADEFFXXX'),
        await addAt('COBADEFF'),
        // Another branch of the first one.
        await addAt('DEUTDEFF500'),
        await addAt('DEUTDEFF500'),
      ];

      const taken = [409, EApiErrorCode.PartnerBankAccountTaken];
      const added = [201, undefined];
      expect(replies.map(({ status, code }) => [status, code])).toEqual([
        added,
        taken,
        added,
        taken,
        added,
        taken,
      ]);
      expect(await listAccounts(partner)).toHaveLength(3);
    });

    it('keeps one account when both ways to write its SWIFT code are added at once', async () => {
      for (let round = 0; round < ROUNDS; round += 1) {
        const partner = await createPartner(`NCC000${round}`, { isForeign: true });
        const replies = await Promise.all(
          ['DEUTDEFF', 'DEUTDEFFXXX'].map((swiftCode) =>
            post(
              accountsPath(partner),
              foreignBody({ foreignBank: { name: 'Deutsche Bank', swiftCode } }),
            ),
          ),
        );

        const [added, refused] = replies.toSorted((a, b) => a.status - b.status);
        expect(added?.status).toBe(201);
        expect([refused?.status, refused?.code]).toEqual([
          409,
          EApiErrorCode.PartnerBankAccountTaken,
        ]);
        expect(await listAccounts(partner)).toHaveLength(1);
      }
    });

    it('moves the account with the bank typed in when its partner is merged', async () => {
      const kept = await createPartner('NCC0001', { isForeign: true });
      const merged = await createPartner('NCC0002', { isForeign: true });
      const account = await addAccount(merged, iban, foreignBody());

      await mergeThroughSuggestion(app, kept, merged);

      expect(await listAccounts(kept)).toMatchObject([
        { foreignBank: account.foreignBank, accountNo: iban, isDefault: false },
      ]);
    });
  });

  it('adds an account once: the same bank and number again is refused (P0-S6)', async () => {
    const partner = await createPartner('NCC0001');
    const account = await addAccount(partner, '0011004567890');

    const again = await post(accountsPath(partner), accountBody('0011004567890'));

    expect(account).toMatchObject({
      bank: { code: 'VCB', shortName: 'Vietcombank' },
      accountNo: '0011004567890',
      accountHolder: 'CONG TY AN PHAT',
      branch: null,
      isDefault: true,
      isActive: true,
    });
    expect([again.status, again.code]).toEqual([409, EApiErrorCode.PartnerBankAccountTaken]);
    expect([account]).toMatchObject(await listAccounts(partner));
  });

  it('takes letters at any bank, stores them in upper case and compares without case (QT-27.1 b)', async () => {
    const partner = await createPartner('NCC0001');
    const account = await addAccount(partner, 'minhan6868');
    await addAccount(partner, 'DE89370400440532013000');

    const again = await post(accountsPath(partner), accountBody('MinhAn6868'));

    expect(account.accountNo).toBe('MINHAN6868');
    expect([again.status, again.code]).toEqual([409, EApiErrorCode.PartnerBankAccountTaken]);
    expect(await numbersOf(partner)).toEqual(['MINHAN6868*', 'DE89370400440532013000']);
  });

  it('takes a number of 34 characters and refuses one of 35 (UC 4.5, row 1 of the checks)', async () => {
    const partner = await createPartner('NCC0001');

    const longest = await post(accountsPath(partner), accountBody('1'.repeat(34)));
    const tooLong = await post(accountsPath(partner), accountBody('1'.repeat(35)));

    expect(longest.status).toBe(201);
    expect([tooLong.status, tooLong.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
    expect(await numbersOf(partner)).toEqual([`${'1'.repeat(34)}*`]);
  });

  it('takes the same number at another bank, or on another partner', async () => {
    const partner = await createPartner('NCC0001');
    const other = await createPartner('NCC0002');

    await addAccount(partner, '0011004567890');
    await addAccount(partner, '0011004567890', { bankId: bankOf(banks, 'ACB').id });
    await addAccount(other, '0011004567890');

    expect(await numbersOf(partner)).toEqual(['0011004567890*', '0011004567890']);
    expect(await numbersOf(other)).toEqual(['0011004567890*']);
  });

  it.each([
    ['a number with dashes', { accountNo: '0011-0045-67890' }],
    ['a number with spaces inside', { accountNo: '0011 0045 67890' }],
    ['a number with a marked letter', { accountNo: 'MINHÀN6868' }],
    ['no holder', { accountHolder: undefined }],
    ['a blank holder', { accountHolder: '   ' }],
    ['a holder that is too long', { accountHolder: 'x'.repeat(256) }],
    ['a branch that is too long', { branch: 'x'.repeat(256) }],
    ['a bank id that is not a uuid', { bankId: 'VCB' }],
    ['a null default flag', { isDefault: null }],
    ['an active flag, which only a change sets', { isActive: false }],
  ])('refuses %s', async (_case, change) => {
    const partner = await createPartner('NCC0001');

    const reply = await post(accountsPath(partner), accountBody('0011004567890', change));

    expect([reply.status, reply.code]).toEqual([400, EApiErrorCode.ValidationFailed]);
  });

  it('refuses a bank that is not in the catalogue', async () => {
    const partner = await createPartner('NCC0001');

    const reply = await post(
      accountsPath(partner),
      accountBody('0011004567890', { bankId: randomUUID() }),
    );

    expect([reply.status, reply.code]).toEqual([400, EApiErrorCode.BadRequest]);
    expect(await listAccounts(partner)).toEqual([]);
  });

  it('makes the first account the default, and moves the flag to the account made the default (QT-07 a, b)', async () => {
    const partner = await createPartner('NCC0001');
    const first = await addAccount(partner, '1000000001', { isDefault: false });
    const second = await addAccount(partner, '1000000002');
    await addAccount(partner, '1000000003', { isDefault: true });
    const before = await numbersOf(partner);

    const reply = await patch(accountPath(partner, second), { isDefault: true });

    expect([first.isDefault, second.isDefault]).toEqual([true, false]);
    expect(before).toEqual(['1000000003*', '1000000001', '1000000002']);
    expect(reply.status).toBe(200);
    expect(await numbersOf(partner)).toEqual(['1000000002*', '1000000001', '1000000003']);
  });

  it('lists the default account, then those in use, then the others, each as they were added (UC 4.5 step 1)', async () => {
    const partner = await createPartner('NCC0001');
    const first = await addAccount(partner, '1000000001');
    const second = await addAccount(partner, '1000000002');
    await addAccount(partner, '1000000003');
    const fourth = await addAccount(partner, '1000000004');
    await addAccount(partner, '1000000005');
    await patch(accountPath(partner, fourth), { isDefault: true });
    await patch(accountPath(partner, second), { isActive: false });
    await patch(accountPath(partner, first), { isActive: false });

    expect(await numbersOf(partner)).toEqual([
      '1000000004*',
      '1000000003',
      '1000000005',
      '1000000001',
      '1000000002',
    ]);
  });

  it('hands the flag of the default account made inactive to the active account added first, and makes no inactive account the default (QT-07 c)', async () => {
    const partner = await createPartner('NCC0001');
    const account = await addAccount(partner, '1000000001');
    const skipped = await addAccount(partner, '1000000002');
    await patch(accountPath(partner, skipped), { isActive: false });
    await addAccount(partner, '1000000003');
    const path = accountPath(partner, account);

    const stopped = await patch(path, { isActive: false });
    const handedOn = await numbersOf(partner);
    const refused = [
      await patch(path, { isDefault: true }),
      await patch(path, { isDefault: true, isActive: false }),
    ];
    const restored = await patch(path, { isDefault: true, isActive: true });

    expect(savedPartnerBankAccountSchema.parse(stopped.data)).toMatchObject({
      isActive: false,
      isDefault: false,
    });
    expect(handedOn).toEqual(['1000000003*', '1000000001', '1000000002']);
    expect(refused.map(({ status, code }) => [status, code])).toEqual([
      [409, EApiErrorCode.PartnerBankAccountInactive],
      [409, EApiErrorCode.PartnerBankAccountInactive],
    ]);
    expect(savedPartnerBankAccountSchema.parse(restored.data)).toMatchObject({
      isActive: true,
      isDefault: true,
    });
    expect(await numbersOf(partner)).toEqual(['1000000001*', '1000000003', '1000000002']);
  });

  it('leaves no default when no account is active, and lets the default flag be taken off (QT-07 d, QT-27.2 d)', async () => {
    const partner = await createPartner('NCC0001');
    const only = await addAccount(partner, '1000000001');
    const path = accountPath(partner, only);

    await patch(path, { isActive: false });
    const noneActive = await numbersOf(partner);
    await patch(path, { isActive: true });
    const activeAgain = await numbersOf(partner);
    const unflagged = await patch(path, { isDefault: false });
    // Only an account added or used again takes the flag by itself, not one in use that is edited.
    const edited = await patch(path, { branch: 'Hà Nội' });

    expect(noneActive).toEqual(['1000000001']);
    expect(activeAgain).toEqual(['1000000001*']);
    expect(
      [unflagged, edited].map(({ data }) => savedPartnerBankAccountSchema.parse(data).isDefault),
    ).toEqual([false, false]);
    expect(await numbersOf(partner)).toEqual(['1000000001']);
  });

  it('takes the default flag off without handing it to the other account in use (UC 4.5 step 4)', async () => {
    const partner = await createPartner('NCC0001');
    const theDefault = await addAccount(partner, '1000000001');
    await addAccount(partner, '1000000002');
    const before = await numbersOf(partner);

    const unflagged = await patch(accountPath(partner, theDefault), { isDefault: false });

    expect(before).toEqual(['1000000001*', '1000000002']);
    expect(unflagged.status).toBe(200);
    expect(await numbersOf(partner)).toEqual(['1000000001', '1000000002']);
  });

  describe('on a partner without a default account (QT-07 e)', () => {
    /** A partner of two accounts, both out of use. */
    const createWithNoneInUse = async (code: string) => {
      const partner = await createPartner(code);
      const accounts = [
        await addAccount(partner, '1000000001'),
        await addAccount(partner, '1000000002'),
      ] as const;
      for (const account of accounts) {
        expect((await patch(accountPath(partner, account), { isActive: false })).status).toBe(200);
      }
      expect(await numbersOf(partner)).toEqual(['1000000001', '1000000002']);
      return { partner, accounts };
    };

    it('makes the account added the default, asked or not', async () => {
      const { partner } = await createWithNoneInUse('NCC0001');

      const added = await addAccount(partner, '1000000003', { isDefault: false });
      const next = await addAccount(partner, '1000000004');

      expect([added.isDefault, next.isDefault]).toEqual([true, false]);
      expect(await numbersOf(partner)).toEqual([
        '1000000003*',
        '1000000004',
        '1000000001',
        '1000000002',
      ]);
    });

    it('makes the account used again the default, and only the first one', async () => {
      const { partner, accounts } = await createWithNoneInUse('NCC0001');
      const [first, second] = accounts;
      const useAgain = { isActive: true };

      const replies = [
        await patch(accountPath(partner, second), useAgain),
        await patch(accountPath(partner, second), useAgain),
        await patch(accountPath(partner, first), useAgain),
      ];

      expect(replies.map(({ status }) => status)).toEqual([200, 200, 200]);
      expect(
        replies
          .map(({ data }) => savedPartnerBankAccountSchema.parse(data))
          .map(({ accountNo, isActive, isDefault }) => [accountNo, isActive, isDefault]),
      ).toEqual([
        ['1000000002', true, true],
        // The same press sent again is answered alike.
        ['1000000002', true, true],
        ['1000000001', true, false],
      ]);
      expect(await numbersOf(partner)).toEqual(['1000000002*', '1000000001']);
    });

    it('takes one whose accounts came with a merge, which makes none the default (QT-07 b, QT-13.3)', async () => {
      const kept = await createPartner('NCC0001');
      const merged = await createPartner('NCC0002');
      await addAccount(merged, '1000000001');
      await mergeThroughSuggestion(app, kept, merged);
      expect(await numbersOf(kept)).toEqual(['1000000001']);

      const added = await addAccount(kept, '1000000002');

      expect(added.isDefault).toBe(true);
      expect(await numbersOf(kept)).toEqual(['1000000002*', '1000000001']);
    });

    it('uses the account again and makes it the default, or does neither when that fails half-way (UC 4.5 3h)', async () => {
      const { partner, accounts } = await createWithNoneInUse('NCC0001');
      const path = accountPath(partner, accounts[0]);
      const state = async () => ({
        accounts: await listAccounts(partner),
        auditLines: await app.prisma.auditLog.count(),
      });
      const before = await state();
      // The step after the account was written, in the same transaction.
      const failure = jest
        .spyOn(app.get(PartnerAuditService), 'accountsChanged')
        .mockRejectedValueOnce(new Error('The connection to the database was lost'));

      const reply = await patch(path, { isActive: true }).finally(() => failure.mockRestore());

      expect([reply.status, reply.code]).toEqual([500, EApiErrorCode.Internal]);
      expect(await state()).toEqual(before);
      expect(before.accounts.map(({ isActive, isDefault }) => [isActive, isDefault])).toEqual([
        [false, false],
        [false, false],
      ]);
      // Nothing was left half done: the next press goes through.
      expect((await patch(path, { isActive: true })).status).toBe(200);
      expect(await numbersOf(partner)).toEqual(['1000000001*', '1000000002']);
    });

    it('makes one the default when several are added and used again at once', async () => {
      const accounts = app.get(PartnerBankAccountsService);
      const context = composeSystemAuditContext(EAuditSource.User);
      for (let round = 1; round <= ROUNDS; round += 1) {
        const {
          partner,
          accounts: [first, second],
        } = await createWithNoneInUse(`NCC${round}`);

        const outcomes = await Promise.allSettled([
          accounts.update(partner.id, first.id, { isActive: true }, context),
          accounts.update(partner.id, second.id, { isActive: true }, context),
          accounts.create(partner.id, accountBody('1000000003'), context),
        ]);

        expect(outcomes.map(({ status }) => status)).toEqual([
          'fulfilled',
          'fulfilled',
          'fulfilled',
        ]);
        const saved = await listAccounts(partner);
        expect(saved.map(({ isActive }) => isActive)).toEqual([true, true, true]);
        expect(saved.filter(({ isDefault }) => isDefault)).toHaveLength(1);
      }
    });
  });

  it('changes the holder and the branch, never the bank or the number', async () => {
    const partner = await createPartner('NCC0001');
    const account = await addAccount(partner, '0011004567890', { branch: 'Hà Nội' });
    const path = accountPath(partner, account);

    const changed = await patch(path, { accountHolder: '  NGUYEN VAN AN ', branch: null });
    const refused = [
      await patch(path, { accountNo: '0099887766' }),
      await patch(path, { bankId: bankOf(banks, 'ACB').id }),
      await patch(path, { accountHolder: null }),
      await patch(path, { accountHolder: '   ' }),
      await patch(path, { isActive: null }),
    ];

    expect(savedPartnerBankAccountSchema.parse(changed.data)).toMatchObject({
      bank: { code: 'VCB' },
      accountNo: '0011004567890',
      accountHolder: 'NGUYEN VAN AN',
      branch: null,
    });
    expect(refused.map(({ status, code }) => [status, code])).toEqual(
      refused.map(() => [400, EApiErrorCode.ValidationFailed]),
    );
  });

  it('removes an account, and hands the flag of the default account removed on (QT-07 c)', async () => {
    const partner = await createPartner('NCC0001');
    const gone = await addAccount(partner, '1000000001');
    const skipped = await addAccount(partner, '1000000002');
    await patch(accountPath(partner, skipped), { isActive: false });
    await addAccount(partner, '1000000003');

    const reply = await remove(accountPath(partner, gone));
    const again = await remove(accountPath(partner, gone));

    // The same person deleting it again finds it done (FIN-03 mục 6).
    expect([reply.status, again.status]).toEqual([204, 204]);
    expect(await numbersOf(partner)).toEqual(['1000000003*', '1000000002']);
  });

  it('saves nothing over an account someone saved after the page read it (FIN-03 mục 6)', async () => {
    const partner = await createPartner('NCC0001');
    const read = await addAccount(partner, '0011004567890');

    const first = await patch(accountPath(partner, read), {
      branch: 'Hà Nội',
      expectedUpdatedAt: read.updatedAt,
    });
    const second = await patch(accountPath(partner, read), {
      branch: 'Hải Phòng',
      expectedUpdatedAt: read.updatedAt,
    });

    expect(first.status).toBe(200);
    expect([second.status, second.code]).toEqual([409, EApiErrorCode.RecordChangedByYou]);
    await expect(listAccounts(partner)).resolves.toMatchObject([{ branch: 'Hà Nội' }]);
    const saved = savedPartnerBankAccountSchema.parse(first.data);
    const third = await patch(accountPath(partner, read), {
      branch: 'Hải Phòng',
      expectedUpdatedAt: saved.updatedAt,
    });
    expect(third.status).toBe(200);
    expect((await patch(accountPath(partner, read), { expectedUpdatedAt: 'hôm qua' })).code).toBe(
      EApiErrorCode.ValidationFailed,
    );
  });

  it('answers 404 for an unknown partner, and for the account of another partner', async () => {
    const partner = await createPartner('NCC0001');
    const other = await createPartner('NCC0002');
    const account = await addAccount(other, '0011004567890');
    const unknown = `/partners/${randomUUID()}/bank-accounts`;

    const replies = [
      await get(unknown),
      await post(unknown, accountBody('0011004567890')),
      await patch(accountPath(partner, account), { branch: 'Hà Nội' }),
      await remove(accountPath(partner, account)),
    ];

    expect(replies.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
    expect([account]).toMatchObject(await listAccounts(other));
  });

  it('refuses each account write of an accountant who is also an administrator, and logs each refusal (FIN-01 QT-31.5)', async () => {
    const partner = await createPartner('NCC0001');
    const account = await addAccount(partner, '0011004567890', { branch: 'Hà Nội' });
    const both = await registerAt(app, company, [
      CompanyRole.ACCOUNTANT,
      CompanyRole.COMPANY_ADMIN,
    ]);
    const as = { token: both.accessToken, companyId: both.companyId };
    const path = accountPath(partner, account);

    const read = await app.api.get(accountsPath(partner), as);
    const refused = [
      await app.api.post(accountsPath(partner), { ...as, body: accountBody('0022004567890') }),
      await app.api.patch(path, { ...as, body: { branch: 'Hoàn Kiếm' } }),
      await app.api.patch(path, { ...as, body: { isActive: false } }),
      await app.api.delete(path, as),
    ];

    // An administrator only reads them (Q21).
    expect(read.status).toBe(200);
    expect(refused.map(({ status, code }) => [status, code])).toEqual(
      refused.map(() => [403, EApiErrorCode.PermissionDenied]),
    );
    expect([account]).toMatchObject(await listAccounts(partner));
    const refusal = (url: string, attempted: string) => ({
      actorId: both.user.id,
      companyId: company.id,
      after: { path: `/api/v1${url}`, attempted, reason: EAuditRejectionReason.AdministratorRole },
    });
    expect(
      await app.prisma.auditLog.findMany({
        where: { action: EAuditAction.Rejected, module: EAuditModule.Fin03 },
        orderBy: { seq: 'asc' },
        select: { actorId: true, companyId: true, after: true },
      }),
    ).toEqual([
      refusal(accountsPath(partner), 'FIN-03.update'),
      refusal(path, 'FIN-03.update'),
      refusal(path, 'FIN-03.delete'),
      refusal(path, 'FIN-03.delete'),
    ]);
  });

  it('refuses to change the accounts of a merged partner, which still lists them', async () => {
    const kept = await createPartner('NCC0001');
    const merged = await createPartner('NCC0002');
    const account = await addAccount(merged, '0011004567890');
    const stopped = await addAccount(merged, '0022004567890');
    await patch(accountPath(merged, stopped), { isActive: false });
    await mergeThroughSuggestion(app, kept, merged);

    const refused = [
      await post(accountsPath(merged), accountBody('0033004567890')),
      await patch(accountPath(merged, account), { branch: 'Hà Nội' }),
      await remove(accountPath(merged, account)),
    ];

    expect(refused.map(({ status, code }) => [status, code])).toEqual(
      refused.map(() => [409, EApiErrorCode.PartnerMerged]),
    );
    expect(await numbersOf(merged)).toEqual(['0011004567890*', '0022004567890']);
    // The partner kept takes copies, none of them the default, even though it had no account
    // (QT-07 b); an account the source had stopped using stays stopped.
    expect(
      (await listAccounts(kept)).map(({ accountNo, isActive, isDefault }) => [
        accountNo,
        isActive,
        isDefault,
      ]),
    ).toEqual([
      ['0011004567890', true, false],
      ['0022004567890', false, false],
    ]);
  });

  it('keeps one account when the same one is added several times at once', async () => {
    const accounts = app.get(PartnerBankAccountsService);
    const context = composeSystemAuditContext(EAuditSource.User);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const partner = await createPartner(`NCC${round}`);

      const outcomes = await Promise.allSettled(
        [1, 2, 3].map(() => accounts.create(partner.id, accountBody('0011004567890'), context)),
      );

      expect(outcomes.map((outcome) => outcome.status).sort()).toEqual([
        'fulfilled',
        'rejected',
        'rejected',
      ]);
      for (const outcome of outcomes) {
        if (outcome.status === 'rejected') {
          expect(outcome.reason).toBeInstanceOf(AppException);
          expect((outcome.reason as AppException).code).toBe(EApiErrorCode.PartnerBankAccountTaken);
        }
      }
    }
    await expect(app.prisma.partnerBankAccount.count()).resolves.toBe(ROUNDS);
  });

  it('never takes another account for the same one when they are added at once', async () => {
    const accounts = app.get(PartnerBankAccountsService);
    const context = composeSystemAuditContext(EAuditSource.User);
    for (let round = 1; round <= ROUNDS; round += 1) {
      // Each is the first account of the partner, and so its default (QT-07 b).
      const partner = await createPartner(`NCC${round}`);

      const outcomes = await Promise.allSettled(
        ['1000000000', '2000000000', '3000000000'].map((accountNo) =>
          accounts.create(partner.id, accountBody(accountNo), context),
        ),
      );

      // One that lost the race for the default may be told so, and nothing else.
      const refusals = outcomes.flatMap((outcome) =>
        outcome.status === 'rejected' ? [(outcome.reason as AppException).code] : [],
      );
      expect(refusals).toEqual(refusals.map(() => EApiErrorCode.Conflict));
      const numbers = await numbersOf(partner);
      expect(numbers).toHaveLength(outcomes.length - refusals.length);
      expect(numbers.filter((number) => number.endsWith('*'))).toHaveLength(1);
    }
  });

  it('keeps one default account when several accounts become the default at once', async () => {
    const accounts = app.get(PartnerBankAccountsService);
    const context = composeSystemAuditContext(EAuditSource.User);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const partner = await createPartner(`NCC${round}`);
      await addAccount(partner, '1000000000', { isDefault: true });

      const outcomes = await Promise.allSettled(
        ['2000000000', '3000000000', '4000000000'].map((accountNo) =>
          accounts.create(partner.id, accountBody(accountNo, { isDefault: true }), context),
        ),
      );

      expect(outcomes.map((outcome) => outcome.status)).toEqual([
        'fulfilled',
        'fulfilled',
        'fulfilled',
      ]);
      const defaults = (await numbersOf(partner)).filter((number) => number.endsWith('*'));
      expect(defaults).toHaveLength(1);
      expect(defaults).not.toEqual(['1000000000*']);
    }
  });
});
