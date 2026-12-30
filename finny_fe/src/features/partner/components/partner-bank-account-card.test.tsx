import {
  EApiErrorCode,
  EAuditObjectType,
  ECompanyRole,
  EPartnerStatus,
  EPermissionAction,
  FOREIGN_BANK_CODE,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { RequireAuth } from '@/features/auth';
import { createI18n } from '@/i18n';
import {
  bankFixture,
  fin03Cells,
  hoanLongFixture,
  individualBankAccountFixture,
  individualPartnerFixture,
  partnerBankAccountFixture,
  partnerFixture,
  refuseLate,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';
import { buttonVariants } from '@mindra-ui';

import { usePartnerNumberReveal } from '../use-partner-number-reveal';
import { PartnerBankAccountCard } from './partner-bank-account-card';

import type {
  IBank,
  ICreatePartnerBankAccountInput,
  IPartner,
  IPartnerBankAccount,
  IPartnerUsage,
  IUpdatePartnerBankAccountInput,
} from '@finny/shared';

import type { TLocale } from '@/i18n';

const techcombank: IBank = {
  id: 'bk-2',
  code: 'TCB',
  name: 'Ngân hàng TMCP Kỹ thương Việt Nam',
  shortName: 'Techcombank',
  swiftCode: 'VTCBVNVX',
};
const agribank: IBank = {
  id: 'bk-3',
  code: 'VBA',
  name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam',
  shortName: 'Agribank',
  swiftCode: 'VBAAVNVX',
};
/** A bank of the catalogue without a SWIFT code. */
const woori: IBank = {
  id: 'bk-4',
  code: 'WVN',
  name: 'Ngân hàng TNHH MTV Woori Việt Nam',
  shortName: 'Woori',
  swiftCode: null,
};
/** Its SWIFT code starts with "VCB", which is Vietcombank's own code. */
const vietCapitalBank: IBank = {
  id: 'bk-5',
  code: 'VCCB',
  name: 'Ngân hàng TMCP Bản Việt',
  shortName: 'VietCapitalBank',
  swiftCode: 'VCBCVNVX',
};
/** Its full name has "Ngoại thương" too, and the catalogue lists it before Vietcombank. */
const cbBank: IBank = {
  id: 'bk-6',
  code: 'CBB',
  name: 'Ngân hàng Thương mại trách nhiệm hữu hạn một thành viên Ngoại thương Công nghệ số (Vietcombank Neo Limited)',
  shortName: 'CBBank',
  swiftCode: 'GTBAVNVX',
};
const abroad: IBank = {
  id: 'bk-foreign',
  code: FOREIGN_BANK_CODE,
  name: 'Ngân hàng nước ngoài',
  shortName: 'Ngân hàng nước ngoài',
  swiftCode: null,
};
/** The catalogue as `GET /banks` gives it: in the order of the short names, that one last. */
const banks = [agribank, cbBank, techcombank, vietCapitalBank, bankFixture, woori, abroad];

/** "B" of P0-T17-S3: a second account of the partner, not the default, saved with no holder. */
const secondAccount: IPartnerBankAccount = {
  ...partnerBankAccountFixture,
  id: 'pba-2',
  bank: techcombank,
  accountNo: '19034567890123',
  accountHolder: null,
  branch: 'Hoan Kiem',
  isDefault: false,
  createdAt: '2026-02-01T00:00:00.000Z',
  updatedAt: '2026-02-01T00:00:00.000Z',
};

/** A third account, added last. */
const thirdAccount: IPartnerBankAccount = {
  ...partnerBankAccountFixture,
  id: 'pba-3',
  bank: agribank,
  accountNo: '1500201234567',
  isDefault: false,
  createdAt: '2026-03-01T00:00:00.000Z',
  updatedAt: '2026-03-01T00:00:00.000Z',
};

const VCB = 'Vietcombank · 0011004567890';
const TCB = 'Techcombank · 19034567890123';
const AGRIBANK = 'Agribank · 1500201234567';

/** QT-27.2 b, under the accounts for a user who may add one. */
const CHANGE_NUMBER_HINT =
  'To change an account number: Add account, tick Default, then Stop using the old account';
const NUMBER_LOCKED = 'A saved account number cannot change. Add a new account';
const ACCOUNT_NO_FORMAT =
  'An account number has letters without marks and digits only, at most 34 of them. Type it again';
/** MSG-CHUNG-02 for Techcombank, as `serveAccounts` refuses a version that is out of date. */
const CHANGED_BY_OTHER =
  'The Techcombank account ending in 0123 was changed by Trần Thị Bình, Accountant, at ' +
  '07:00 01/06/2026. Reload the page to see the latest version';

/** MSG-CHUNG-33 of a write that `breakWrites` answers. */
const UNEXPECTED_VI =
  'Hệ thống gặp lỗi, mã tra cứu req-42. Hãy thử lại hoặc gửi mã này cho quản trị viên';
const UNEXPECTED = createI18n('en').t('error.unexpectedWithCode', { ns: 'common', code: 'req-42' });

/** How the backend names an account in a refusal. */
const nameInRefusal = ({ bank, accountNo }: IPartnerBankAccount): string[] => [
  EAuditObjectType.PartnerBankAccount,
  bank.shortName,
  accountNo.slice(-4),
];

/** The `updatedAt` that `serveAccounts` gives the rows its `count`th write changes. */
const writeTime = (count: number): string =>
  new Date(Date.UTC(2027, 0, 2, 0, 0, count)).toISOString();

interface IWrite {
  method: string;
  accountId?: string;
  body?: unknown;
}

/** The order the accounts were added in, ties broken as the backend breaks them. */
const byAddedOrder = (a: IPartnerBankAccount, b: IPartnerBankAccount): number =>
  a.createdAt.localeCompare(b.createdAt) ||
  a.accountNo.localeCompare(b.accountNo) ||
  a.id.localeCompare(b.id);

/** The backend's order: the default first, then those in use, then the others, each as added. */
const byBackendOrder = (a: IPartnerBankAccount, b: IPartnerBankAccount): number =>
  Number(b.isDefault) - Number(a.isDefault) ||
  Number(b.isActive) - Number(a.isActive) ||
  byAddedOrder(a, b);

const notFound = () => HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 });

/**
 * The partner's accounts kept as the backend keeps them and in its order: a bank and number taken
 * twice (abroad, a SWIFT code and number) is a 409, and an account that is gone is a 404. One
 * default at most, and an active one
 * (QT-07): an account added or used again while there is none becomes it, ticked or not; a default
 * deleted or taken out of use hands the flag to the active account added first, or to none. A
 * change that names a version of the account other than the one stored is a 409 RECORD_CHANGED,
 * which names who saved it and when, and saves nothing. The rows a write changes take its time as
 * their `updatedAt`: `writeTime(n)` for the nth write. Every write is kept, with its body, and
 * answered with whether an entry in the books names the partner, as `GET /partners/:id/usage` is.
 */
