import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  bankFixture,
  partnerBankAccountFixture,
  partnerFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerBankAccountCard } from './partner-bank-account-card';

import type {
  IBank,
  ICreatePartnerBankAccountInput,
  IPartner,
  IPartnerBankAccount,
  IUpdatePartnerBankAccountInput,
} from '@finny/shared';

const techcombank: IBank = { id: 'bk-2', code: 'TCB', name: 'Techcombank' };
const banks = [bankFixture, techcombank];

/** "B" of P0-T17-S3: a second account of the partner, not the default, saved with no holder. */
const secondAccount: IPartnerBankAccount = {
  ...partnerBankAccountFixture,
  id: 'pba-2',
  bank: techcombank,
  accountNo: '19034567890123',
  accountHolder: null,
  branch: 'Hoan Kiem',
  isDefault: false,
};

const VCB = 'Vietcombank · 0011004567890';
const TCB = 'Techcombank · 19034567890123';

interface IWrite {
  method: string;
  accountId?: string;
  body?: unknown;
}

/** The backend's order: the default first, then the oldest, then by number. */
const byBackendOrder = (a: IPartnerBankAccount, b: IPartnerBankAccount): number =>
  Number(b.isDefault) - Number(a.isDefault) ||
  a.createdAt.localeCompare(b.createdAt) ||
  a.accountNo.localeCompare(b.accountNo) ||
  a.id.localeCompare(b.id);

const notFound = () => HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 });

/**
 * The partner's accounts kept as the backend keeps them and in its order: a bank and number
 * taken twice is a 409, one default at most, an account taken out of use is no longer the
 * default and cannot be made it (C6), and an account that is gone is a 404. Every write is
 * kept, with its body.
 */
const serveAccounts = (initial: IPartnerBankAccount[]): IWrite[] => {
  let accounts = initial;
  const writes: IWrite[] = [];
  const withDefault = (accountId: string) =>
    accounts.map((account) => ({ ...account, isDefault: account.id === accountId }));
  const findAccount = (accountId: string) => accounts.find(({ id }) => id === accountId);

  server.use(
    http.get('*/banks', () => HttpResponse.json(banks)),
    http.get('*/partners/:id/bank-accounts', () =>
      HttpResponse.json([...accounts].sort(byBackendOrder)),
    ),
    http.post('*/partners/:id/bank-accounts', async ({ request }) => {
      const body = (await request.json()) as ICreatePartnerBankAccountInput;
      writes.push({ method: 'POST', body });
      const isTaken = accounts.some(
        (account) => account.bank.id === body.bankId && account.accountNo === body.accountNo,
      );
      if (isTaken) {
        return HttpResponse.json({ code: EApiErrorCode.PartnerBankAccountTaken }, { status: 409 });
      }
      const created: IPartnerBankAccount = {
        ...partnerBankAccountFixture,
        id: `pba-${accounts.length + 1}`,
        bank: banks.find((bank) => bank.id === body.bankId) ?? bankFixture,
        accountNo: body.accountNo,
        accountHolder: body.accountHolder,
        branch: body.branch ?? null,
        isDefault: false,
      };
      accounts = [...accounts, created];
      if (body.isDefault) accounts = withDefault(created.id);
      return HttpResponse.json(findAccount(created.id), { status: 201 });
    }),
    http.patch('*/partners/:id/bank-accounts/:accountId', async ({ request, params }) => {
      const body = (await request.json()) as IUpdatePartnerBankAccountInput;
      const accountId = String(params.accountId);
      writes.push({ method: 'PATCH', accountId, body });
      const stored = findAccount(accountId);
      if (!stored) return notFound();
      if (body.isDefault === true && !(body.isActive ?? stored.isActive)) {
        return HttpResponse.json(
          { code: EApiErrorCode.PartnerBankAccountInactive },
          { status: 409 },
        );
      }
      const change = body.isActive === false ? { ...body, isDefault: false } : body;
      accounts = accounts.map((account) =>
        account.id === accountId ? { ...account, ...change } : account,
      );
      if (body.isDefault) accounts = withDefault(accountId);
      return HttpResponse.json(findAccount(accountId));
    }),
    http.delete('*/partners/:id/bank-accounts/:accountId', ({ params }) => {
      const accountId = String(params.accountId);
      writes.push({ method: 'DELETE', accountId });
      if (!findAccount(accountId)) return notFound();
      accounts = accounts.filter(({ id }) => id !== accountId);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return writes;
};

const renderCard = (partner: IPartner = partnerFixture) =>
  renderWithProviders(<PartnerBankAccountCard partner={partner} />);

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

/** Opens the menu of a row: "Sửa ▾" on a desktop, "…" below it. */
const openMenu = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }));

const chooseFromMenu = async (menuName: string, item: string) => {
  await openMenu(menuName);
  await userEvent.click(screen.getByRole('menuitem', { name: item }));
};

