import {
  EApiErrorCode,
  EAuditObjectType,
  ECompanyRole,
  EPartnerRole,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  fin03Cells,
  hoanLongFixture,
  partnerCompanySettingFixture,
  partnerFixture,
  refuseLate,
  renderWithProviders,
  savedCompanySettingFixture,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { partnerKeys } from '../queries';
import { PartnerCompanySettingCard } from './partner-company-setting-card';

import type {
  IPartner,
  IPartnerCompanySetting,
  IPartnerCompanySettingValues,
  IPartnerOldBalance,
  TUpdatePartnerCompanySettingInput,
} from '@finny/shared';

import type { TLocale } from '@/i18n';

/** The supplier of design 4.7: no receivable term of its own, 30 days to pay it. */
const supplier: IPartner = { ...partnerFixture, payableCreditDays: 30 };

/** Hoàn Long saved nothing: 131, 331 and the supplier's own terms apply ("mặc định"). */
const hoanLongRow: IPartnerCompanySetting = {
  ...partnerCompanySettingFixture,
  applied: { ...partnerCompanySettingFixture.applied, payableCreditDays: 30 },
};

/** Mindra saved its own accounts, a limit and a receivable term; the payable term is the supplier's. */
const mindraRow: IPartnerCompanySetting = {
  ...savedCompanySettingFixture,
  applied: { ...savedCompanySettingFixture.applied, payableCreditDays: 30 },
};

const EMPTY_VALUES: IPartnerCompanySettingValues = {
  receivableAccountCode: null,
  payableAccountCode: null,
  creditLimit: null,
  receivableCreditDays: null,
  payableCreditDays: null,
};

interface IPut {
  companyId: string;
  body: TUpdatePartnerCompanySettingInput;
}

/**
 * What applies at a company once it saved `values` at `updatedAt`, as the backend works it out
 * (QT-09, QT-10). Every value empty deletes the row: the company is back to the defaults, and
 * nothing is left to carry a version.
 */
const toSavedRow = (
  row: IPartnerCompanySetting,
  values: IPartnerCompanySettingValues,
  updatedAt: string,
): IPartnerCompanySetting => {
  const saved = Object.values(values).every((value) => value === null) ? null : values;
  return {
    ...row,
    saved,
    updatedAt: saved ? updatedAt : null,
    applied: {
      receivableAccountCode: values.receivableAccountCode ?? '131',
      payableAccountCode: values.payableAccountCode ?? '331',
      creditLimit: values.creditLimit,
      receivableCreditDays: values.receivableCreditDays ?? supplier.receivableCreditDays,
      payableCreditDays: values.payableCreditDays ?? supplier.payableCreditDays,
    },
  };
};

/**
 * Serves the rows as the backend keeps them, and keeps every PUT with its body. As the backend, it
 * refuses a PUT that names another version than the row's (409 RECORD_CHANGED, with who saved it
 * and when), and saves nothing then; a PUT that names none is not checked. Each save gives the
 * row a new version.
 */
const serveSettings = (initial: IPartnerCompanySetting[]): IPut[] => {
  let rows = initial;
  let saves = 0;
  const puts: IPut[] = [];
  server.use(
    http.get('*/partners/:id/company-settings', () => HttpResponse.json(rows)),
    http.put('*/partners/:id/company-settings/:companyId', async ({ request, params }) => {
      const companyId = String(params.companyId);
      const body = (await request.json()) as TUpdatePartnerCompanySettingInput;
      puts.push({ companyId, body });
      const { expectedUpdatedAt, ...values } = body;
      const current = rows.find((row) => row.company.id === companyId);
      if (expectedUpdatedAt !== undefined && expectedUpdatedAt !== current?.updatedAt) {
        const named = [
          EAuditObjectType.PartnerCompanySetting,
          supplier.code,
          current?.company.name,
        ];
        const who = ['Trần Thị Bình', ECompanyRole.Accountant, current?.updatedAt];
        const mentions = [...named, ...who];
        return HttpResponse.json({ code: EApiErrorCode.RecordChanged, mentions }, { status: 409 });
      }
      saves += 1;
      const updatedAt = new Date(Date.UTC(2027, 1, 1, 0, 0, saves)).toISOString();
      rows = rows.map((row) =>
        row.company.id === companyId
          ? toSavedRow(row, { ...EMPTY_VALUES, ...values }, updatedAt)
          : row,
      );
      return HttpResponse.json(rows.find((row) => row.company.id === companyId));
    }),
  );
  return puts;
};

/** Every PUT is refused with `code`. */
const refuseSaves = (status: number, code: EApiErrorCode, mentions: string[] = []) => {
  server.use(
    http.put('*/partners/:id/company-settings/:companyId', () =>
      HttpResponse.json({ code, mentions }, { status }),
    ),
  );
};

const renderCard = (partner: IPartner = supplier, locale: TLocale = 'en') =>
  renderWithProviders(<PartnerCompanySettingCard partner={partner} />, { locale });

const findRow = async (company: string) =>
  screen.findByRole('row', { name: new RegExp(`^${company}`) });

const cellTexts = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

const openDialog = async (company: string) => {
  await userEvent.click(
    await screen.findByRole('button', { name: `Edit the settings at ${company}` }),
  );
  return screen.findByRole('dialog', { name: 'Edit the settings per company' });
};

/** Picks an account out of the list of a box. */
const choose = async (box: HTMLElement, code: string): Promise<void> => {
  await userEvent.clear(box);
  await userEvent.type(box, code);
  const list = await screen.findByRole('listbox');
  await userEvent.click(within(list).getByRole('option', { name: new RegExp(`^${code}(?!\\d)`) }));
};

const save = async (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

const waitForDialogToClose = async () =>
  waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

beforeAll(() => {
  stubModalDialogs();
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PartnerCompanySettingCard', () => {
  it('lists a row per company with what applies there, "default" where nothing is saved', async () => {
    serveSettings([hoanLongRow, mindraRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const card = screen.getByRole('region', { name: 'Settings per company' });
    expect(within(card).getByText('Only the companies you can view')).toBeInTheDocument();
    await screen.findByRole('button', { name: 'Edit the settings at Hoàn Long' });
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Company',
      'Receivable account',
      'Payable account',
      'Credit limit',
      'Receivable credit days',
      'Payable credit days',
      '',
    ]);
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    expect(cellTexts(await findRow('Hoàn Long'))).toEqual([
      'Hoàn Long · default',
      '131',
      '331',
      '—',
      '—',
      '30',
      'Edit',
    ]);
    expect(cellTexts(await findRow('Mindra'))).toEqual([
      'Mindra',
      '1311',
      '3311',
      '500.000.000',
      '45',
      '30',
      'Edit',
    ]);
  });

  it('shows the words of UC 4.7 and design 4.7 in Vietnamese, 3a to 3c included', async () => {
    const puts = serveSettings([hoanLongRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard(supplier, 'vi');

    const card = screen.getByRole('region', { name: 'Thiết lập theo pháp nhân' });
    expect(within(card).getByText('Chỉ hiện pháp nhân bạn có quyền Xem')).toBeInTheDocument();
    const edit = await screen.findByRole('button', { name: 'Sửa thiết lập tại Hoàn Long' });
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Pháp nhân',
      'Tài khoản phải thu',
      'Tài khoản phải trả',
      'Hạn mức công nợ',
      'Số ngày được nợ phải thu',
      'Số ngày được nợ phải trả',
      '',
    ]);
    expect(cellTexts(await findRow('Hoàn Long'))).toEqual([
      'Hoàn Long · mặc định',
      '131',
      '331',
      '—',
      '—',
      '30',
      'Sửa',
    ]);
    await userEvent.click(edit);
    const dialog = await screen.findByRole('dialog', { name: 'Sửa thiết lập theo pháp nhân' });
    expect(dialog).toHaveAccessibleDescription(
      'Tài khoản công nợ mới chỉ áp dụng cho chứng từ ghi sổ sau lúc lưu; bút toán đã ghi sổ không đổi.',
    );
    const company = within(dialog).getByLabelText('Pháp nhân');
    expect(company).toHaveValue('Hoàn Long');
    expect(company).toBeDisabled();
    const receivable = within(dialog).getByLabelText('Tài khoản phải thu');
    const payable = within(dialog).getByLabelText('Tài khoản phải trả');
    const limit = within(dialog).getByLabelText('Hạn mức công nợ');
    const receivableDays = within(dialog).getByLabelText('Số ngày được nợ phải thu');
    const payableDays = within(dialog).getByLabelText('Số ngày được nợ phải trả');
    expect(receivable).toHaveAttribute('placeholder', 'Để trống thì dùng 131');
    expect(payable).toHaveAttribute('placeholder', 'Để trống thì dùng 331');
    [limit, receivableDays, payableDays].forEach((box) => {
      expect(box).toHaveAttribute('placeholder', 'Trống');
    });
    expect(payableDays).toHaveAccessibleDescription('Ghi đè 30 ngày mặc định của đối tác');
    expect(receivableDays).not.toHaveAccessibleDescription();

    await choose(receivable, '1121');
    await choose(payable, '1311');
    await userEvent.type(limit, '-5');
    await userEvent.type(receivableDays, '-1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findAllByRole('alert')).toHaveLength(4);
    expect(
      within(dialog)
        .getAllByRole('alert')
        .map((alert) => alert.textContent),
    ).toEqual([
      'Tài khoản phải thu không phải 131 hoặc tài khoản chi tiết của 131. Hãy chọn lại',
      'Tài khoản phải trả không phải 331 hoặc tài khoản chi tiết của 331. Hãy chọn lại',
      'Hạn mức công nợ không được âm. Hãy nhập số từ 0 trở lên',
      'Số ngày được nợ Phải thu không được âm. Hãy nhập số từ 0 trở lên',
    ]);
    expect(puts).toEqual([]);
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeEnabled();
  });

  it('offers "Edit" only on a row whose company lets the user edit it (QT-19 b)', async () => {
    serveSettings([hoanLongRow, { ...mindraRow, canUpdate: false }]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    await screen.findByRole('button', { name: 'Edit the settings at Hoàn Long' });
    expect(
      screen.queryByRole('button', { name: 'Edit the settings at Mindra' }),
    ).not.toBeInTheDocument();
    expect(cellTexts(await findRow('Mindra')).at(-1)).toBe('');
  });

  it.each([
    [
      'while the working company is inactive',
      () =>
        signInWith(fin03Cells(EPermissionAction.Update), { ...hoanLongFixture, isActive: false }),
      supplier,
    ],
    ['without the View cell', () => signInWith([]), supplier],
    [
      'on a merged partner',
      () => signInWith(fin03Cells(EPermissionAction.Update)),
      { ...supplier, status: EPartnerStatus.Merged },
    ],
  ])('offers no "Edit" %s', async (_case, signIn, partner) => {
    serveSettings([hoanLongRow, mindraRow]);
    signIn();
    stubViewportWidth(1440);
    const { queryClient } = renderCard(partner);

    await findRow('Mindra');
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getAllByRole('columnheader')).toHaveLength(6);
  });

  it('saves the five values of the row: the limit as text, the terms as numbers', async () => {
    const puts = serveSettings([hoanLongRow, mindraRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Mindra');
    expect(within(dialog).getByLabelText('Company')).toHaveValue('Mindra');
    expect(within(dialog).getByLabelText('Receivable account')).toHaveValue('1311');
    expect(within(dialog).getByLabelText('Payable account')).toHaveValue('3311');
    expect(within(dialog).getByLabelText('Credit limit')).toHaveValue('500.000.000');
    expect(within(dialog).getByLabelText('Receivable credit days')).toHaveValue('45');
    const payableDays = within(dialog).getByLabelText('Payable credit days');
    expect(payableDays).toHaveValue('');
    await userEvent.type(payableDays, '60');
    await save(dialog);

    await waitForDialogToClose();
    expect(puts).toEqual([
      {
        companyId: savedCompanySettingFixture.company.id,
        body: {
          receivableAccountCode: '1311',
          payableAccountCode: '3311',
          creditLimit: '500000000',
          receivableCreditDays: 45,
          payableCreditDays: 60,
          expectedUpdatedAt: savedCompanySettingFixture.updatedAt,
        },
      },
    ]);
    // The dialog waits for the rows to be read again before it closes.
    expect(cellTexts(await findRow('Mindra')).at(5)).toBe('60');
    expect(screen.getByText('The settings of NCC0001 at Mindra were saved')).toBeVisible();
  });

  it('offers every account of the company, those the box takes first (UC 4.7 bước 2)', async () => {
    const puts = serveSettings([mindraRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard(supplier, 'vi');
    await userEvent.click(await screen.findByRole('button', { name: 'Sửa thiết lập tại Mindra' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa thiết lập theo pháp nhân' });

    await userEvent.click(within(dialog).getByLabelText('Tài khoản phải trả'));

    const list = await screen.findByRole('listbox');
    await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(5));
    expect(list).toHaveTextContent(
      'Gợi ý331Phải trả cho người bán3311Phải trả người bán dự án1121Tiền gửi ngân hàng VND',
    );
    await userEvent.click(within(list).getByRole('option', { name: /^331(?!\d)/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    await waitForDialogToClose();
    expect(puts.map(({ body }) => body.payableAccountCode)).toEqual(['331']);
  });

  describe('leaving an account the partner has a balance on (UC 4.7 3d)', () => {
    const LEFT_131 =
      'Đối tác còn số dư ở tài khoản 131. Chứng từ thu, trả cho khoản cũ cần chọn lại 131, hoặc lập bút toán chuyển số dư sang 1311';
    const LEFT_331 =
      'Đối tác còn số dư ở tài khoản 331. Chứng từ thu, trả cho khoản cũ cần chọn lại 331, hoặc lập bút toán chuyển số dư sang 3311';

    /** Asks about `details` until it is told to save anyway, and keeps what it was sent. */
    const askAbout = (details: IPartnerOldBalance[]) => {
      const sent: TUpdatePartnerCompanySettingInput[] = [];
      server.use(
        http.get('*/partners/:id/company-settings', () => HttpResponse.json([hoanLongRow])),
        http.put('*/partners/:id/company-settings/:companyId', async ({ request }) => {
          const body = (await request.json()) as TUpdatePartnerCompanySettingInput;
          sent.push(body);
          return body.acknowledgeOldBalances
            ? HttpResponse.json(hoanLongRow)
            : HttpResponse.json(
                { code: EApiErrorCode.PartnerOldBalanceLeft, details },
                { status: 409 },
              );
        }),
      );
      return sent;
    };

    const openInVietnamese = async (): Promise<HTMLElement> => {
      signInWith(fin03Cells(EPermissionAction.Update));
      stubViewportWidth(1440);
      renderCard(supplier, 'vi');
      await userEvent.click(
        await screen.findByRole('button', { name: 'Sửa thiết lập tại Hoàn Long' }),
      );
      return screen.findByRole('dialog', { name: 'Sửa thiết lập theo pháp nhân' });
    };

    it('asks first: "Không" goes back to what was chosen, "Vẫn lưu" saves it', async () => {
      const sent = askAbout([{ code: EPartnerRole.Customer, from: '131', to: '1311' }]);
      const dialog = await openInVietnamese();
      const receivable = within(dialog).getByLabelText('Tài khoản phải thu');
      await choose(receivable, '1311');

      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
      const question = await screen.findByRole('dialog', { name: LEFT_131 });
      await userEvent.click(within(question).getByRole('button', { name: 'Không' }));

      expect(screen.queryByRole('dialog', { name: LEFT_131 })).not.toBeInTheDocument();
      expect(receivable).toHaveValue('1311');
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
      const again = await screen.findByRole('dialog', { name: LEFT_131 });
      await userEvent.click(within(again).getByRole('button', { name: 'Vẫn lưu' }));

      await waitForDialogToClose();
      expect(sent.map((body) => body.acknowledgeOldBalances)).toEqual([undefined, undefined, true]);
      expect(sent[2]).toMatchObject({ receivableAccountCode: '1311', expectedUpdatedAt: null });
    });

    it('names both accounts when both are left', async () => {
      askAbout([
        { code: EPartnerRole.Customer, from: '131', to: '1311' },
        { code: EPartnerRole.Supplier, from: '331', to: '3311' },
      ]);
      const dialog = await openInVietnamese();
      await choose(within(dialog).getByLabelText('Tài khoản phải thu'), '1311');
      await choose(within(dialog).getByLabelText('Tài khoản phải trả'), '3311');

      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(await screen.findByRole('dialog', { name: LEFT_131 })).toHaveAccessibleDescription(
        LEFT_331,
      );
    });
  });

  it('reads "500.000.000" typed in the limit as 500000000', async () => {
    const puts = serveSettings([hoanLongRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Hoàn Long');
    await userEvent.type(within(dialog).getByLabelText('Credit limit'), '500.000.000');
    await save(dialog);

    await waitForDialogToClose();
    // Hoàn Long had saved nothing: `null` asks the server to check that it still has not.
    expect(puts).toEqual([
      {
        companyId: hoanLongFixture.id,
        body: { ...EMPTY_VALUES, creditLimit: '500000000', expectedUpdatedAt: null },
      },
    ]);
    expect(cellTexts(await findRow('Hoàn Long'))).toEqual([
      'Hoàn Long',
      '131',
      '331',
      '500.000.000',
      '—',
      '30',
      'Edit',
    ]);
  });

  it.each([
    ['decimals', '1000,5', '1.000,5'],
    ['16 digits', '1000000000000000', '1.000.000.000.000.000'],
  ])('refuses a limit with %s, which stays as typed (UC 4.7 3e)', async (_case, typed, shown) => {
    const puts = serveSettings([hoanLongRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Hoàn Long');
    const limit = within(dialog).getByLabelText('Credit limit');
    await userEvent.type(limit, typed);
    await save(dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The credit limit is a whole amount in dong, at most 15 digits. Enter it again',
    );
    expect(limit).toBeInvalid();
    expect(limit).toHaveValue(shown);
    expect(puts).toEqual([]);
  });

  it('refuses a negative limit or term with the words of UC 4.7 3c, and sends nothing', async () => {
    const puts = serveSettings([hoanLongRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Hoàn Long');
    const limit = within(dialog).getByLabelText('Credit limit');
    await userEvent.type(limit, '-5');
    await save(dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'The credit limit cannot be negative. Enter 0 or more',
    );
    expect(limit).toBeInvalid();
    expect(puts).toEqual([]);
  });

  it('brings the company back to the defaults when every box is emptied', async () => {
    const puts = serveSettings([hoanLongRow, mindraRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Mindra');
    await userEvent.clear(within(dialog).getByLabelText('Receivable account'));
    await userEvent.clear(within(dialog).getByLabelText('Payable account'));
    await userEvent.clear(within(dialog).getByLabelText('Credit limit'));
    await userEvent.clear(within(dialog).getByLabelText('Receivable credit days'));
    await save(dialog);

    await waitForDialogToClose();
    expect(puts).toEqual([
      {
        companyId: savedCompanySettingFixture.company.id,
        body: { ...EMPTY_VALUES, expectedUpdatedAt: savedCompanySettingFixture.updatedAt },
      },
    ]);
    expect(cellTexts(await findRow('Mindra'))).toEqual([
      'Mindra · default',
      '131',
      '331',
      '—',
      '—',
      '30',
      'Edit',
    ]);
  });

  it('notes the term of the partner under the box of days that overrides it', async () => {
    serveSettings([mindraRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard({ ...supplier, receivableCreditDays: 15 });

    const dialog = await openDialog('Mindra');

    expect(within(dialog).getByLabelText('Receivable credit days')).toHaveAccessibleDescription(
      "Overrides the partner's default of 15 days",
    );
    expect(within(dialog).getByLabelText('Payable credit days')).toHaveAccessibleDescription(
      "Overrides the partner's default of 30 days",
    );
  });

  it('keeps the dialog and what was typed when the company has stopped (409)', async () => {
    serveSettings([hoanLongRow, mindraRow]);
    refuseSaves(409, EApiErrorCode.CompanyInactive);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Mindra');
    const payableDays = within(dialog).getByLabelText('Payable credit days');
    await userEvent.type(payableDays, '60');
    await save(dialog);

    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('The settings were not saved');
    expect(callout).toHaveTextContent(
      'Mindra is inactive, so it can only be viewed. Wait until the company is active again',
    );
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(payableDays).toHaveValue('60');
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('takes back why the settings were not saved once the form itself is at fault', async () => {
    serveSettings([hoanLongRow]);
    refuseSaves(409, EApiErrorCode.CompanyInactive);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openDialog('Hoàn Long');
    await save(dialog);
    expect(await within(dialog).findByText('The settings were not saved')).toBeInTheDocument();

    await userEvent.type(within(dialog).getByLabelText('Credit limit'), '-5');
    await save(dialog);

    expect(
      await within(dialog).findByText('The credit limit cannot be negative. Enter 0 or more'),
    ).toBeInTheDocument();
    expect(within(dialog).queryByText('The settings were not saved')).not.toBeInTheDocument();
  });

  it('gives the focus back to "Save" once refused', async () => {
    serveSettings([hoanLongRow]);
    server.use(http.put('*/partners/:id/company-settings/:companyId', refuseLate));
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();
    const dialog = await openDialog('Hoàn Long');

    await save(dialog);

    expect(await within(dialog).findByText('The settings were not saved')).toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Save' })).toHaveFocus());
  });

  it('says someone else changed the settings (409 RECORD_CHANGED), keeps the dialog and what was typed, and reads the rows again', async () => {
    serveSettings([hoanLongRow, mindraRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Mindra');
    const payableDays = within(dialog).getByLabelText('Payable credit days');
    await userEvent.type(payableDays, '60');
    // Someone else saves the row of Mindra while the dialog is open: 90 days to pay.
    const savedElsewhere = toSavedRow(
      mindraRow,
      {
        receivableAccountCode: '1311',
        payableAccountCode: '3311',
        creditLimit: '500000000',
        receivableCreditDays: 45,
        payableCreditDays: 90,
      },
      '2027-01-16T03:00:00.000Z',
    );
    const puts = serveSettings([hoanLongRow, savedElsewhere]);
    await save(dialog);

    const callout = await within(dialog).findByRole('alert');
    expect(callout).toHaveTextContent('The settings were not saved');
    expect(callout).toHaveTextContent(
      'The settings row of NCC0001 at Mindra was changed by Trần Thị Bình, Accountant, at ' +
        '10:00 16/01/2027. Reload the page to see the latest version',
    );
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(payableDays).toHaveValue('60');
    expect(within(dialog).getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(puts).toEqual([
      {
        companyId: savedCompanySettingFixture.company.id,
        body: {
          receivableAccountCode: '1311',
          payableAccountCode: '3311',
          creditLimit: '500000000',
          receivableCreditDays: 45,
          payableCreditDays: 60,
          expectedUpdatedAt: savedCompanySettingFixture.updatedAt,
        },
      },
    ]);
    // Nothing was saved, and the rows behind the dialog are read again: they show the other save.
    await waitFor(() => {
      expect(cellTexts(screen.getByRole('row', { name: /^Mindra/ })).at(5)).toBe('90');
    });
  });

  it('says the partner was merged (409) and reads the partner again', async () => {
    serveSettings([hoanLongRow]);
    refuseSaves(409, EApiErrorCode.PartnerMerged, ['NCC0001', 'DT00125']);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    const { queryClient } = renderCard();
    queryClient.setQueryData(partnerKeys.detail(supplier.id), supplier);

    const dialog = await openDialog('Hoàn Long');
    await save(dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Partner NCC0001 is Merged, so it cannot be edited. Do this on the partner kept, DT00125',
    );
    expect(queryClient.getQueryState(partnerKeys.detail(supplier.id))?.isInvalidated).toBe(true);
  });

  it.each([
    [
      'the cell is missing, or the user is an administrator',
      EApiErrorCode.PermissionDenied,
      'You do not have permission to do this. Contact your administrator',
    ],
    [
      'the working company has stopped',
      EApiErrorCode.CompanyInactive,
      'The company you work in is inactive. You can view, but not change anything.',
    ],
  ])('shows the common words when the server refuses (403): %s', async (_case, code, text) => {
    serveSettings([hoanLongRow]);
    refuseSaves(403, code);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Hoàn Long');
    await save(dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(text);
  });

  it('waits for the save it sent: neither "Cancel" nor Escape closes the dialog', async () => {
    serveSettings([hoanLongRow]);
    let release: () => void = () => {};
    const answered = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.put('*/partners/:id/company-settings/:companyId', async () => {
        await answered;
        return HttpResponse.json(hoanLongRow);
      }),
    );
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    const dialog = await openDialog('Hoàn Long');
    await save(dialog);

    expect(await within(dialog).findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.getByRole('dialog')).toBe(dialog);

    release();
    await waitForDialogToClose();
  });

  it('closes on "Cancel" or Escape and sends nothing, once the user agrees to lose what was typed', async () => {
    const puts = serveSettings([mindraRow]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(1440);
    renderCard();

    let dialog = await openDialog('Mindra');
    await userEvent.type(within(dialog).getByLabelText('Payable credit days'), '60');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    const question = await screen.findByRole('dialog', {
      name: 'Unsaved data will be lost. Leave anyway?',
    });
    await userEvent.click(within(question).getByRole('button', { name: 'Stay' }));
    expect(within(dialog).getByLabelText('Payable credit days')).toHaveValue('60');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Leave anyway' }));
    await waitForDialogToClose();

    // Opened again with what is saved; nothing typed, so nothing is asked.
    dialog = await openDialog('Mindra');
    expect(within(dialog).getByLabelText('Payable credit days')).toHaveValue('');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitForDialogToClose();
    expect(puts).toEqual([]);
  });

  it('offers to read the rows again when they cannot be read', async () => {
    let isDown = true;
    server.use(
      http.get('*/partners/:id/company-settings', () =>
        isDown ? HttpResponse.error() : HttpResponse.json([hoanLongRow]),
      ),
    );
    stubViewportWidth(1440);
    renderCard();

    const retry = await screen.findByRole('button', { name: 'Reload' });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not connect to Finny. Check the network, then press Reload',
    );
    isDown = false;
    await userEvent.click(retry);

    expect(await findRow('Hoàn Long')).toBeInTheDocument();
  });

  it('says when there is no company the user may view', async () => {
    serveSettings([]);
    renderCard();

    expect(await screen.findByText('There is no company you can view')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows an item per company on a phone, each value under its title', async () => {
    serveSettings([hoanLongRow, { ...mindraRow, canUpdate: false }]);
    signInWith(fin03Cells(EPermissionAction.Update));
    stubViewportWidth(375);
    renderCard();

    await screen.findByRole('button', { name: 'Edit the settings at Hoàn Long' });
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Hoàn Long · defaultEdit' +
        'Receivable account131Payable account331Credit limit—' +
        'Receivable credit days—Payable credit days30',
      'Mindra' +
        'Receivable account1311Payable account3311Credit limit500.000.000' +
        'Receivable credit days45Payable credit days30',
    ]);
    expect(
      screen.queryByRole('button', { name: 'Edit the settings at Mindra' }),
    ).not.toBeInTheDocument();
  });
});