const serveAccounts = (
  initial: IPartnerBankAccount[],
  { hasPostedEntry = false }: Partial<IPartnerUsage> = {},
): IWrite[] => {
  let accounts = initial;
  let writeCount = 0;
  const writes: IWrite[] = [];
  const findAccount = (accountId: string) => accounts.find(({ id }) => id === accountId);
  const hasDefault = () => accounts.some(({ isDefault }) => isDefault);
  const withDefault = (list: IPartnerBankAccount[], accountId: string | undefined) =>
    list.map((account) => ({ ...account, isDefault: account.id === accountId }));
  const handDefaultOn = (list: IPartnerBankAccount[]) =>
    withDefault(list, list.filter(({ isActive }) => isActive).sort(byAddedOrder)[0]?.id);
  /** Stores `next`. The row written, and each row the default flag left or reached, change. */
  const commit = (next: IPartnerBankAccount[], writtenId?: string) => {
    writeCount += 1;
    const updatedAt = writeTime(writeCount);
    accounts = next.map((account) =>
      account.id === writtenId || account.isDefault !== findAccount(account.id)?.isDefault
        ? { ...account, updatedAt }
        : account,
    );
  };

  server.use(
    http.get('*/banks', () => HttpResponse.json(banks)),
    http.get('*/partners/:id/usage', () => HttpResponse.json({ hasPostedEntry })),
    http.get('*/partners/:id/bank-accounts', () =>
      HttpResponse.json([...accounts].sort(byBackendOrder)),
    ),
    http.post('*/partners/:id/bank-accounts', async ({ request }) => {
      const body = (await request.json()) as ICreatePartnerBankAccountInput;
      writes.push({ method: 'POST', body });
      const isTaken = accounts.some(
        (account) =>
          account.bank.id === body.bankId &&
          account.foreignBank?.swiftCode === body.foreignBank?.swiftCode &&
          account.accountNo === body.accountNo,
      );
      if (isTaken) {
        return HttpResponse.json({ code: EApiErrorCode.PartnerBankAccountTaken }, { status: 409 });
      }
      const created: IPartnerBankAccount = {
        ...partnerBankAccountFixture,
        id: `pba-new-${writes.length}`,
        bank: banks.find((bank) => bank.id === body.bankId) ?? bankFixture,
        foreignBank: body.foreignBank ?? null,
        accountNo: body.accountNo,
        accountHolder: body.accountHolder,
        branch: body.branch ?? null,
        isDefault: false,
        createdAt: '2027-01-01T00:00:00.000Z',
      };
      const isDefault = body.isDefault === true || !hasDefault();
      const next = [...accounts, created];
      commit(isDefault ? withDefault(next, created.id) : next, created.id);
      return HttpResponse.json({ ...findAccount(created.id), hasPostedEntry }, { status: 201 });
    }),
    http.patch('*/partners/:id/bank-accounts/:accountId', async ({ request, params }) => {
      const body = (await request.json()) as IUpdatePartnerBankAccountInput;
      const accountId = String(params.accountId);
      writes.push({ method: 'PATCH', accountId, body });
      const stored = findAccount(accountId);
      if (!stored) return notFound();
      // The version the page read is checked, never stored.
      const { expectedUpdatedAt, ...fields } = body;
      if (expectedUpdatedAt !== undefined && expectedUpdatedAt !== stored.updatedAt) {
        const who = ['Trần Thị Bình', ECompanyRole.Accountant, stored.updatedAt];
        const mentions = [...nameInRefusal(stored), ...who];
        return HttpResponse.json({ code: EApiErrorCode.RecordChanged, mentions }, { status: 409 });
      }
      const isActive = fields.isActive ?? stored.isActive;
      if (fields.isDefault === true && !isActive) {
        return HttpResponse.json(
          { code: EApiErrorCode.PartnerBankAccountInactive },
          { status: 409 },
        );
      }
      const isBackWithoutDefault = isActive && !stored.isActive && !hasDefault();
      const isDefault =
        isBackWithoutDefault || (isActive && (fields.isDefault ?? stored.isDefault));
      const next = (
        isDefault && !stored.isDefault ? withDefault(accounts, accountId) : accounts
      ).map((account) =>
        account.id === accountId ? { ...account, ...fields, isActive, isDefault } : account,
      );
      commit(stored.isDefault && !isActive ? handDefaultOn(next) : next, accountId);
      return HttpResponse.json({ ...findAccount(accountId), hasPostedEntry });
    }),
    http.delete('*/partners/:id/bank-accounts/:accountId', ({ params }) => {
      const accountId = String(params.accountId);
      writes.push({ method: 'DELETE', accountId });
      const removed = findAccount(accountId);
      if (!removed) return notFound();
      const next = accounts.filter(({ id }) => id !== accountId);
      commit(removed.isDefault ? handDefaultOn(next) : next);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return writes;
};

/** Every write breaks half way: undone, or with 504 not answered in time. */
const breakWrites = (status = 500): void => {
  const answer = () =>
    HttpResponse.json({ code: EApiErrorCode.Internal, requestId: 'req-42' }, { status });
  server.use(
    http.post('*/partners/:id/bank-accounts', answer),
    http.patch('*/partners/:id/bank-accounts/:accountId', answer),
    http.delete('*/partners/:id/bank-accounts/:accountId', answer),
  );
};

/** The card with "Hiện" of the page. */
const AccountCard = ({ partner }: { partner: IPartner }) => (
  <PartnerBankAccountCard partner={partner} reveal={usePartnerNumberReveal(partner)} />
);

/**
 * The card as the partner page shows it: under `RequireAuth`, so the session, and with it the
 * cells of the user, is read before the card shows.
 */
const renderCard = (partner: IPartner = partnerFixture, locale: TLocale = 'en') =>
  renderWithProviders(
    <Routes>
      <Route element={<RequireAuth />}>
        <Route element={<AccountCard partner={partner} />} path="*" />
      </Route>
    </Routes>,
    { locale },
  );

const findRow = async (bankName: string) =>
  screen.findByRole('row', { name: new RegExp(bankName) });

const cellTexts = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

const bankColumn = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => cellTexts(row)[0]);

/** Opens "…" of an account, on a tablet or a phone. */
const openMenu = async (account: string) =>
  userEvent.click(await screen.findByRole('button', { name: `Actions for ${account}` }));

/** Presses a link of an account's row on a desktop. */
const chooseInRow = async (account: string, action: string) =>
  userEvent.click(await screen.findByRole('button', { name: `${action} ${account}` }));

const menuItemNames = () => screen.getAllByRole('menuitem').map((item) => item.textContent);

const openAddDialog = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Add account' }));
  return screen.findByRole('dialog', { name: 'Add account' });
};

/** The partner as its bank writes it: "Lưu" asks nothing about it (UC 4.5, 3g). */
const HOLDER = 'AN PHAT PAPER CO., LTD';

const fillAccount = async (
  dialog: HTMLElement,
  { number = '0011004567890', holder = HOLDER } = {},
) => {
  await userEvent.click(within(dialog).getByRole('combobox', { name: 'Bank' }));
  // The catalogue may still be on its way.
  await userEvent.click(await screen.findByRole('option', { name: /^Vietcombank/ }));
  await userEvent.type(within(dialog).getByLabelText('Account number'), number);
  await userEvent.type(within(dialog).getByLabelText('Account holder'), holder);
};

const save = async (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

const waitForDialogToClose = async () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

/** "Ngừng dùng" of an account: the question it asks first. */
const askToStop = async (account: string, action = 'Stop using') => {
  await chooseInRow(account, action);
  return screen.findByRole('dialog');
};

/** The answer to that question that stops the account. */
const agreeToStop = async (dialog: HTMLElement, button = 'Stop using') =>
  userEvent.click(within(dialog).getByRole('button', { name: button }));

beforeAll(() => {
  stubModalDialogs();
  // jsdom has no scrollIntoView, which the bank lookup calls to keep its active row in sight.
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PartnerBankAccountCard', () => {
  beforeEach(() => {
    // Every button of the card, as an accountant has them.
    signInWith(fin03Cells(EPermissionAction.Update, EPermissionAction.Delete));
  });

  it('US-02 H13 lists the accounts on a desktop with a link for each thing to do (Figma 3450:606034)', async () => {
    serveAccounts([partnerBankAccountFixture]);
    stubViewportWidth(1440);
    renderCard();

    const card = await screen.findByRole('region', { name: 'Bank accounts' });
    expect(
      within(card).getByText('The default account is filled in when paying out'),
    ).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Add account' })).toBeInTheDocument();
    const row = await findRow('Vietcombank');
    expect(screen.getAllByRole('columnheader').map(({ textContent }) => textContent)).toEqual([
      'Bank',
      'Account number',
      'Account holder',
      'Branch',
      'Default',
      'Status',
      '',
      '',
      '',
    ]);
    expect(screen.getAllByRole('columnheader', { name: 'Actions' })).toHaveLength(3);
    expect(cellTexts(row)).toEqual([
      'Vietcombank',
      '0011004567890',
      'An Phat Paper Co., Ltd',
      '',
      'Yes',
      'In use',
      'Edit',
      'Stop using',
      'Delete',
    ]);
    expect(within(row).getByRole('button', { name: `Edit ${VCB}` })).toBeInTheDocument();
  });

  it('US-02 H13 offers "Make default" in the column of the flag, to an account that may take it', async () => {
    serveAccounts([
      partnerBankAccountFixture,
      secondAccount,
      { ...secondAccount, id: 'pba-3', accountNo: '0099', isActive: false },
    ]);
    stubViewportWidth(1440);
    renderCard();

    await findRow('Vietcombank');
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => cellTexts(row).slice(4)),
    ).toEqual([
      ['Yes', 'In use', 'Edit', 'Stop using', 'Delete'],
      ['Make default', 'In use', 'Edit', 'Stop using', 'Delete'],
      ['', 'Inactive', 'Edit', 'Use again', 'Delete'],
    ]);
  });

  it('keeps four columns and a "…" on a tablet', async () => {
    serveAccounts([partnerBankAccountFixture]);
    stubViewportWidth(768);
    renderCard();

    const row = await findRow('Vietcombank');
    expect(screen.getAllByRole('columnheader')).toHaveLength(5);
    expect(screen.queryByRole('columnheader', { name: 'Account holder' })).not.toBeInTheDocument();
    expect(cellTexts(row)).toEqual(['Vietcombank', '0011004567890', 'Yes', 'In use', '']);
  });

  it('shows an item per account on a phone', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(375);
    renderCard();

    const items = await screen.findAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      `${VCB}An Phat Paper Co., Ltd · defaultIn use`,
      `${TCB}Hoan KiemIn use`,
    ]);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it.each([768, 375])('opens the menu of an account from "…" at %ipx (Q-C1)', async (width) => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(width);
    renderCard();

    await openMenu(TCB);

    expect(menuItemNames()).toEqual(['Edit', 'Make default', 'Stop using', 'Delete']);
  });

  it('says when the partner has no account', async () => {
    serveAccounts([]);
    renderCard();

    expect(await screen.findByText('No bank account yet')).toBeInTheDocument();
  });

  it('offers to read the accounts again when they cannot be read', async () => {
    let isDown = true;
    server.use(
      http.get('*/partners/:id/bank-accounts', () =>
        isDown
          ? HttpResponse.json({ requestId: 'req-accounts' }, { status: 500 })
          : HttpResponse.json([partnerBankAccountFixture]),
      ),
    );
    stubViewportWidth(1440);
    renderCard();

    const retry = await screen.findByRole('button', { name: 'Reload' });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The system ran into an error, reference code req-accounts. Please try again or send this ' +
        'code to an administrator',
    );
    isDown = false;
    await userEvent.click(retry);

    expect(await findRow('Vietcombank')).toBeInTheDocument();
  });

  it('keeps the accounts on screen when reading them again fails', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();
    await findRow('Techcombank');
    server.use(
      http.get('*/partners/:id/bank-accounts', () => HttpResponse.json({}, { status: 500 })),
    );

    await chooseInRow(TCB, 'Make default');

    expect(await screen.findByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(bankColumn()).toEqual(['Vietcombank', 'Techcombank']);
  });

  it('only reads the accounts of a merged partner', async () => {
    serveAccounts([partnerBankAccountFixture]);
    stubViewportWidth(1440);
    renderCard({ ...partnerFixture, status: EPartnerStatus.Merged });

    const row = await findRow('Vietcombank');
    expect(cellTexts(row)).toHaveLength(6);
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    // The spec keeps the hint under the accounts whoever looks (QT-27.2 b: "luôn có").
    expect(screen.getByText(CHANGE_NUMBER_HINT)).toBeInTheDocument();
  });

  it('adds an account, then refuses the same one again (P0-T17-S1)', async () => {
    const writes = serveAccounts([]);
    stubViewportWidth(1440);
    renderCard();
    await screen.findByText('No bank account yet');

    let dialog = await openAddDialog();
    expect(
      within(dialog).getByText(
        'The bank comes from the bank catalogue. Once saved, the bank and the account number cannot change.',
      ),
    ).toBeInTheDocument();
    // The first account is the default whatever the box says (QT-07 b), so the box says so.
    const firstDefault = within(dialog).getByRole('checkbox', { name: 'Default' });
    expect(firstDefault).toBeChecked();
    expect(firstDefault).toBeDisabled();
    expect(firstDefault).toHaveAccessibleDescription("The partner's first account is the default");
    await fillAccount(dialog);
    await save(dialog);

    await waitForDialogToClose();
    const row = await findRow('Vietcombank');
    expect(cellTexts(row).slice(4, 6)).toEqual(['Yes', 'In use']);
    expect(screen.getByText('The Vietcombank account ending in 7890 was added')).toBeVisible();
    expect(writes).toEqual([
      {
        method: 'POST',
        body: {
          bankId: 'bk-1',
          accountNo: '0011004567890',
          accountHolder: HOLDER,
          branch: null,
          // The backend makes the first account the default by itself.
          isDefault: false,
        },
      },
    ]);

    dialog = await openAddDialog();
    expect(within(dialog).getByRole('checkbox', { name: 'Default' })).not.toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: 'Default' })).toBeEnabled();
    await fillAccount(dialog);
    await save(dialog);

    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('This account is already on the list');
    expect(callout).toHaveTextContent('Check the bank and the account number');
    const bank = within(dialog).getByRole('combobox', { name: 'Bank' });
    const number = within(dialog).getByLabelText('Account number');
    expect(bank).toBeInvalid();
    expect(number).toBeInvalid();
    expect(number).toHaveFocus();
    expect(screen.getAllByRole('row')).toHaveLength(2);

    // Taking the same bank again changes nothing: the pair is still taken.
    await userEvent.click(bank);
    await userEvent.click(screen.getByRole('option', { name: /^Vietcombank/ }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'This account is already on the list',
    );
    expect(bank).toBeInvalid();
    expect(number).toBeInvalid();

    // Another number is another account: both boxes and the callout let go.
    await userEvent.type(number, '1');
    await waitFor(() => expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument());
    expect(bank).toBeValid();
    expect(number).toBeValid();
  });

  it('leaves the default of a first account to the backend, whose list may be newer (QT-07 b)', async () => {
    serveAccounts([]);
    stubViewportWidth(1440);
    renderCard();
    await screen.findByText('No bank account yet');
    // Meanwhile someone adds an account elsewhere; it is the default, and this page has not read it.
    const writes = serveAccounts([partnerBankAccountFixture]);

    const dialog = await openAddDialog();
    expect(within(dialog).getByRole('checkbox', { name: 'Default' })).toBeChecked();
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Bank' }));
    await userEvent.click(await screen.findByRole('option', { name: /^Techcombank/ }));
    await userEvent.type(within(dialog).getByLabelText('Account number'), '19034567890123');
    await userEvent.type(within(dialog).getByLabelText('Account holder'), HOLDER);
    await save(dialog);

    await waitForDialogToClose();
    expect(writes).toEqual([
      expect.objectContaining({ body: expect.objectContaining({ isDefault: false }) }),
    ]);
    expect(cellTexts(await findRow('Vietcombank'))[4]).toBe('Yes');
    expect(cellTexts(await findRow('Techcombank'))[4]).toBe('Make default');
  });

  it('finds a bank by short name, full name or SWIFT code, case and accents aside (QT-31 d)', async () => {
    serveAccounts([]);
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openAddDialog();
    const bank = within(dialog).getByRole('combobox', { name: 'Bank' });
    await userEvent.click(bank);
    // Not "Ngân hàng nước ngoài", which is for a foreign partner (QT-27.1 d).
    expect(await screen.findAllByRole('option')).toHaveLength(banks.length - 1);
    const search = async (query: string) => {
      await userEvent.clear(bank);
      await userEvent.type(bank, query);
      return within(screen.getByRole('listbox'))
        .queryAllByRole('option')
        .map((option) => option.textContent);
    };

    // Both full names start with it once "Ngân hàng TMCP…" is left out; it is more of Vietcombank's.
    expect(await search('ngoai thuong')).toEqual([
      'VietcombankBFTVVNVXNgân hàng TMCP Ngoại Thương Việt Nam',
      `CBBankGTBAVNVX${cbBank.name}`,
    ]);
    expect(screen.getByText('Short name').parentElement).toHaveTextContent(
      'Short nameSWIFT codeFull name',
    );
    // The rule's own example: "VCB", the code people call the bank by. That bank comes before
    // one whose SWIFT code only starts with it, though the catalogue lists that one first.
    expect(await search('VCB')).toEqual([
      'VietcombankBFTVVNVXNgân hàng TMCP Ngoại Thương Việt Nam',
      'VietCapitalBankVCBCVNVXNgân hàng TMCP Bản Việt',
    ]);
    expect(await search('vtcb')).toEqual(['TechcombankVTCBVNVXNgân hàng TMCP Kỹ thương Việt Nam']);
    expect(await search('woori')).toEqual(['WooriNgân hàng TNHH MTV Woori Việt Nam']);
    expect(await search('zzz')).toEqual([]);
    expect(screen.getByText('No matching bank. Try other keywords')).toBeInTheDocument();

    expect(await search('NÔNG NGHIỆP')).toEqual([
      'AgribankVBAAVNVXNgân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam',
    ]);

    // Enter takes the first row: the rule's other example gives Vietcombank.
    await search('ngoai thuong');
    await userEvent.keyboard('{Enter}');
    expect(bank).toHaveValue('Vietcombank');
  });

  it('keeps the bank open while the catalogue loads, and says so', async () => {
    serveAccounts([]);
    server.use(http.get('*/banks', () => delay('infinite')));
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openAddDialog();

    const bank = within(dialog).getByRole('combobox', { name: 'Bank' });
    expect(bank).toBeEnabled();
    await userEvent.click(bank);
    expect(screen.getByRole('status')).toHaveTextContent('Loading the bank catalogue…');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();

    // Enter with no row to take does not send the form.
    await userEvent.type(bank, 'vcb{Enter}');
    expect(within(dialog).queryByText('The bank is missing. Pick it')).not.toBeInTheDocument();
  });

  it('says in the field and in its list that the bank catalogue could not be read', async () => {
    serveAccounts([]);
    server.use(http.get('*/banks', () => HttpResponse.json({}, { status: 500 })));
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openAddDialog();

    expect(
      await within(dialog).findByText('The bank catalogue could not be loaded'),
    ).toBeInTheDocument();
    const bank = within(dialog).getByRole('combobox', { name: 'Bank' });
    expect(bank).toBeEnabled();
    await userEvent.click(bank);
    expect(screen.getByRole('status')).toHaveTextContent('The bank catalogue could not be loaded');
  });

  it('checks the account number before sending it (P0-T17-S2)', async () => {
    const writes = serveAccounts([]);
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openAddDialog();

    await save(dialog);
    // Each empty field says which it is (UC 4.5, 3b): three words, each once.
    expect(await within(dialog).findByText('The bank is missing. Pick it')).toBeInTheDocument();
    expect(within(dialog).getByText('The account number is missing. Enter it')).toBeInTheDocument();
    expect(within(dialog).getByText('The account holder is missing. Enter it')).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox', { name: 'Bank' })).toHaveFocus();

    await fillAccount(dialog, { number: '0011-004567' });
    await save(dialog);
    expect(await within(dialog).findByText(ACCOUNT_NO_FORMAT)).toBeInTheDocument();

    const number = within(dialog).getByLabelText('Account number');
    await userEvent.clear(number);
    await userEvent.type(number, '0011 0045 67890');
    await save(dialog);
    expect(within(dialog).getByText(ACCOUNT_NO_FORMAT)).toBeInTheDocument();
    expect(number).toBeInvalid();
    expect(writes).toEqual([]);

    // Letters are typed too, on a phone as well, and leave in upper case (QT-27.1 b).
    expect(number).not.toHaveAttribute('inputmode');
    await userEvent.clear(number);
    await userEvent.type(number, 'minhan6868');
    await save(dialog);

    await waitForDialogToClose();
    expect(writes).toEqual([
      { method: 'POST', body: expect.objectContaining({ accountNo: 'MINHAN6868' }) },
    ]);
  });

  it('keeps a number that is too long as it was pasted, and refuses it on "Save" (UC 4.5, 3c)', async () => {
    const writes = serveAccounts([]);
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openAddDialog();
    const pasted = '1234567890'.repeat(4);
    await fillAccount(dialog, { number: '1'.repeat(34) });
    const number = within(dialog).getByLabelText('Account number');

    // The 35th character is taken: nothing is said before "Save".
    await userEvent.type(number, '2');
    expect(number).toHaveValue(`${'1'.repeat(34)}2`);
    await userEvent.clear(number);
    await userEvent.click(number);
    await userEvent.paste(pasted);
    // The note of a cut paste would come a moment later.
    await delay(20);

    expect(number).toHaveValue(pasted);
    expect(number).toHaveAccessibleDescription(
      'Letters without marks and digits, at most 34 of them',
    );
    await save(dialog);

    expect(await within(dialog).findByText(ACCOUNT_NO_FORMAT)).toBeInTheDocument();
    expect(number).toBeInvalid();
    expect(number).toHaveValue(pasted);
    expect(writes).toEqual([]);
  });

  it('moves the default to another account (P0-T17-S3)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Make default');

    // The link pressed goes: the keyboard goes on from "Edit" of the row, through the change too.
    expect(screen.getByRole('button', { name: `Edit ${TCB}` })).toHaveFocus();
    const techcombankRow = await findRow('Techcombank');
    await waitFor(() => expect(cellTexts(techcombankRow)[4]).toBe('Yes'));
    expect(screen.getByRole('button', { name: `Edit ${TCB}` })).toHaveFocus();
    expect(cellTexts(await findRow('Vietcombank'))[4]).toBe('Make default');
    expect(bankColumn()).toEqual(['Techcombank', 'Vietcombank']);
    expect(screen.getByText('The Techcombank account ending in 0123 was saved')).toBeVisible();
    // The change names the version of the row it was chosen on (examples-and-nfr, row 6).
    expect(writes).toEqual([
      {
        method: 'PATCH',
        accountId: 'pba-2',
        body: { isDefault: true, expectedUpdatedAt: secondAccount.updatedAt },
      },
    ]);
  });

  it('stops using an account and uses it again (P0-T17-S3)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await agreeToStop(await askToStop(VCB));

    await waitForDialogToClose();
    const row = await findRow('Vietcombank');
    expect(cellTexts(row)[5]).toBe('Inactive');
    expect(
      await screen.findByText('The Vietcombank account ending in 7890 is no longer in use'),
    ).toBeVisible();
    // The default does not stay on an account out of use: the active one added first takes it
    // (QT-07 c).
    expect(cellTexts(row)[4]).toBe('');
    expect(cellTexts(await findRow('Techcombank'))[4]).toBe('Yes');
    expect(
      screen.getByText('The default moved to the Techcombank account ending in 0123'),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: `Make default ${VCB}` })).not.toBeInTheDocument();
    await chooseInRow(VCB, 'Use again');

    await waitFor(() => expect(cellTexts(row)[5]).toBe('In use'));
    expect(screen.getByRole('button', { name: `Stop using ${VCB}` })).toHaveFocus();
    expect(
      await screen.findByText('The Vietcombank account ending in 7890 is in use again'),
    ).toBeVisible();
    // Back in use, it does not take the flag back.
    expect(cellTexts(row)[4]).toBe('Make default');
    // The list was read again after the first change: the second names the version it made.
    expect(writes.map(({ body }) => body)).toEqual([
      { isActive: false, expectedUpdatedAt: partnerBankAccountFixture.updatedAt },
      { isActive: true, expectedUpdatedAt: writeTime(1) },
    ]);
  });

  it.each([
    ['is out of use', { isActive: false }],
    // A merge moves accounts over without the flag (QT-07 b, QT-13.3).
    ['came with a merge', { isActive: true }],
  ])(
    'makes the account added the default when the only one there %s (QT-07 e)',
    async (_case, change) => {
      const writes = serveAccounts([{ ...secondAccount, ...change }]);
      stubViewportWidth(1440);
      renderCard();
      await findRow('Techcombank');

      const dialog = await openAddDialog();
      const box = within(dialog).getByRole('checkbox', { name: 'Default' });
      expect(box).toBeChecked();
      expect(box).toBeDisabled();
      expect(box).toHaveAccessibleDescription(
        'The partner has no default account, so this one becomes the default',
      );
      await fillAccount(dialog);
      await save(dialog);

      await waitForDialogToClose();
      expect(cellTexts(await findRow('Vietcombank')).slice(4, 6)).toEqual(['Yes', 'In use']);
      // The backend decides, from its own data.
      expect(writes).toEqual([
        expect.objectContaining({ body: expect.objectContaining({ isDefault: false }) }),
      ]);
    },
  );

  it('leaves "Default" to the user while the accounts are still on their way', async () => {
    serveAccounts([]);
    server.use(http.get('*/partners/:id/bank-accounts', () => delay('infinite')));
    renderCard();

    const dialog = await openAddDialog();

    const box = within(dialog).getByRole('checkbox', { name: 'Default' });
    expect(box).toBeEnabled();
    expect(box).not.toBeChecked();
  });

  it('makes the account used again the default when there is none, and says so (UC 4.5 step 5, QT-07 e)', async () => {
    serveAccounts([
      { ...partnerBankAccountFixture, isActive: false, isDefault: false },
      { ...secondAccount, isActive: false },
    ]);
    stubViewportWidth(1440);
    renderCard(partnerFixture, 'vi');

    await chooseInRow(VCB, 'Dùng lại');

    expect(
      await screen.findByText('Đã dùng lại tài khoản Vietcombank, số cuối 7890'),
    ).toBeVisible();
    expect(screen.getByText('Tài khoản mặc định là Vietcombank, số cuối 7890')).toBeVisible();
    expect(cellTexts(await findRow('Vietcombank')).slice(4, 6)).toEqual(['Có', 'Đang dùng']);

    // The partner has a default now: the next one used again leaves it there.
    await chooseInRow(TCB, 'Dùng lại');

    expect(
      await screen.findByText('Đã dùng lại tài khoản Techcombank, số cuối 0123'),
    ).toBeVisible();
    expect(screen.queryByText('Tài khoản mặc định là Techcombank, số cuối 0123')).toBeNull();
    expect(cellTexts(await findRow('Techcombank')).slice(4, 6)).toEqual([
      'Đặt làm mặc định',
      'Đang dùng',
    ]);
  });

  it('says that the CEO was told, once the partner is in the books (UC 4.5 steps 3 and 5)', async () => {
    serveAccounts([{ ...secondAccount, isActive: false }], { hasPostedEntry: true });
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Use again');

    expect(
      await screen.findByText(
        'The default is the Techcombank account ending in 0123. The CEO was told',
      ),
    ).toBeVisible();

    const dialog = await openAddDialog();
    await fillAccount(dialog);
    await save(dialog);

    expect(
      await screen.findByText('The Vietcombank account ending in 7890 was added'),
    ).toBeVisible();
    expect(screen.getByText('The CEO was told')).toBeVisible();
  });

  it.each([
    {
      failure: '"Dùng lại" of the account that was to be the default too (UC 4.5, 3h)',
      account: { ...partnerBankAccountFixture, isActive: false, isDefault: false },
      others: [],
      item: 'Dùng lại',
      status: 500,
      reason: 'Dùng lại tài khoản không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    },
    {
      failure: '"Dùng lại" beside a default account (MSG-CHUNG-33)',
      account: { ...partnerBankAccountFixture, isActive: false, isDefault: false },
      others: [{ ...secondAccount, isDefault: true }],
      item: 'Dùng lại',
      status: 500,
      reason: UNEXPECTED_VI,
    },
    {
      failure: '"Đặt làm mặc định" beside another default (UC 4.5, 3h)',
      account: { ...partnerBankAccountFixture, isDefault: false },
      others: [{ ...secondAccount, isDefault: true }],
      item: 'Đặt làm mặc định',
      status: 500,
      reason: 'Lưu tài khoản không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    },
    {
      // It may have been carried out all the same: nothing says that the data did not change.
      failure: '"Dùng lại" that was not answered in time',
      account: { ...partnerBankAccountFixture, isActive: false, isDefault: false },
      others: [],
      item: 'Dùng lại',
      status: 504,
      reason: createI18n('vi').t('error.timeout', { ns: 'common' }),
    },
  ])('says why it failed: $failure', async ({ account, others, item, status, reason }) => {
    serveAccounts([account, ...others]);
    breakWrites(status);
    stubViewportWidth(1440);
    renderCard(partnerFixture, 'vi');
    const before = cellTexts(await findRow('Vietcombank'));

    await chooseInRow(VCB, item);

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent(`Chưa cập nhật được tài khoản${reason}`);
    expect(cellTexts(await findRow('Vietcombank'))).toEqual(before);
  });

  describe('the question of "Ngừng dùng" (UC 4.5 step 5, MSG-CHUNG-40)', () => {
    const TITLE = 'Ngừng dùng tài khoản Vietcombank, số cuối 7890?';
    const STOPPED = 'Đã ngừng dùng tài khoản Vietcombank, số cuối 7890';

    /** Opens the question about Vietcombank in Vietnamese, then agrees. */
    const stopVietcombank = async () =>
      agreeToStop(await askToStop(VCB, 'Ngừng dùng'), 'Ngừng dùng');

    it.each([
      {
        account: 'the default, which names the account that takes its flag',
        accounts: [partnerBankAccountFixture, secondAccount, thirdAccount],
        description:
          'Tài khoản sẽ không chọn được trên chứng từ mới. ' +
          'Techcombank, số cuối 0123 sẽ thành tài khoản mặc định',
      },
      {
        account: 'the default, the only one in use',
        accounts: [partnerBankAccountFixture, { ...secondAccount, isActive: false }],
        description:
          'Tài khoản sẽ không chọn được trên chứng từ mới. ' +
          'Đối tác sẽ không còn tài khoản mặc định',
      },
      {
        account: 'an account that is not the default',
        accounts: [
          { ...secondAccount, isDefault: true },
          { ...partnerBankAccountFixture, isDefault: false },
        ],
        description: 'Tài khoản sẽ không chọn được trên chứng từ mới',
      },
    ])('asks about $account, and sends nothing on "Không"', async ({ accounts, description }) => {
      const writes = serveAccounts(accounts);
      stubViewportWidth(1440);
      renderCard(partnerFixture, 'vi');

      const dialog = await askToStop(VCB, 'Ngừng dùng');

      expect(dialog).toHaveAccessibleName(TITLE);
      expect(dialog).toHaveAccessibleDescription(description);
      // Not one of the red buttons of FIN-03: "Dùng lại" undoes it.
      expect(within(dialog).getByRole('button', { name: 'Ngừng dùng' })).toHaveClass(
        ...buttonVariants({ variant: 'default' }).split(' '),
      );
      await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));
      await waitForDialogToClose();
      expect(writes).toEqual([]);
    });

    it('tells where the default went from the accounts read again, and that the CEO was told', async () => {
      const inBooks = { hasPostedEntry: true };
      serveAccounts([partnerBankAccountFixture, secondAccount, thirdAccount], inBooks);
      stubViewportWidth(1440);
      renderCard(partnerFixture, 'vi');
      const dialog = await askToStop(VCB, 'Ngừng dùng');
      expect(dialog).toHaveAccessibleDescription(/Techcombank, số cuối 0123 sẽ thành/);
      // Someone else stops using Techcombank before the user agrees.
      const left = [partnerBankAccountFixture, { ...secondAccount, isActive: false }, thirdAccount];
      serveAccounts(left, inBooks);

      await agreeToStop(dialog, 'Ngừng dùng');

      const moved = 'Tài khoản mặc định chuyển sang Agribank, số cuối 4567. Đã báo Tổng giám đốc';
      expect(await screen.findByText(moved)).toBeVisible();
      expect(screen.getByText(STOPPED)).toBeVisible();
      expect(cellTexts(await findRow('Agribank'))[4]).toBe('Có');
    });

    it.each([
      {
        name: 'no account is left to be the default',
        accounts: [partnerBankAccountFixture, { ...secondAccount, isActive: false }],
      },
      {
        name: 'another account is the default',
        accounts: [
          { ...secondAccount, isDefault: true },
          { ...partnerBankAccountFixture, isDefault: false },
        ],
      },
    ])('says no more than that it is done when $name', async ({ accounts }) => {
      serveAccounts(accounts, { hasPostedEntry: true });
      stubViewportWidth(1440);
      renderCard(partnerFixture, 'vi');

      await stopVietcombank();

      expect((await screen.findByText(STOPPED)).closest('[role="status"]')).toHaveTextContent(
        new RegExp(`^${STOPPED}$`),
      );
    });

    it.each([
      {
        failure: 'another account was to be the default (3h)',
        accounts: [partnerBankAccountFixture, secondAccount],
        status: 500,
        reason: 'Ngừng dùng tài khoản không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
      },
      {
        failure: 'none was left to be the default (MSG-CHUNG-33)',
        accounts: [partnerBankAccountFixture, { ...secondAccount, isActive: false }],
        status: 500,
        reason: UNEXPECTED_VI,
      },
      {
        failure: 'it was not the default (MSG-CHUNG-33)',
        accounts: [{ ...partnerBankAccountFixture, isDefault: false }],
        status: 500,
        reason: UNEXPECTED_VI,
      },
      {
        // It may have been carried out all the same: nothing says that the data did not change.
        failure: 'it was not answered in time',
        accounts: [partnerBankAccountFixture, secondAccount],
        status: 504,
        reason: createI18n('vi').t('error.timeout', { ns: 'common' }),
      },
    ])('stays open to say why it failed: $failure', async ({ accounts, status, reason }) => {
      serveAccounts(accounts);
      breakWrites(status);
      stubViewportWidth(1440);
      renderCard(partnerFixture, 'vi');

      await stopVietcombank();

      const dialog = screen.getByRole('dialog', { name: TITLE });
      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        `Chưa cập nhật được tài khoản${reason}`,
      );
      expect(within(dialog).getByRole('button', { name: 'Ngừng dùng' })).toBeEnabled();
      expect(cellTexts(await findRow('Vietcombank'))[5]).toBe('Đang dùng');
    });
  });

  describe('a dialog whose save or deletion broke half way (UC 4.5, 3h)', () => {
    const UNDONE_SAVE = 'The account was not saved and nothing changed. Please try again';

    /** Saves as "Default" is, then ticked: each time, what the red note of the dialog says. */
    const readNotes = async (dialog: HTMLElement): Promise<(string | null)[]> => {
      const readNote = async () => (await within(dialog).findByRole('alert')).textContent;
      await save(dialog);
      const unticked = await readNote();
      await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Default' }));
      await save(dialog);
      await waitFor(async () => expect(await readNote()).not.toBe(unticked));
      return [unticked, await readNote()];
    };

    it.each([
      {
        dialogName: 'Add account',
        open: async () => {
          const dialog = await openAddDialog();
          await fillAccount(dialog, { number: '0011009999999' });
          return dialog;
        },
      },
      {
        dialogName: 'Edit account',
        open: async () => {
          await chooseInRow(AGRIBANK, 'Edit');
          return screen.findByRole('dialog', { name: 'Edit account' });
        },
      },
    ])(
      'says in "$dialogName" that nothing changed once "Default" was to leave another account',
      async ({ open }) => {
        serveAccounts([partnerBankAccountFixture, thirdAccount]);
        breakWrites();
        stubViewportWidth(1440);
        renderCard();

        expect(await readNotes(await open())).toEqual([
          `The account was not saved${UNEXPECTED}`,
          `The account was not saved${UNDONE_SAVE}`,
        ]);
      },
    );

    it.each([
      {
        account: 'the default, which hands its flag on',
        row: VCB,
        reason: 'The account was not deleted and nothing changed. Please try again',
      },
      { account: 'another account', row: TCB, reason: UNEXPECTED },
    ])('says in the question why $account was not deleted', async ({ row, reason }) => {
      serveAccounts([partnerBankAccountFixture, secondAccount]);
      breakWrites();
      stubViewportWidth(1440);
      renderCard();
      await chooseInRow(row, 'Delete');
      const dialog = await screen.findByRole('dialog');

      await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent(
        `The account was not deleted${reason}`,
      );
    });
  });

  it('edits an account with its bank and number locked (P0-T17-S3)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Edit');

    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    const bank = within(dialog).getByRole('combobox', { name: 'Bank' });
    expect(bank).toBeDisabled();
    expect(bank).toHaveTextContent('Techcombank');
    const number = within(dialog).getByLabelText('Account number');
    expect(number).toBeDisabled();
    expect(number).toHaveValue('19034567890123');
    // Both locked fields say why, in the line under the number (UC 4.5, 4a; QT-27.2 a), which
    // takes the place of a line under the title.
    expect(within(dialog).getByText(NUMBER_LOCKED)).toBeVisible();
    expect(bank).toHaveAccessibleDescription(NUMBER_LOCKED);
    expect(number).toHaveAccessibleDescription(NUMBER_LOCKED);
    expect(dialog).not.toHaveAccessibleDescription();
    // An account saved without a holder gets one before it can be saved again (C7).
    await save(dialog);
    expect(
      await within(dialog).findByText('The account holder is missing. Enter it'),
    ).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Account holder'), '  An Phat Paper  ');
    await save(dialog);

    await waitForDialogToClose();
    expect(writes).toEqual([
      {
        method: 'PATCH',
        accountId: 'pba-2',
        body: {
          accountHolder: 'An Phat Paper',
          branch: 'Hoan Kiem',
          expectedUpdatedAt: secondAccount.updatedAt,
        },
      },
    ]);
  });

  it('sends "Default" from "Edit account" once it is ticked, with the version it was read at', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Edit');
    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    await userEvent.type(within(dialog).getByLabelText('Account holder'), 'An Phat Paper');
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Default' }));
    await save(dialog);

    await waitForDialogToClose();
    // The old default gives the flag up (QT-07 a).
    await waitFor(() => expect(bankColumn()).toEqual(['Techcombank', 'Vietcombank']));
    expect(cellTexts(screen.getByRole('row', { name: /Vietcombank/ }))[4]).toBe('Make default');
    expect(writes).toEqual([
      {
        method: 'PATCH',
        accountId: 'pba-2',
        body: {
          accountHolder: 'An Phat Paper',
          branch: 'Hoan Kiem',
          isDefault: true,
          expectedUpdatedAt: secondAccount.updatedAt,
        },
      },
    ]);
  });

  it('takes the default mark off in "Edit account" and gives it to no other account (UC 4.5 step 4)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(VCB, 'Edit');
    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    const box = within(dialog).getByRole('checkbox', { name: 'Default' });
    expect(box).toBeChecked();
    expect(box).toBeEnabled();
    await userEvent.click(box);
    await save(dialog);

    await waitForDialogToClose();
    const defaultCellOf = (name: RegExp) => cellTexts(screen.getByRole('row', { name }))[4];
    await waitFor(() => expect(defaultCellOf(/Vietcombank/)).toBe('Make default'));
    expect(defaultCellOf(/Techcombank/)).toBe('Make default');
    expect(writes).toEqual([
      expect.objectContaining({
        accountId: partnerBankAccountFixture.id,
        body: expect.objectContaining({ isDefault: false }),
      }),
    ]);
  });

  it('says in "Edit account" that someone else changed the account (409), stays open, and the row shows their save', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();
    await chooseInRow(TCB, 'Edit');
    let dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    // Meanwhile someone else gives the account a holder; this page read it before.
    const theirs: IPartnerBankAccount = {
      ...secondAccount,
      accountHolder: 'Techcom Co',
      updatedAt: '2026-06-01T00:00:00.000Z',
    };
    const writes = serveAccounts([partnerBankAccountFixture, theirs]);

    await userEvent.type(within(dialog).getByLabelText('Account holder'), 'An Phat Paper');
    await save(dialog);

    // Nothing is saved over theirs (examples-and-nfr, row 6): the dialog says so and keeps what
    // was typed, and the list behind it is read again.
    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('The account was not saved');
    expect(callout).toHaveTextContent(CHANGED_BY_OTHER);
    expect(within(dialog).getByLabelText('Account holder')).toHaveValue('An Phat Paper');
    await waitFor(() =>
      expect(cellTexts(screen.getByRole('row', { name: /Techcombank/ }))[2]).toBe('Techcom Co'),
    );
    expect(writes).toEqual([
      {
        method: 'PATCH',
        accountId: 'pba-2',
        body: {
          accountHolder: 'An Phat Paper',
          branch: 'Hoan Kiem',
          expectedUpdatedAt: secondAccount.updatedAt,
        },
      },
    ]);

    // Opened again, the dialog starts from their save, and saving it goes through.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Leave anyway' }));
    await waitForDialogToClose();
    await chooseInRow(TCB, 'Edit');
    dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    expect(within(dialog).getByLabelText('Account holder')).toHaveValue('Techcom Co');
    await save(dialog);
    await waitForDialogToClose();
    expect(writes[1]?.body).toEqual({
      accountHolder: 'Techcom Co',
      branch: 'Hoan Kiem',
      expectedUpdatedAt: theirs.updatedAt,
    });
  });

  it('asks before a dialog drops what was typed, and closes at once otherwise (MSG-CHUNG-37)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    let dialog = await openAddDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitForDialogToClose();

    dialog = await openAddDialog();
    await userEvent.type(within(dialog).getByLabelText('Account holder'), 'An Phat');
    // Escape is "Hủy" of a form.
    await userEvent.keyboard('{Escape}');
    const question = await screen.findByRole('dialog', {
      name: 'Unsaved data will be lost. Leave anyway?',
    });
    await userEvent.click(within(question).getByRole('button', { name: 'Stay' }));
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(within(dialog).getByLabelText('Account holder')).toHaveValue('An Phat');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Leave anyway' }));
    await waitForDialogToClose();
    expect(writes).toEqual([]);
  });

  it('keeps the dialog while it saves: the request cannot be called back', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    const answer = Promise.withResolvers<undefined>();
    server.use(http.patch('*/partners/:id/bank-accounts/:accountId', async () => answer.promise));
    stubViewportWidth(1440);
    renderCard();
    await chooseInRow(VCB, 'Edit');
    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    await save(dialog);

    expect(await within(dialog).findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    expect(screen.getByRole('dialog')).toBe(dialog);

    answer.resolve(undefined);
    await waitForDialogToClose();
  });

  it('takes back why a new account was not saved once the form itself is at fault', async () => {
    serveAccounts([partnerBankAccountFixture]);
    server.use(
      http.post('*/partners/:id/bank-accounts', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
      ),
    );
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openAddDialog();
    await fillAccount(dialog);
    await save(dialog);
    expect(await within(dialog).findByText('The account was not saved')).toBeInTheDocument();

    await userEvent.clear(within(dialog).getByLabelText('Account holder'));
    await save(dialog);

    expect(
      await within(dialog).findByText('The account holder is missing. Enter it'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText('The account was not saved')).not.toBeInTheDocument();
  });

  it('takes back why an account was not saved once the form itself is at fault', async () => {
    serveAccounts([partnerBankAccountFixture]);
    server.use(
      http.patch('*/partners/:id/bank-accounts/:accountId', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
      ),
    );
    stubViewportWidth(1440);
    renderCard();
    await chooseInRow(VCB, 'Edit');
    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    await save(dialog);
    expect(await within(dialog).findByText('The account was not saved')).toBeInTheDocument();

    await userEvent.clear(within(dialog).getByLabelText('Account holder'));
    await save(dialog);

    expect(
      await within(dialog).findByText('The account holder is missing. Enter it'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText('The account was not saved')).not.toBeInTheDocument();
  });

  it.each([
    { item: 'Edit', title: 'Edit account', button: 'Save' },
    { item: 'Delete', title: 'Delete the Vietcombank account ending in 7890?', button: 'Delete' },
  ])('gives the focus back to "$button" of "$title" once refused', async (row) => {
    serveAccounts([partnerBankAccountFixture]);
    server.use(
      http.patch('*/partners/:id/bank-accounts/:accountId', refuseLate),
      http.delete('*/partners/:id/bank-accounts/:accountId', refuseLate),
    );
    stubViewportWidth(1440);
    renderCard();
    await chooseInRow(VCB, row.item);
    const dialog = await screen.findByRole('dialog', { name: row.title });
    const button = within(dialog).getByRole('button', { name: row.button });

    await userEvent.click(button);

    expect(await within(dialog).findByRole('alert')).toBeInTheDocument();
    await waitFor(() => expect(button).toHaveFocus());
  });

  describe('"Ngân hàng nước ngoài" (QT-27.1 d; UC 4.5, 3e, 3f)', () => {
    const orbis: IPartner = { ...partnerFixture, name: 'Orbis GmbH', isForeign: true };
    const IBAN = 'DE89370400440532013000';
    const findAddDialog = async () => {
      await userEvent.click(await screen.findByRole('button', { name: 'Thêm tài khoản' }));
      return screen.findByRole('dialog', { name: 'Thêm tài khoản' });
    };
    const pickBank = async (dialog: HTMLElement, name: RegExp) => {
      await userEvent.click(within(dialog).getByRole('combobox', { name: 'Ngân hàng' }));
      await userEvent.click(await screen.findByRole('option', { name }));
    };
    const press = async (dialog: HTMLElement) =>
      userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    it('takes the name and the SWIFT code of the bank, then shows them with the account', async () => {
      const writes = serveAccounts([]);
      stubViewportWidth(1440);
      renderCard(orbis, 'vi');
      const dialog = await findAddDialog();
      const form = within(dialog);
      expect(form.queryByLabelText('Mã SWIFT')).not.toBeInTheDocument();

      await pickBank(dialog, /^Ngân hàng nước ngoài/);
      await userEvent.type(form.getByLabelText('Số tài khoản'), IBAN);
      await userEvent.type(form.getByLabelText('Chủ tài khoản'), 'ORBIS GMBH');
      await press(dialog);

      const bankName = form.getByLabelText('Tên ngân hàng');
      const swiftCode = form.getByLabelText('Mã SWIFT');
      expect(
        await form.findByText('Chưa nhập Tên ngân hàng. Hãy nhập Tên ngân hàng'),
      ).toBeInTheDocument();
      expect(form.getByText('Chưa nhập Mã SWIFT. Hãy nhập Mã SWIFT')).toBeInTheDocument();
      expect(bankName).toHaveFocus();
      expect(bankName).toBeRequired();
      expect(swiftCode).toBeRequired();

      await userEvent.type(bankName, 'Deutsche Bank');
      await userEvent.type(swiftCode, 'DEUTDE');
      expect(
        await form.findByText('Mã SWIFT gồm 8 hoặc 11 ký tự chữ và số. Hãy nhập lại'),
      ).toBeInTheDocument();
      await press(dialog);
      expect(swiftCode).toHaveFocus();
      expect(writes).toEqual([]);

      await userEvent.type(swiftCode, 'ff');
      await press(dialog);

      await waitForDialogToClose();
      expect(writes).toEqual([
        {
          method: 'POST',
          body: {
            bankId: abroad.id,
            foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEFF' },
            accountNo: IBAN,
            accountHolder: 'ORBIS GMBH',
            branch: null,
            isDefault: false,
          },
        },
      ]);
      expect(
        await screen.findByText('Đã thêm tài khoản Deutsche Bank, số cuối 3000'),
      ).toBeVisible();
      expect(bankColumn()).toEqual(['Deutsche Bank (DEUTDEFF)']);
      await chooseInRow(`Deutsche Bank · ${IBAN}`, 'Sửa');
      const editing = within(await screen.findByRole('dialog', { name: 'Sửa tài khoản' }));
      const locked = editing.getByRole('combobox', { name: 'Ngân hàng' });
      expect(locked).toBeDisabled();
      expect(locked).toHaveTextContent('Deutsche Bank (DEUTDEFF)');
    });

    it('marks the bank, the SWIFT code and the number of an account it has already (3a)', async () => {
      serveAccounts([
        {
          ...partnerBankAccountFixture,
          bank: abroad,
          foreignBank: { name: 'Deutsche Bank', swiftCode: 'DEUTDEFF' },
          accountNo: IBAN,
        },
      ]);
      stubViewportWidth(1440);
      renderCard(orbis, 'vi');
      const dialog = await findAddDialog();
      const form = within(dialog);
      await pickBank(dialog, /^Ngân hàng nước ngoài/);
      await userEvent.type(form.getByLabelText('Tên ngân hàng'), 'Deutsche Bank');
      await userEvent.type(form.getByLabelText('Mã SWIFT'), 'DEUTDEFF');
      await userEvent.type(form.getByLabelText('Số tài khoản'), IBAN);
      await userEvent.type(form.getByLabelText('Chủ tài khoản'), 'ORBIS GMBH');
      await press(dialog);

      expect(await form.findByRole('alert')).toHaveTextContent(
        'Tài khoản này đã có trong danh sách',
      );
      const boxes = [
        form.getByRole('combobox', { name: 'Ngân hàng' }),
        form.getByLabelText('Mã SWIFT'),
        form.getByLabelText('Số tài khoản'),
      ];
      boxes.forEach((box) => expect(box).toBeInvalid());

      // The account of another bank: every mark goes.
      await userEvent.type(form.getByLabelText('Mã SWIFT'), '500');
      await waitFor(() => expect(form.queryByRole('alert')).not.toBeInTheDocument());
      boxes.forEach((box) => expect(box).toBeValid());
    });

    it('leaves the two boxes behind once a bank of the catalogue is picked', async () => {
      const writes = serveAccounts([]);
      stubViewportWidth(1440);
      renderCard(orbis, 'vi');
      const dialog = await findAddDialog();
      const form = within(dialog);
      await pickBank(dialog, /^Ngân hàng nước ngoài/);
      await userEvent.type(form.getByLabelText('Tên ngân hàng'), 'Deutsche Bank');

      await pickBank(dialog, /^Vietcombank/);
      expect(form.queryByLabelText('Tên ngân hàng')).not.toBeInTheDocument();
      await userEvent.type(form.getByLabelText('Số tài khoản'), '0011004567890');
      await userEvent.type(form.getByLabelText('Chủ tài khoản'), 'ORBIS GMBH');
      await press(dialog);

      await waitForDialogToClose();
      expect(writes).toHaveLength(1);
      expect(writes[0]).not.toHaveProperty('body.foreignBank');
    });

    it('is not among the banks of a partner not marked "Nước ngoài"', async () => {
      serveAccounts([]);
      stubViewportWidth(1440);
      renderCard(partnerFixture, 'vi');
      const dialog = await findAddDialog();

      await userEvent.type(
        within(dialog).getByRole('combobox', { name: 'Ngân hàng' }),
        'nuoc ngoai',
      );

      expect(
        await screen.findByText('Không tìm thấy ngân hàng phù hợp. Hãy thử từ khóa khác'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('option')).not.toBeInTheDocument();
    });
  });

  describe('the reminder to call the partner (UC 4.5 step 2; 1297-q2)', () => {
    const TITLE = 'Thêm hoặc đổi tài khoản mặc định sẽ báo ngay Tổng giám đốc';
    const DESCRIPTION = 'Hãy gọi xác minh với đối tác qua số điện thoại đã lưu trước khi lưu';
    const openDialogs: [string, () => Promise<void>][] = [
      [
        'Thêm tài khoản',
        async () => userEvent.click(await screen.findByRole('button', { name: 'Thêm tài khoản' })),
      ],
      ['Sửa tài khoản', async () => chooseInRow(VCB, 'Sửa')],
    ];

    it.each(openDialogs)('stands in "%s" of a partner in the books', async (name, open) => {
      serveAccounts([partnerBankAccountFixture], { hasPostedEntry: true });
      stubViewportWidth(1440);
      renderCard(partnerFixture, 'vi');

      await open();

      const dialog = within(await screen.findByRole('dialog', { name }));
      const reminder = await dialog.findByRole('status');
      expect(reminder).toHaveTextContent(TITLE);
      expect(reminder).toHaveTextContent(DESCRIPTION);
    });

    it.each(openDialogs)('is not in "%s" of another partner', async (name, open) => {
      serveAccounts([partnerBankAccountFixture]);
      stubViewportWidth(1440);
      const { queryClient } = renderCard(partnerFixture, 'vi');

      await open();

      const dialog = within(await screen.findByRole('dialog', { name }));
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(dialog.queryByText(TITLE)).not.toBeInTheDocument();
    });
  });

  describe('the question about a holder who is not the partner (UC 4.5, 3g; QT-27.1 e)', () => {
    const QUESTION =
      'Chủ tài khoản khác tên đối tác. Hãy gọi xác minh với đối tác qua số điện thoại đã lưu trước khi lưu';
    const minhAn: IPartner = {
      ...partnerFixture,
      name: 'Công ty TNHH Vật tư Minh An',
      aliases: ['Thiết bị An Phú'],
    };
    const queryQuestion = () => screen.queryByRole('dialog', { name: QUESTION });
    const answer = async (button: string) =>
      userEvent.click(
        within(await screen.findByRole('dialog', { name: QUESTION })).getByRole('button', {
          name: button,
        }),
      );

    /** "Thêm tài khoản" filled in and "Lưu" pressed. */
    const add = async (holder: string) => {
      await userEvent.click(await screen.findByRole('button', { name: 'Thêm tài khoản' }));
      const dialog = await screen.findByRole('dialog', { name: 'Thêm tài khoản' });
      await userEvent.click(within(dialog).getByRole('combobox', { name: 'Ngân hàng' }));
      await userEvent.click(await screen.findByRole('option', { name: /^Vietcombank/ }));
      await userEvent.type(within(dialog).getByLabelText('Số tài khoản'), '0011004567890');
      await userEvent.type(within(dialog).getByLabelText('Chủ tài khoản'), holder);
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
      return dialog;
    };

    it('goes back with what was typed on "Không", and saves once on "Vẫn lưu"', async () => {
      const writes = serveAccounts([]);
      stubViewportWidth(1440);
      renderCard(minhAn, 'vi');

      const dialog = await add('NGUYEN VAN A');
      await answer('Không');

      await waitFor(() => expect(queryQuestion()).not.toBeInTheDocument());
      expect(within(dialog).getByLabelText('Chủ tài khoản')).toHaveValue('NGUYEN VAN A');
      expect(within(dialog).getByLabelText('Số tài khoản')).toHaveValue('0011004567890');
      expect(writes).toEqual([]);

      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
      await answer('Vẫn lưu');

      await waitForDialogToClose();
      expect(await screen.findByText('Đã thêm tài khoản Vietcombank, số cuối 7890')).toBeVisible();
      expect(writes).toEqual([
        {
          method: 'POST',
          body: expect.objectContaining({ accountHolder: 'NGUYEN VAN A' }),
        },
      ]);
    });

    it.each([
      ['its name', 'CONG TY TNHH VAT TU MINH AN'],
      ['a name close to it', 'Cty Minh An'],
      ['an alias', 'CONG TY THIET BI AN PHU'],
    ])('is not asked for %s', async (_name, holder) => {
      const writes = serveAccounts([]);
      stubViewportWidth(1440);
      renderCard(minhAn, 'vi');

      await add(holder);

      await waitForDialogToClose();
      expect(writes).toHaveLength(1);
    });

    it('is asked in "Sửa tài khoản" of a holder just changed, not of the one saved (1297-q3)', async () => {
      const writes = serveAccounts([{ ...partnerBankAccountFixture, accountHolder: 'AN BINH' }]);
      stubViewportWidth(1440);
      renderCard(minhAn, 'vi');
      const openEdit = async () => {
        await chooseInRow(VCB, 'Sửa');
        return within(await screen.findByRole('dialog', { name: 'Sửa tài khoản' }));
      };

      let dialog = await openEdit();
      await userEvent.type(dialog.getByLabelText('Chi nhánh'), 'Hà Nội');
      await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));
      await waitForDialogToClose();
      expect(writes).toHaveLength(1);

      dialog = await openEdit();
      const holder = dialog.getByLabelText('Chủ tài khoản');
      await userEvent.clear(holder);
      await userEvent.type(holder, 'NGUYEN VAN A');
      await userEvent.click(dialog.getByRole('button', { name: 'Lưu' }));
      await answer('Vẫn lưu');

      await waitForDialogToClose();
      expect(writes).toHaveLength(2);
      expect(writes[1]).toMatchObject({ body: { accountHolder: 'NGUYEN VAN A' } });
    });
  });

  it('locks "Default" for an inactive account and says why', async () => {
    serveAccounts([{ ...secondAccount, isActive: false }]);
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Edit');

    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    const box = within(dialog).getByRole('checkbox', { name: 'Default' });
    expect(box).toBeDisabled();
    expect(box).toHaveAccessibleDescription(
      'This account is inactive: use it again before making it the default',
    );
  });

  it('deletes an account once the user confirms (P0-T17-S3)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    // The question names the account by its bank and the last 4 digits (UC 4.5, step 6).
    await chooseInRow(TCB, 'Delete');
    let dialog = await screen.findByRole('dialog', {
      name: 'Delete the Techcombank account ending in 0123?',
    });
    expect(dialog).toHaveAccessibleDescription('This cannot be undone');
    // "Không" and a red "Xóa".
    expect(within(dialog).getByRole('button', { name: 'Delete' })).toHaveClass(
      buttonVariants({ variant: 'destructive' }),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'No' }));
    await waitForDialogToClose();
    expect(writes).toEqual([]);

    // The default goes to the active account added first, and the question names it (QT-07 c).
    await chooseInRow(VCB, 'Delete');
    dialog = await screen.findByRole('dialog', {
      name: 'Delete the Vietcombank account ending in 7890?',
    });
    expect(dialog).toHaveAccessibleDescription(
      'This cannot be undone. The default moves to the Techcombank account ending in 0123',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitForDialogToClose();
    await waitFor(() =>
      expect(screen.queryByRole('row', { name: /Vietcombank/ })).not.toBeInTheDocument(),
    );
    expect(cellTexts(screen.getByRole('row', { name: /Techcombank/ }))[4]).toBe('Yes');
    expect(writes).toEqual([{ method: 'DELETE', accountId: 'pba-1' }]);
    // The row took its button with it: the focus goes to "Add account", not to the page.
    expect(screen.getByRole('button', { name: 'Add account' })).toHaveFocus();
    expect(screen.getByText('The Vietcombank account ending in 7890 was deleted')).toBeVisible();
  });

  it('names the account the default goes to, or says none is left (QT-07 c, d)', async () => {
    serveAccounts([partnerBankAccountFixture, { ...secondAccount, isActive: false }, thirdAccount]);
    stubViewportWidth(1440);
    renderCard();

    const vietcombankQuestion = 'Delete the Vietcombank account ending in 7890?';
    await chooseInRow(VCB, 'Delete');
    let dialog = await screen.findByRole('dialog', { name: vietcombankQuestion });
    // Techcombank was added before Agribank, but it is out of use.
    expect(dialog).toHaveAccessibleDescription(
      'This cannot be undone. The default moves to the Agribank account ending in 4567',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'No' }));
    await waitForDialogToClose();

    await agreeToStop(await askToStop(AGRIBANK));
    await waitForDialogToClose();
    await chooseInRow(VCB, 'Delete');
    dialog = await screen.findByRole('dialog', { name: vietcombankQuestion });
    expect(dialog).toHaveAccessibleDescription(
      'This cannot be undone. The partner will have no default account left',
    );
  });

  it("names a person's account by the last 4 digits its mask keeps (QT-34 a)", async () => {
    serveAccounts([individualBankAccountFixture]);
    stubViewportWidth(1440);
    renderCard(individualPartnerFixture);

    await chooseInRow(`Vietcombank · ${individualBankAccountFixture.accountNo}`, 'Delete');

    expect(
      await screen.findByRole('dialog', { name: 'Delete the Vietcombank account ending in 7654?' }),
    ).toBeInTheDocument();
  });

  it('keeps "No" and "Delete" until the deletion answers', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    const answer = Promise.withResolvers<undefined>();
    // Holds the deletion back, then leaves it to the accounts above.
    server.use(http.delete('*/partners/:id/bank-accounts/:accountId', async () => answer.promise));
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Delete');
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete the Techcombank account ending in 0123?',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    // Sent, the deletion cannot be called back: the question waits for it.
    expect(await within(dialog).findByRole('button', { name: 'Deleting…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'No' })).toBeDisabled();
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBe(dialog);

    answer.resolve(undefined);
    await waitForDialogToClose();
    expect(screen.getByRole('button', { name: 'Add account' })).toHaveFocus();
    expect(screen.queryByRole('row', { name: /Techcombank/ })).not.toBeInTheDocument();
    expect(writes).toEqual([{ method: 'DELETE', accountId: 'pba-2' }]);
  });

  it('says who deleted the account first, in the question (MSG-CHUNG-10)', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    const who = ['Trần Thị Bình', ECompanyRole.Accountant, '2027-01-12T03:05:00.000Z'];
    const mentions = [...nameInRefusal(secondAccount), ...who];
    server.use(
      http.delete('*/partners/:id/bank-accounts/:accountId', () =>
        HttpResponse.json({ code: EApiErrorCode.RecordRemoved, mentions }, { status: 409 }),
      ),
    );
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Delete');
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete the Techcombank account ending in 0123?',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The Techcombank account ending in 0123 was deleted by Trần Thị Bình, Accountant, at ' +
        '10:05 12/01/2027. Reload the page',
    );
  });

  it('takes an account that is not there as deleted', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    server.use(http.delete('*/partners/:id/bank-accounts/:accountId', notFound));
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Delete');
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete the Techcombank account ending in 0123?',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitForDialogToClose();
    expect(screen.getByRole('button', { name: 'Add account' })).toHaveFocus();
  });

  it.each([
    {
      code: EApiErrorCode.PartnerMerged,
      mentions: ['NCC0001', 'DT00125'],
      reason:
        'Partner NCC0001 is Merged, so it cannot be edited. Do this on the partner kept, DT00125',
    },
    {
      code: EApiErrorCode.PartnerBankAccountInactive,
      mentions: [],
      reason: 'An inactive account cannot be the default',
    },
    // MSG-CHUNG-04: someone else made it the default first.
    {
      code: EApiErrorCode.DoneBySomeoneElse,
      mentions: [],
      reason: 'Someone else has just done this. Reload the page',
    },
    {
      code: EApiErrorCode.RecordRemoved,
      mentions: [...nameInRefusal(secondAccount), 'Trần Thị Bình', '', '2027-01-12T03:05:00.000Z'],
      reason:
        'The Techcombank account ending in 0123 was deleted by Trần Thị Bình at 10:05 12/01/2027. ' +
        'Reload the page',
    },
    {
      code: EApiErrorCode.RecordRemoved,
      mentions: [
        EAuditObjectType.Partner,
        'NCC0001',
        '',
        'Trần Thị Bình',
        '',
        '2027-01-12T03:05:00.000Z',
      ],
      reason: 'Partner NCC0001 was deleted by Trần Thị Bình at 10:05 12/01/2027. Reload the page',
    },
    {
      code: EApiErrorCode.RecordChangedByYou,
      mentions: [...nameInRefusal(secondAccount), '2027-01-12T03:05:00.000Z'],
      reason:
        'You just changed the Techcombank account ending in 0123 in another browser tab at ' +
        '10:05 12/01/2027. Reload the page to see the latest version',
    },
  ])('says why a change from the menu failed: $code', async ({ code, mentions, reason }) => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    server.use(
      http.patch('*/partners/:id/bank-accounts/:accountId', () =>
        HttpResponse.json({ code, mentions }, { status: 409 }),
      ),
    );
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Make default');

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('The account was not updated');
    expect(callout).toHaveTextContent(reason);
  });

  it('refuses "Stop using" that someone else did first, writing it once (409)', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();
    await findRow('Techcombank');
    // Meanwhile someone else stops using Techcombank; this page has not read it.
    const writes = serveAccounts([
      partnerBankAccountFixture,
      { ...secondAccount, isActive: false, updatedAt: '2026-06-01T00:00:00.000Z' },
    ]);

    const dialog = await askToStop(TCB);
    await agreeToStop(dialog);

    // The later click learns who was first (MSG-CHUNG-02), and the list shows their change. Sent
    // again, it could only be refused again.
    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('The account was not updated');
    expect(callout).toHaveTextContent(CHANGED_BY_OTHER);
    expect(within(dialog).getByRole('button', { name: 'Stop using' })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'No' }));
    await waitForDialogToClose();
    await waitFor(() =>
      expect(cellTexts(screen.getByRole('row', { name: /Techcombank/ }))[5]).toBe('Inactive'),
    );
    expect(writes).toEqual([
      {
        method: 'PATCH',
        accountId: 'pba-2',
        body: { isActive: false, expectedUpdatedAt: secondAccount.updatedAt },
      },
    ]);
  });

  it('keeps "Edit" and "Stop using" until a change of a row has read the accounts again', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();
    await findRow('Techcombank');
    // Holds the list read again after the change, then leaves it to the accounts above.
    const reread = Promise.withResolvers<undefined>();
    server.use(http.get('*/partners/:id/bank-accounts', async () => reread.promise));

    await chooseInRow(TCB, 'Make default');

    // Vietcombank gives the flag up, so the version on screen is on its way out: a dialog opened
    // on it would save against it and be refused, as if someone else had changed the account.
    const edit = screen.getByRole('button', { name: `Edit ${VCB}` });
    const stop = screen.getByRole('button', { name: `Stop using ${VCB}` });
    [edit, stop].forEach((link) => {
      expect(link).toHaveAttribute('aria-disabled', 'true');
    });
    await userEvent.click(edit);
    await userEvent.click(stop);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    reread.resolve(undefined);
    await waitFor(() => expect(bankColumn()).toEqual(['Techcombank', 'Vietcombank']));

    await chooseInRow(VCB, 'Edit');
    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    await save(dialog);
    await waitForDialogToClose();
    expect(writes[1]).toEqual({
      method: 'PATCH',
      accountId: 'pba-1',
      body: {
        accountHolder: partnerBankAccountFixture.accountHolder,
        branch: partnerBankAccountFixture.branch,
        expectedUpdatedAt: writeTime(1),
      },
    });
  });

  it.each([
    { dialog: 'Add account', open: openAddDialog },
    { dialog: 'Edit account', open: async () => chooseInRow(VCB, 'Edit') },
    { dialog: 'the question of "Stop using"', open: async () => askToStop(VCB) },
    {
      dialog: 'the question of "Delete"',
      open: async () => chooseInRow(VCB, 'Delete'),
    },
  ])('clears a change that failed once $dialog opens', async ({ open }) => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    server.use(
      http.patch('*/partners/:id/bank-accounts/:accountId', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
      ),
    );
    stubViewportWidth(1440);
    renderCard();

    await chooseInRow(TCB, 'Make default');
    expect(await screen.findByText('The account was not updated')).toBeInTheDocument();
    await open();

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText('The account was not updated')).not.toBeInTheDocument();
  });

  it('shows the words of UC 4.5 as the spec writes them', async () => {
    // Vietcombank is not the default: deleting it takes no flag along.
    serveAccounts([
      { ...partnerBankAccountFixture, isDefault: false },
      { ...secondAccount, isDefault: true },
    ]);
    stubViewportWidth(1440);
    renderCard(partnerFixture, 'vi');
    const closeDialog = async (dialog: HTMLElement) => {
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      const leave = screen.queryByRole('button', { name: 'Vẫn rời đi' });
      if (leave) await userEvent.click(leave);
      await waitForDialogToClose();
    };

    // Step 2, QT-27.2 b.
    const card = await screen.findByRole('region', { name: 'Tài khoản ngân hàng' });
    expect(
      within(card).getByText(
        'Đổi số tài khoản: Thêm tài khoản, đánh dấu Mặc định, rồi Ngừng dùng tài khoản cũ',
      ),
    ).toBeInTheDocument();

    // 3b, then 3c.
    await userEvent.click(within(card).getByRole('button', { name: 'Thêm tài khoản' }));
    let dialog = await screen.findByRole('dialog', { name: 'Thêm tài khoản' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(
      await within(dialog).findByText('Chưa chọn Ngân hàng. Hãy chọn Ngân hàng'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Chưa nhập Số tài khoản. Hãy nhập Số tài khoản'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText('Chưa nhập Chủ tài khoản. Hãy nhập Chủ tài khoản'),
    ).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Số tài khoản'), '0011-004567');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(
      await within(dialog).findByText(
        'Số tài khoản chỉ gồm chữ không dấu và chữ số, tối đa 34 ký tự. Hãy nhập lại',
      ),
    ).toBeInTheDocument();
    await closeDialog(dialog);

    // 4a.
    await chooseInRow(VCB, 'Sửa');
    dialog = await screen.findByRole('dialog', { name: 'Sửa tài khoản' });
    const locked = 'Không sửa được số tài khoản đã lưu. Hãy thêm tài khoản mới';
    expect(within(dialog).getByRole('combobox', { name: 'Ngân hàng' })).toHaveAccessibleDescription(
      locked,
    );
    expect(within(dialog).getByLabelText('Số tài khoản')).toHaveAccessibleDescription(locked);
    await closeDialog(dialog);

    // Step 6.
    await chooseInRow(VCB, 'Xóa');
    dialog = await screen.findByRole('dialog', {
      name: 'Xóa tài khoản Vietcombank, số cuối 7890?',
    });
    expect(dialog).toHaveAccessibleDescription('Việc này không hoàn tác được');
    expect(within(dialog).getByRole('button', { name: 'Không' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Xóa' })).toBeInTheDocument();
  });
});

describe('PartnerBankAccountCard for the cells of the user (QT-19 d, e)', () => {
  /** The accounts are on screen: a number shows in a cell, or in the first line of an item. */
  const findAccounts = async () => screen.findByText(/0011004567890/);

  it.each([1440, 768, 375])(
    'only lists the accounts for a user who may only view them, at %ipx (UC 4.5, 1a)',
    async (width) => {
      signInWith(fin03Cells());
      serveAccounts([partnerBankAccountFixture, secondAccount]);
      stubViewportWidth(width);
      renderCard();

      await findAccounts();
      const card = screen.getByRole('region', { name: 'Bank accounts' });
      expect(within(card).queryByRole('button')).not.toBeInTheDocument();
      expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
      // The hint stays, as for any user (QT-27.2 b: "luôn có").
      expect(within(card).getByText(CHANGE_NUMBER_HINT)).toBeInTheDocument();
    },
  );

  it.each([
    [1440, 'table'],
    [375, 'list'],
  ] as const)(
    'says under the accounts how to change a number, at %ipx, for Update (QT-27.2 b)',
    async (width, accountsRole) => {
      signInWith(fin03Cells(EPermissionAction.Update));
      serveAccounts([partnerBankAccountFixture, secondAccount]);
      stubViewportWidth(width);
      renderCard();

      await findAccounts();
      const card = screen.getByRole('region', { name: 'Bank accounts' });
      const hint = within(card).getByText(CHANGE_NUMBER_HINT);
      // After the accounts, not among them.
      expect(within(card).getByRole(accountsRole).compareDocumentPosition(hint)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    },
  );

  /** What a row offers: its links on a desktop, the items of "…" on a tablet. */
  const readActions = async (width: number, account: string): Promise<(string | null)[]> => {
    if (width === 1440) {
      // The cells name the row: the bank and the number, without the dot between them.
      const row = screen.getByRole('row', { name: new RegExp(account.replace(' · ', ' ')) });
      return within(row)
        .getAllByRole('button')
        .map(({ textContent }) => textContent);
    }
    await openMenu(account);
    const names = menuItemNames();
    await userEvent.keyboard('{Escape}');
    return names;
  };

  // On a desktop "Make default" stands in the column of the flag, before the links of the end.
  it.each([
    [1440, ['Make default', 'Edit']],
    [768, ['Edit', 'Make default']],
  ])(
    'offers "Add account", "Edit" and "Make default" for Update alone, at %ipx',
    async (width, actions) => {
      signInWith(fin03Cells(EPermissionAction.Update));
      serveAccounts([partnerBankAccountFixture, secondAccount]);
      stubViewportWidth(width);
      renderCard();

      await findAccounts();
      expect(screen.getByRole('button', { name: 'Add account' })).toBeInTheDocument();
      await expect(readActions(width, TCB)).resolves.toEqual(actions);
    },
  );

  it.each([1440, 768])('offers the rest for Delete alone, at %ipx', async (width) => {
    signInWith(fin03Cells(EPermissionAction.Delete));
    serveAccounts([partnerBankAccountFixture, { ...secondAccount, isActive: false }]);
    stubViewportWidth(width);
    renderCard();

    await findAccounts();
    await expect(readActions(width, VCB)).resolves.toEqual(['Stop using', 'Delete']);
    await expect(readActions(width, TCB)).resolves.toEqual(['Use again', 'Delete']);
    // No "Sửa" (UC 4.5, 1a).
    expect(screen.queryByRole('button', { name: 'Add account' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit/ })).not.toBeInTheDocument();
    // The hint stays for this user too, as the spec has it always (QT-27.2 b: "luôn có").
    expect(screen.getByText(CHANGE_NUMBER_HINT)).toBeInTheDocument();
  });

  it('shows no button while the working company is inactive (FIN-01 QT-16.2)', async () => {
    signInWith(fin03Cells(EPermissionAction.Update, EPermissionAction.Delete), {
      ...hoanLongFixture,
      isActive: false,
    });
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await findAccounts();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument();
  });
});

describe('PartnerBankAccountCard when the backend refuses a user it shows the buttons to', () => {
  /**
   * The cells changed after the session was read: a 403. Not an administrator, whose session lists
   * no write cell of FIN-03 and so shows them no button.
   */
  const refuse = () => HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 });
  const NO_PERMISSION = 'You do not have permission to do this. Contact your administrator';

  beforeEach(() => {
    signInWith(fin03Cells(EPermissionAction.Update, EPermissionAction.Delete));
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    server.use(
      http.post('*/partners/:id/bank-accounts', refuse),
      http.patch('*/partners/:id/bank-accounts/:accountId', refuse),
      http.delete('*/partners/:id/bank-accounts/:accountId', refuse),
    );
    stubViewportWidth(1440);
  });

  it('says so in "Add account", which stays open', async () => {
    renderCard();
    const dialog = await openAddDialog();
    await fillAccount(dialog);
    await save(dialog);

    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('The account was not saved');
    expect(callout).toHaveTextContent(NO_PERMISSION);
  });

  it('says so in "Edit account", which stays open', async () => {
    renderCard();
    await chooseInRow(VCB, 'Edit');
    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    await save(dialog);

    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('The account was not saved');
    expect(callout).toHaveTextContent(NO_PERMISSION);
  });

  it('says so in the question of "Delete", which stays open', async () => {
    renderCard();
    await chooseInRow(TCB, 'Delete');
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete the Techcombank account ending in 0123?',
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('The account was not deleted');
    expect(callout).toHaveTextContent(NO_PERMISSION);
  });

  it('says so in the question of "Stop using", which stays open', async () => {
    renderCard();
    const dialog = await askToStop(TCB);
    await agreeToStop(dialog);

    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('The account was not updated');
    expect(callout).toHaveTextContent(NO_PERMISSION);
  });

  it('says so above the accounts after "Make default"', async () => {
    renderCard();
    await chooseInRow(TCB, 'Make default');

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('The account was not updated');
    expect(callout).toHaveTextContent(NO_PERMISSION);
  });
});
