import { randomUUID } from 'node:crypto';
import {
  EApiErrorCode,
  IBank,
  ICreatePartnerBankAccountInput,
  IPartner,
  IPartnerBankAccount,
} from '@finny/shared';
import { z } from 'zod';
import { AppException } from '../src/common/exceptions/app.exception';
import { PartnerBankAccountsService } from '../src/modules/partners/partner-bank-accounts.service';
import { IActor, register } from './support/actors';
import { IReply } from './support/api';
import { ITestApp, startApp } from './support/app';
import { resetDatabase } from './support/database';
import { bankSchema, partnerBankAccountSchema, partnerSchema } from './support/schemas';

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
  let actor: IActor;
  let banks: IBank[];

  const get = (path: string): Promise<IReply> => app.api.get(path, { token: actor.accessToken });
  const post = (path: string, body: object): Promise<IReply> =>
    app.api.post(path, { token: actor.accessToken, body });
  const patch = (path: string, body: object): Promise<IReply> =>
    app.api.patch(path, { token: actor.accessToken, body });
  const remove = (path: string): Promise<IReply> =>
    app.api.delete(path, { token: actor.accessToken });

  const accountsPath = ({ id }: IPartner): string => `/partners/${id}/bank-accounts`;
  const accountPath = (partner: IPartner, { id }: IPartnerBankAccount): string =>
    `${accountsPath(partner)}/${id}`;

  const createPartner = async (code: string): Promise<IPartner> => {
    const reply = await post('/partners', { code, name: `Công ty ${code}`, taxCode: '0101234567' });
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
    return partnerBankAccountSchema.parse(reply.data);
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
    actor = await register(app);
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

  it('lists the bank catalogue in the order of the bank names', () => {
    const names = banks.map(({ name }) => name);

    expect(bankOf(banks, 'VCB').name).toBe('Vietcombank');
    expect(bankOf(banks, 'ICB').name).toBe('VietinBank');
    expect(names).toEqual(
      names.toSorted((a, b) => a.localeCompare(b, 'vi', { sensitivity: 'base' })),
    );
  });

  it('adds an account once: the same bank and number again is refused, spaces or not (P0-S6)', async () => {
    const partner = await createPartner('NCC0001');
    const account = await addAccount(partner, '0011004567890');

    const again = [
      await post(accountsPath(partner), accountBody('0011004567890')),
      await post(accountsPath(partner), accountBody('0011 0045 67890')),
    ];

    expect(account).toMatchObject({
      bank: { code: 'VCB', name: 'Vietcombank' },
      accountNo: '0011004567890',
      accountHolder: 'CONG TY AN PHAT',
      branch: null,
      isDefault: false,
      isActive: true,
    });
    expect(again.map(({ status, code }) => [status, code])).toEqual([
      [409, EApiErrorCode.PartnerBankAccountTaken],
      [409, EApiErrorCode.PartnerBankAccountTaken],
    ]);
    expect(await listAccounts(partner)).toEqual([account]);
  });

  it('takes the same number at another bank, or on another partner', async () => {
    const partner = await createPartner('NCC0001');
    const other = await createPartner('NCC0002');

    await addAccount(partner, '0011004567890');
    await addAccount(partner, '0011004567890', { bankId: bankOf(banks, 'ACB').id });
    await addAccount(other, '0011004567890');

    expect(await numbersOf(partner)).toEqual(['0011004567890', '0011004567890']);
    expect(await numbersOf(other)).toEqual(['0011004567890']);
  });

  it.each([
    ['a number with signs other than digits', { accountNo: '0011-0045-67890' }],
    ['a number that is too short', { accountNo: '12345' }],
    ['a number that is too long', { accountNo: '1'.repeat(21) }],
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

  it('keeps one default account: a new default takes the flag from the old one', async () => {
    const partner = await createPartner('NCC0001');
    const first = await addAccount(partner, '1000000001');
    await addAccount(partner, '1000000002', { isDefault: true });
    await addAccount(partner, '1000000003', { isDefault: true });
    const before = await numbersOf(partner);

    const reply = await patch(accountPath(partner, first), { isDefault: true });

    expect(first.isDefault).toBe(false);
    expect(before).toEqual(['1000000003*', '1000000001', '1000000002']);
    expect(reply.status).toBe(200);
    expect(await numbersOf(partner)).toEqual(['1000000001*', '1000000002', '1000000003']);
  });

  it('drops the default flag of an account made inactive, and makes no inactive account the default', async () => {
    const partner = await createPartner('NCC0001');
    const account = await addAccount(partner, '0011004567890', { isDefault: true });
    const path = accountPath(partner, account);

    const stopped = await patch(path, { isActive: false });
    const refused = [
      await patch(path, { isDefault: true }),
      await patch(path, { isDefault: true, isActive: false }),
    ];
    const restored = await patch(path, { isDefault: true, isActive: true });

    expect(partnerBankAccountSchema.parse(stopped.data)).toMatchObject({
      isActive: false,
      isDefault: false,
    });
    expect(refused.map(({ status, code }) => [status, code])).toEqual([
      [409, EApiErrorCode.PartnerBankAccountInactive],
      [409, EApiErrorCode.PartnerBankAccountInactive],
    ]);
    expect(partnerBankAccountSchema.parse(restored.data)).toMatchObject({
      isActive: true,
      isDefault: true,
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

    expect(partnerBankAccountSchema.parse(changed.data)).toMatchObject({
      bank: { code: 'VCB' },
      accountNo: '0011004567890',
      accountHolder: 'NGUYEN VAN AN',
      branch: null,
    });
    expect(refused.map(({ status, code }) => [status, code])).toEqual(
      refused.map(() => [400, EApiErrorCode.ValidationFailed]),
    );
  });

  it('removes an account, and leaves no default behind when it was the default', async () => {
    const partner = await createPartner('NCC0001');
    await addAccount(partner, '1000000001');
    const gone = await addAccount(partner, '1000000002', { isDefault: true });

    const reply = await remove(accountPath(partner, gone));
    const again = await remove(accountPath(partner, gone));

    expect(reply.status).toBe(204);
    expect([again.status, again.code]).toEqual([404, EApiErrorCode.NotFound]);
    expect(await numbersOf(partner)).toEqual(['1000000001']);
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
    expect(await listAccounts(other)).toEqual([account]);
  });

  it('refuses to change the accounts of a merged partner, which still lists them', async () => {
    const kept = await createPartner('NCC0001');
    const merged = await createPartner('NCC0002');
    const account = await addAccount(merged, '0011004567890');
    const stopped = await addAccount(merged, '0022004567890');
    await patch(accountPath(merged, stopped), { isActive: false });
    expect((await post(`/partners/${kept.id}/merge`, { sourceIds: [merged.id] })).status).toBe(200);

    const refused = [
      await post(accountsPath(merged), accountBody('0033004567890')),
      await patch(accountPath(merged, account), { branch: 'Hà Nội' }),
      await remove(accountPath(merged, account)),
    ];

    expect(refused.map(({ status, code }) => [status, code])).toEqual(
      refused.map(() => [409, EApiErrorCode.PartnerMerged]),
    );
    expect(await numbersOf(merged)).toEqual(['0011004567890', '0022004567890']);
    // The partner kept takes copies, and an account the source had stopped using stays stopped.
    expect(
      (await listAccounts(kept)).map(({ accountNo, isActive }) => [accountNo, isActive]),
    ).toEqual([
      ['0011004567890', true],
      ['0022004567890', false],
    ]);
  });

  it('keeps one account when the same one is added several times at once', async () => {
    const accounts = app.get(PartnerBankAccountsService);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const partner = await createPartner(`NCC${round}`);

      const outcomes = await Promise.allSettled(
        [1, 2, 3].map(() => accounts.create(partner.id, accountBody('0011004567890'))),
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

  it('keeps one default account when several accounts become the default at once', async () => {
    const accounts = app.get(PartnerBankAccountsService);
    for (let round = 1; round <= ROUNDS; round += 1) {
      const partner = await createPartner(`NCC${round}`);
      await addAccount(partner, '1000000000', { isDefault: true });

      const outcomes = await Promise.allSettled(
        ['2000000000', '3000000000', '4000000000'].map((accountNo) =>
          accounts.create(partner.id, accountBody(accountNo, { isDefault: true })),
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