const openAddDialog = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Add account' }));
  return screen.findByRole('dialog', { name: 'Add account' });
};

const fillAccount = async (
  dialog: HTMLElement,
  { number = '0011004567890', holder = 'CONG TY TNHH GIAY AN PHAT' } = {},
) => {
  const bank = within(dialog).getByRole('combobox', { name: 'Bank' });
  await waitFor(() => expect(bank).toBeEnabled());
  await userEvent.click(bank);
  await userEvent.click(screen.getByRole('option', { name: 'Vietcombank' }));
  await userEvent.type(within(dialog).getByLabelText('Account number'), number);
  await userEvent.type(within(dialog).getByLabelText('Account holder'), holder);
};

const save = async (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

const waitForDialogToClose = async () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

beforeAll(stubModalDialogs);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PartnerBankAccountCard', () => {
  it('lists the accounts in seven columns on a desktop', async () => {
    serveAccounts([partnerBankAccountFixture]);
    stubViewportWidth(1440);
    renderCard();

    const card = screen.getByRole('region', { name: 'Bank accounts' });
    expect(
      within(card).getByText('The default account is filled in when paying out'),
    ).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Add account' })).toBeInTheDocument();
    const row = await findRow('Vietcombank');
    ['Bank', 'Account number', 'Account holder', 'Branch', 'Default', 'Status', 'Actions'].forEach(
      (name) => {
        expect(screen.getByRole('columnheader', { name })).toBeInTheDocument();
      },
    );
    expect(cellTexts(row)).toEqual([
      'Vietcombank',
      '0011004567890',
      'An Phat Paper Co., Ltd',
      '',
      'Yes',
      'In use',
      'Edit',
    ]);
    expect(within(row).getByRole('button', { name: `Edit ${VCB}` })).toBeInTheDocument();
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

    await openMenu(`Actions for ${TCB}`);

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Edit',
      'Make default',
      'Stop using',
      'Delete',
    ]);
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
          ? HttpResponse.json({}, { status: 500 })
          : HttpResponse.json([partnerBankAccountFixture]),
      ),
    );
    stubViewportWidth(1440);
    renderCard();

    const retry = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Please try again.');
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

    await chooseFromMenu(`Edit ${TCB}`, 'Make default');

    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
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
    await fillAccount(dialog);
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Default' }));
    await save(dialog);

    await waitForDialogToClose();
    const row = await findRow('Vietcombank');
    expect(cellTexts(row).slice(4, 6)).toEqual(['Yes', 'In use']);
    expect(writes).toEqual([
      {
        method: 'POST',
        body: {
          bankId: 'bk-1',
          accountNo: '0011004567890',
          accountHolder: 'CONG TY TNHH GIAY AN PHAT',
          branch: null,
          isDefault: true,
        },
      },
    ]);

    dialog = await openAddDialog();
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

    // Another number is another account: both boxes and the callout let go.
    await userEvent.type(number, '1');
    await waitFor(() => expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument());
    expect(bank).toBeValid();
    expect(number).toBeValid();
  });

  it('checks the account number before sending it (P0-T17-S2)', async () => {
    const writes = serveAccounts([]);
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openAddDialog();

    await save(dialog);
    expect(await within(dialog).findAllByText('This field is required')).toHaveLength(3);
    expect(within(dialog).getByRole('combobox', { name: 'Bank' })).toHaveFocus();

    await fillAccount(dialog, { number: '12345' });
    await save(dialog);
    expect(
      await within(dialog).findByText('An account number has 6 to 20 digits'),
    ).toBeInTheDocument();

    const number = within(dialog).getByLabelText('Account number');
    await userEvent.clear(number);
    await userEvent.type(number, '0011-004567');
    await save(dialog);
    expect(within(dialog).getByText('An account number has 6 to 20 digits')).toBeInTheDocument();
    expect(writes).toEqual([]);

    await userEvent.clear(number);
    await userEvent.type(number, '0011 0045 67890');
    await save(dialog);

    await waitForDialogToClose();
    expect(writes).toEqual([
      { method: 'POST', body: expect.objectContaining({ accountNo: '0011004567890' }) },
    ]);
  });

  it('moves the default to another account (P0-T17-S3)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await chooseFromMenu(`Edit ${TCB}`, 'Make default');

    const techcombankRow = await findRow('Techcombank');
    await waitFor(() => expect(cellTexts(techcombankRow)[4]).toBe('Yes'));
    expect(cellTexts(await findRow('Vietcombank'))[4]).toBe('');
    expect(bankColumn()).toEqual(['Techcombank', 'Vietcombank']);
    expect(writes).toEqual([{ method: 'PATCH', accountId: 'pba-2', body: { isDefault: true } }]);
  });

  it('stops using an account and uses it again (P0-T17-S3)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await chooseFromMenu(`Edit ${VCB}`, 'Stop using');

    const row = await findRow('Vietcombank');
    await waitFor(() => expect(cellTexts(row)[5]).toBe('Inactive'));
    // The default does not stay on an account out of use.
    expect(cellTexts(row)[4]).toBe('');
    await openMenu(`Edit ${VCB}`);
    expect(screen.queryByRole('menuitem', { name: 'Make default' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('menuitem', { name: 'Use again' }));

    await waitFor(() => expect(cellTexts(row)[5]).toBe('In use'));
    expect(writes.map(({ body }) => body)).toEqual([{ isActive: false }, { isActive: true }]);
  });

  it('edits an account with its bank and number locked (P0-T17-S3)', async () => {
    const writes = serveAccounts([partnerBankAccountFixture, secondAccount]);
    stubViewportWidth(1440);
    renderCard();

    await chooseFromMenu(`Edit ${TCB}`, 'Edit');

    const dialog = await screen.findByRole('dialog', { name: 'Edit account' });
    expect(within(dialog).getByRole('combobox', { name: 'Bank' })).toBeDisabled();
    expect(within(dialog).getByRole('combobox', { name: 'Bank' })).toHaveTextContent('Techcombank');
    const number = within(dialog).getByLabelText('Account number');
    expect(number).toBeDisabled();
    expect(number).toHaveValue('19034567890123');
    // An account saved without a holder gets one before it can be saved again (C7).
    await save(dialog);
    expect(await within(dialog).findByText('This field is required')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Account holder'), '  Ky Thuat Co  ');
    await save(dialog);

    await waitForDialogToClose();
    expect(writes).toEqual([
      {
        method: 'PATCH',
        accountId: 'pba-2',
        body: { accountHolder: 'Ky Thuat Co', branch: 'Hoan Kiem' },
      },
    ]);
  });

  it('locks "Default" for an inactive account and says why', async () => {
    serveAccounts([{ ...secondAccount, isActive: false }]);
    stubViewportWidth(1440);
    renderCard();

    await chooseFromMenu(`Edit ${TCB}`, 'Edit');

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

    await chooseFromMenu(`Edit ${TCB}`, 'Delete');
    let dialog = await screen.findByRole('dialog', { name: `Delete account ${TCB}?` });
    expect(dialog).toHaveAccessibleDescription('It cannot be brought back.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitForDialogToClose();
    expect(writes).toEqual([]);

    // The default goes with its account, and the question says so.
    await chooseFromMenu(`Edit ${VCB}`, 'Delete');
    dialog = await screen.findByRole('dialog', { name: `Delete account ${VCB}?` });
    expect(dialog).toHaveAccessibleDescription(
      'It cannot be brought back. This is the default account: once it is deleted, the partner has no default account until another one is made the default.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitForDialogToClose();
    await waitFor(() =>
      expect(screen.queryByRole('row', { name: /Vietcombank/ })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('row', { name: /Techcombank/ })).toBeInTheDocument();
    expect(writes).toEqual([{ method: 'DELETE', accountId: 'pba-1' }]);
    // The row took its button with it: the focus goes to "Add account", not to the page.
    expect(screen.getByRole('button', { name: 'Add account' })).toHaveFocus();
  });

  it('takes an account deleted elsewhere as deleted', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    server.use(http.delete('*/partners/:id/bank-accounts/:accountId', notFound));
    stubViewportWidth(1440);
    renderCard();

    await chooseFromMenu(`Edit ${TCB}`, 'Delete');
    const dialog = await screen.findByRole('dialog', { name: `Delete account ${TCB}?` });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitForDialogToClose();
    expect(screen.getByRole('button', { name: 'Add account' })).toHaveFocus();
  });

  it.each([
    [
      EApiErrorCode.PartnerMerged,
      409,
      'This partner was merged into another one, so its accounts cannot change',
    ],
    [EApiErrorCode.PartnerBankAccountInactive, 409, 'An inactive account cannot be the default'],
    [EApiErrorCode.NotFound, 404, "This account is no longer on the partner's list"],
  ])('says why a change from the menu failed: %s', async (code, status, reason) => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    server.use(
      http.patch('*/partners/:id/bank-accounts/:accountId', () =>
        HttpResponse.json({ code }, { status }),
      ),
    );
    stubViewportWidth(1440);
    renderCard();

    await chooseFromMenu(`Edit ${TCB}`, 'Make default');

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('The account was not updated');
    expect(callout).toHaveTextContent(reason);
  });

  it('clears a failed menu choice once a dialog opens', async () => {
    serveAccounts([partnerBankAccountFixture, secondAccount]);
    server.use(
      http.patch('*/partners/:id/bank-accounts/:accountId', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
      ),
    );
    stubViewportWidth(1440);
    renderCard();

    await chooseFromMenu(`Edit ${TCB}`, 'Make default');
    expect(await screen.findByText('The account was not updated')).toBeInTheDocument();
    await openAddDialog();

    expect(screen.queryByText('The account was not updated')).not.toBeInTheDocument();
  });
});
