import { isValidElement } from 'react';

import { EApiErrorCode, ECatalogStatus, ELockStatus, EPermissionAction } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { LOGIN_PATH } from '@/features/auth';
import {
  ACCOUNTING_PATH,
  CASH_FLOW_PATH,
  GENERAL_LEDGER_PATH,
  JOURNAL_DRAFTS_PATH,
  JOURNAL_ENTRY_AMEND_ROUTE,
  JOURNAL_ENTRY_EDIT_ROUTE,
  JOURNAL_ENTRY_REVERSE_ROUTE,
  JOURNAL_ENTRY_ROUTE,
  JOURNAL_PATH,
  NEW_JOURNAL_ENTRY_PATH,
  PARTY_BALANCES_PATH,
  PAYROLL_IMPORT_ROUTE,
  PAYROLL_IMPORTS_PATH,
  RECONCILIATION_PATH,
  SUB_LEDGER_PATH,
  TRIAL_BALANCE_PATH,
} from '@/features/journal';
import { PARTNERS_PATH } from '@/features/partner';
import {
  FIN01_LEADS_AWAY,
  FIN02_FORMS,
  FIN02_UNAPPLIED_YEAR,
  FIN02_VOUCHER_TYPE,
  makeAccount,
  makeFiscalYear,
  makeMonthlyPeriods,
  NO_PERIOD_RIGHTS,
  refuseConsoleErrors,
  renderFin02App,
  serveFin02,
  server,
  settleHistory,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { LeaveGuard } from './pages';
import { routes } from './router';

import type { RouteObject } from 'react-router';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const CATALOGS = '/catalogs';
const MISSING_FS_FILE = 'Chưa gắn tệp báo cáo tài chính đã nộp. Nên gắn tệp';

const openPage = (route: string, prepare = (): void => undefined) => {
  serveFin02();
  prepare();
  return renderFin02App({
    routes,
    route,
    history: [CATALOGS],
    actions: [View, Create, Update, Delete, ChangePolicy],
  });
};

const openForm = async (name: string, prepare = (): void => undefined) => {
  const row = FIN02_FORMS.find((form) => form.name === name);
  if (!row) throw new Error(`No form ${name}`);
  const app = openPage(row.route, prepare);
  await row.open();
  return { ...app, form: await screen.findByRole('dialog') };
};

const press = async (name: string, inside: HTMLElement = document.body): Promise<void> =>
  userEvent.click(within(inside).getByRole('button', { name }));

const pressEscape = async (): Promise<void> => {
  await userEvent.keyboard('{Escape}');
};

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

const askedToLeave = async (): Promise<HTMLElement> => screen.findByRole('dialog', { name: LEAVE });

/** "Thêm loại tiền" filled in and "Lưu" pressed; `answer` lets the server save it. */
const saveCurrencySlowly = async () => {
  let answer = (): void => undefined;
  const answered = new Promise<void>((resolve) => {
    answer = resolve;
  });
  const app = await openForm('Thêm loại tiền');
  const saved = {
    code: 'EUR',
    name: 'Euro',
    decimals: 2,
    isBase: false,
    isUsed: false,
    updatedAt: '2027-01-12T03:05:00.000Z',
    status: ECatalogStatus.Active,
  };
  server.use(
    http.post('*/api/backend/currencies', async () => {
      await answered;
      return HttpResponse.json(saved, { status: 201 });
    }),
  );
  await userEvent.type(within(app.form).getByLabelText('Mã loại tiền'), 'EUR');
  await userEvent.type(within(app.form).getByLabelText('Tên loại tiền'), 'Euro');
  await press('Lưu', app.form);
  await waitFor(() => expect(within(app.form).getByRole('button', { name: 'Lưu' })).toBeDisabled());
  return { ...app, answer };
};

refuseConsoleErrors();

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('a form of FIN-02 while it is left (mục 2.3 dòng 8; FIN-01 mục 6 dòng 19 f, 19 g)', () => {
  it('US-01 E34 typed and taken back is nothing typed', async () => {
    const { form } = await openForm('Sửa tài khoản');
    const name = within(form).getByLabelText('Tên tài khoản');
    await userEvent.type(name, 'x');
    await userEvent.type(name, '{Backspace}');

    await press('Hủy', form);

    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-03 E113 "Hủy" while it is saving asks as ever; the save ends the question and the form', async () => {
    const { form, answer } = await saveCurrencySlowly();

    await press('Hủy', form);
    expect(await askedToLeave()).toBeInTheDocument();
    answer();

    expect(await screen.findByText('Đã thêm loại tiền EUR')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-08 E58 Back while it is saving asks; once saved the user goes back', async () => {
    const { router, answer } = await saveCurrencySlowly();

    await act(async () => router.navigate(-1));
    expect(await askedToLeave()).toBeInTheDocument();
    answer();

    await waitFor(() => expect(router.state.location.pathname).toBe(CATALOGS));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-01 E37 five Escapes in a row never close it', async () => {
    const { form } = await openForm('Sửa tài khoản');
    const name = within(form).getByLabelText('Tên tài khoản');
    await userEvent.type(name, ' mới');

    await pressEscape();
    expect(await askedToLeave()).toBeInTheDocument();
    await pressEscape();
    await pressEscape();
    await pressEscape();
    await pressEscape();
    expect(await askedToLeave()).toBeInTheDocument();
    await pressEscape();

    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
    expect(form).toBeInTheDocument();
    expect(name).toHaveValue('Chi phí bán hàng mới');
  });

  it.each([
    ['Lưu bị từ chối', () => refuse(EApiErrorCode.CurrencyCodeTaken, ['EUR'])],
    ['US-03 R121 mất kết nối', () => HttpResponse.error()],
  ])('%s: the form keeps what was typed, and Esc asks', async (_why, answer) => {
    const { form } = await openForm('Thêm loại tiền');
    server.use(http.post('*/api/backend/currencies', answer));
    await userEvent.type(within(form).getByLabelText('Mã loại tiền'), 'EUR');
    await userEvent.type(within(form).getByLabelText('Tên loại tiền'), 'Euro');
    await press('Lưu', form);
    await waitFor(() => expect(form).toHaveTextContent(/EUR đã có|Không kết nối được/));

    expect(within(form).getByLabelText('Mã loại tiền')).toHaveValue('EUR');
    await pressEscape();
    expect(await askedToLeave()).toBeInTheDocument();
  });
});

describe('a dialog over a form (FIN-01 mục 6 dòng 19 f)', () => {
  const fillChild = async (form: HTMLElement): Promise<void> => {
    const code = within(form).getByLabelText('Số hiệu tài khoản');
    await userEvent.clear(code);
    await userEvent.type(code, '6418');
    await userEvent.type(within(form).getByLabelText('Tên tài khoản'), 'Chi phí khác');
  };

  it('US-01 E35 Esc closes the question of 4d only; the next Esc asks about the form', async () => {
    const { form } = await openForm('Thêm tài khoản con');
    server.use(
      http.post('*/api/backend/accounts', () =>
        refuse(EApiErrorCode.AccountParentHasEntries, ['641', '6418']),
      ),
    );
    await fillChild(form);
    await press('Lưu', form);
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2));

    await pressEscape();
    await waitFor(() => expect(screen.getAllByRole('dialog')).toEqual([form]));
    expect(within(form).getByLabelText('Số hiệu tài khoản')).toHaveValue('6418');

    await pressEscape();
    expect(await askedToLeave()).toBeInTheDocument();
  });

  it('US-01 E38 the choice about a missing regulation holds Esc', async () => {
    const { form } = await openForm('Thêm tài khoản con');
    server.use(
      http.post('*/api/backend/accounts', () => refuse(EApiErrorCode.AccountRegulationMissing)),
    );
    await fillChild(form);
    await press('Lưu', form);
    await waitFor(() => expect(screen.getAllByRole('dialog')).toHaveLength(2));

    await pressEscape();

    expect(screen.getAllByRole('dialog')).toHaveLength(2);
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
  });

  it('US-08 H51 "Khai báo quy chế" saves, then opens the regulations and asks nothing', async () => {
    const { form, router } = await openForm('Thêm tài khoản con');
    let isAsked = false;
    server.use(
      http.post('*/api/backend/accounts', () => {
        if (isAsked) return HttpResponse.json(makeAccount({ id: 'a-6418', code: '6418' }));
        isAsked = true;
        return refuse(EApiErrorCode.AccountRegulationMissing);
      }),
    );
    await fillChild(form);
    await press('Lưu', form);
    await userEvent.click(await screen.findByRole('button', { name: 'Khai báo quy chế' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/catalogs/accounting-policies'),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-04 E57 Esc closes the send dialog, reason typed or not; the parameter stays as typed', async () => {
    const { form } = await openForm('Sửa tham số');
    const value = within(form).getByLabelText('Giá trị mới');
    await userEvent.clear(value);
    await userEvent.type(value, '25');
    await press('Lưu', form);
    const sending = await screen.findByRole('dialog', { name: /Gửi Tổng giám đốc/ });
    await userEvent.type(within(sending).getByLabelText('Lý do'), 'Theo nghị quyết');

    await pressEscape();

    expect(await screen.findByLabelText('Giá trị mới')).toHaveValue('25');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await pressEscape();
    expect(await askedToLeave()).toBeInTheDocument();
  });
});

describe('a confirmation with a reason (mục 2.3 dòng 8)', () => {
  const openReopen = async (): Promise<HTMLElement> => {
    openPage('/catalogs/fiscal-years/fy-2027');
    server.use(
      http.get('*/api/backend/fiscal-years/:id/periods', () =>
        HttpResponse.json(
          makeMonthlyPeriods(2027).map((period, index) =>
            index === 0
              ? {
                  ...period,
                  status: ELockStatus.Locked,
                  rights: { ...NO_PERIOD_RIGHTS, canReopen: true },
                }
              : period,
          ),
        ),
      ),
    );
    const row = (await screen.findByText('01/01/2027')).closest('tr');
    await userEvent.click(within(row as HTMLElement).getByRole('button'));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Mở lại kỳ' }));
    const dialog = await screen.findByRole('dialog', { name: 'Mở lại kỳ' });
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Sửa bút toán');
    return dialog;
  };

  it('US-05 E54 Esc closes it at once, reason typed or not', async () => {
    const dialog = await openReopen();

    await pressEscape();

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('US-05 E54 so does "Không"', async () => {
    const dialog = await openReopen();

    await press('Không', dialog);

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('Sửa loại chứng từ, a form in the page (US-08 H52)', () => {
  it('Back asks and "Ở lại" keeps the form; "Hủy" then goes back to reading', async () => {
    const { router } = openPage(`${CATALOGS}/voucher-types/${FIN02_VOUCHER_TYPE.id}`);
    const [edit] = await screen.findAllByRole('button', { name: 'Sửa' });
    await userEvent.click(edit as HTMLElement);
    const name = screen.getByLabelText('Tên loại chứng từ');
    await userEvent.type(name, ' mới');

    await act(async () => router.navigate(-1));
    await press('Ở lại', await askedToLeave());
    expect(name).toHaveValue(`${FIN02_VOUCHER_TYPE.name} mới`);

    await press('Hủy');
    await press('Vẫn rời đi', await askedToLeave());
    expect(name).toHaveValue(FIN02_VOUCHER_TYPE.name);
    expect(screen.queryByRole('button', { name: 'Lưu' })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(
      `${CATALOGS}/voucher-types/${FIN02_VOUCHER_TYPE.id}`,
    );
  });
});

/** Holds the answers of a write until `answer` is called with one. */
const holdWrite = (method: 'post' | 'patch', path: string) => {
  let answer = (_response: Response): void => undefined;
  const answered = new Promise<Response>((resolve) => {
    answer = resolve;
  });
  let count = 0;
  let lastBody: unknown;
  server.use(
    http[method](`*/api/backend${path}`, async ({ request }) => {
      count += 1;
      lastBody = await request.json();
      return (await answered).clone();
    }),
  );
  return {
    answer: async (response: Response): Promise<void> => {
      answer(response);
      await settleHistory();
    },
    countSent: () => count,
    lastBody: () => lastBody,
  };
};

describe('left while it is saving: what the server answers then moves nobody', () => {
  const VOUCHER = `${CATALOGS}/voucher-types/${FIN02_VOUCHER_TYPE.id}`;
  const editAndLeave = async () => {
    const app = openPage(VOUCHER);
    const [edit] = await screen.findAllByRole('button', { name: 'Sửa' });
    await userEvent.click(edit as HTMLElement);
    const name = screen.getByLabelText('Tên loại chứng từ');
    await userEvent.type(name, ' mới');
    const write = holdWrite('patch', '/voucher-types/:id');
    await press('Lưu');
    await waitFor(() => expect(write.countSent()).toBe(1));
    await press('Hủy');
    await press('Vẫn rời đi', await askedToLeave());
    return { ...app, name, write };
  };

  it('US-08 E64 "Sửa loại chứng từ" refused for want of a regulation asks nothing more', async () => {
    const { write } = await editAndLeave();

    await write.answer(refuse(EApiErrorCode.VoucherTypeRegulationMissing));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(write.countSent()).toBe(1);
    const [edit] = screen.getAllByRole('button', { name: 'Sửa' });
    await userEvent.click(edit as HTMLElement);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('US-08 E64 saved after all, it is said, and another edit begun since stays', async () => {
    const { name, write } = await editAndLeave();
    const [edit] = screen.getAllByRole('button', { name: 'Sửa' });
    await userEvent.click(edit as HTMLElement);
    await userEvent.type(name, ' khác');

    await write.answer(
      HttpResponse.json({ ...FIN02_VOUCHER_TYPE, name: `${FIN02_VOUCHER_TYPE.name} mới` }),
    );

    expect(await screen.findByText('Đã lưu loại chứng từ PC')).toBeInTheDocument();
    expect(name).toHaveValue(`${FIN02_VOUCHER_TYPE.name} khác`);
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument();
  });

  it.each([
    ['refused', () => refuse(EApiErrorCode.VoucherTypeCodeTaken, ['PC'])],
    ['saved', () => HttpResponse.json({ ...FIN02_VOUCHER_TYPE, name: 'Lần hai' })],
  ])(
    'US-08 E67 the next save waits for the answer to the one of the edit left, then is %s',
    async (how, second) => {
      const { name, write } = await editAndLeave();
      const [edit] = screen.getAllByRole('button', { name: 'Sửa' });
      await userEvent.click(edit as HTMLElement);
      await userEvent.clear(name);
      await userEvent.type(name, 'Lần hai');
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
      await userEvent.type(name, '{Enter}');
      expect(write.countSent()).toBe(1);

      const savedAt = '2027-01-12T03:05:00.000Z';
      await write.answer(
        HttpResponse.json({
          ...FIN02_VOUCHER_TYPE,
          name: `${FIN02_VOUCHER_TYPE.name} mới`,
          updatedAt: savedAt,
        }),
      );
      expect(name).toHaveValue('Lần hai');
      const next = holdWrite('patch', '/voucher-types/:id');
      await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled());
      await press('Lưu');
      await waitFor(() => expect(next.countSent()).toBe(1));
      // Made on the save before it: the server has nothing newer to protect.
      expect(next.lastBody()).toMatchObject({ name: 'Lần hai', expectedUpdatedAt: savedAt });

      await next.answer(second());
      expect(name).toHaveValue('Lần hai');
      const isStillEditing = screen.queryByRole('button', { name: 'Lưu' }) !== null;
      expect(isStillEditing).toBe(how === 'refused');
    },
  );

  it('US-08 E67 the page opened again before the answer lets "Sửa" begin on what was saved', async () => {
    const { router, write } = await editAndLeave();
    const saved = {
      ...FIN02_VOUCHER_TYPE,
      name: `${FIN02_VOUCHER_TYPE.name} mới`,
      updatedAt: '2027-01-12T03:05:00.000Z',
    };
    await act(async () => router.navigate(`${CATALOGS}/voucher-types`));
    await act(async () => router.navigate(VOUCHER));
    const editButton = async () => {
      const [edit] = await screen.findAllByRole('button', { name: 'Sửa' });
      return edit as HTMLElement;
    };
    expect(await editButton()).toBeDisabled();

    server.use(http.get('*/api/backend/voucher-types/:id', () => HttpResponse.json(saved)));
    await write.answer(HttpResponse.json(saved));
    await waitFor(async () => expect(await editButton()).toBeEnabled());
    await userEvent.click(await editButton());
    const name = screen.getByLabelText('Tên loại chứng từ');
    expect(name).toHaveValue(saved.name);
    await userEvent.type(name, ' hơn');
    const next = holdWrite('patch', '/voucher-types/:id');
    await press('Lưu');
    await waitFor(() => expect(next.countSent()).toBe(1));
    expect(next.lastBody()).toMatchObject({ expectedUpdatedAt: saved.updatedAt });
  });

  it('US-08 E67 a year opened late leaves alone the form opened since', async () => {
    const { form } = await openForm('Mở năm tài chính');
    const label = 'Số văn bản thông báo cơ quan thuế';
    await userEvent.type(within(form).getByLabelText(label), '9');
    const write = holdWrite('post', '/fiscal-years');
    await press('Lưu', form);
    await waitFor(() => expect(write.countSent()).toBe(1));
    await press('Hủy', form);
    await press('Vẫn rời đi', await askedToLeave());
    await press('Mở năm tài chính');
    const next = await screen.findByRole('dialog', { name: 'Mở năm tài chính' });
    await userEvent.type(within(next).getByLabelText(label), '10');

    await write.answer(HttpResponse.json(makeFiscalYear({ id: 'fy-2028', year: 2028 })));

    expect(await screen.findByText(/^Đã mở năm tài chính 2028/)).toBeInTheDocument();
    expect(within(next).getByLabelText(label)).toHaveValue('10');
  });

  it('US-08 E65 "Thêm loại chứng từ" added after the user went elsewhere', async () => {
    const { router } = openPage(`${CATALOGS}/voucher-types/new`);
    await userEvent.type(await screen.findByLabelText('Mã loại chứng từ'), 'GBN');
    await userEvent.type(screen.getByLabelText('Tên loại chứng từ'), 'Giấy báo nợ');
    await userEvent.type(screen.getByLabelText('Tiền tố số chứng từ mặc định'), 'GBN');
    await userEvent.click(screen.getByRole('combobox', { name: 'Thời hạn lưu trữ' }));
    await userEvent.click(await screen.findByRole('option', { name: '10 năm' }));
    const write = holdWrite('post', '/voucher-types');
    await press('Lưu');
    await waitFor(() => expect(write.countSent()).toBe(1));
    await act(async () => router.navigate(-1));
    await press('Vẫn rời đi', await askedToLeave());
    await waitFor(() => expect(router.state.location.pathname).toBe(CATALOGS));

    await write.answer(HttpResponse.json({ ...FIN02_VOUCHER_TYPE, code: 'GBN' }, { status: 201 }));

    expect(await screen.findByText('Đã thêm loại chứng từ GBN')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(CATALOGS);
  });

  it.each([
    ['another page', CATALOGS],
    ['the list, the form closed', `${CATALOGS}/fiscal-years`],
  ])('US-08 E65 a year opened after the user went to %s', async (_where, target) => {
    const { form, router } = await openForm('Mở năm tài chính');
    await userEvent.type(within(form).getByLabelText('Số văn bản thông báo cơ quan thuế'), '9');
    const write = holdWrite('post', '/fiscal-years');
    await press('Lưu', form);
    await waitFor(() => expect(write.countSent()).toBe(1));
    if (target === CATALOGS) await act(async () => router.navigate(-1));
    else await press('Hủy', form);
    await press('Vẫn rời đi', await askedToLeave());
    await waitFor(() => expect(form).not.toBeInTheDocument());

    await write.answer(HttpResponse.json(makeFiscalYear({ id: 'fy-2028', year: 2028 })));

    expect(await screen.findByText(/^Đã mở năm tài chính 2028/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(target);
  });

  it('US-08 E65 a year opened without its statements after the user left: both are told', async () => {
    const { form } = await openForm('Mở năm tài chính');
    await userEvent.type(within(form).getByLabelText('Số văn bản thông báo cơ quan thuế'), '9');
    const write = holdWrite('post', '/fiscal-years');
    await press('Lưu', form);
    await waitFor(() => expect(write.countSent()).toBe(1));
    await press('Hủy', form);
    await press('Vẫn rời đi', await askedToLeave());

    await write.answer(
      HttpResponse.json(
        makeFiscalYear({ id: 'fy-2028', year: 2028, fsIssuedOn: '2029-03-01', fsFile: null }),
      ),
    );

    const toast = await screen.findByText(/^Đã mở năm tài chính 2028/);
    expect(toast).toBeInTheDocument();
    expect(screen.getByText(MISSING_FS_FILE)).toBeInTheDocument();
  });
});

describe('one question at a time (US-04 E59)', () => {
  it('Back while a change of the year asks', async () => {
    const { form, router } = await openForm('Sửa lựa chọn chính sách', () => {
      server.use(
        http.get('*/api/backend/accounting-policies/:id', () =>
          HttpResponse.json(FIN02_UNAPPLIED_YEAR),
        ),
      );
    });
    await userEvent.type(within(form).getByLabelText('Căn cứ pháp lý'), ' khoản 9');
    await press('Lưu', form);
    await waitFor(() => expect(form).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('tab', { name: 'Quy chế hạch toán' }));
    expect(await askedToLeave()).toBeInTheDocument();

    await act(async () => router.navigate(-1));

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    await press('Ở lại', await askedToLeave());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/catalogs/accounting-policies');
  });
});

describe('what keeps its own way (US-04 E58)', () => {
  it('US-04 E58 a policy value changed and not applied: Back asks once, "Ở lại" keeps it', async () => {
    const { form, router } = await openForm('Sửa lựa chọn chính sách', () => {
      server.use(
        http.get('*/api/backend/accounting-policies/:id', () =>
          HttpResponse.json(FIN02_UNAPPLIED_YEAR),
        ),
      );
    });
    await userEvent.type(within(form).getByLabelText('Căn cứ pháp lý'), ' khoản 9');
    await press('Lưu', form);
    await waitFor(() => expect(form).not.toBeInTheDocument());

    await act(async () => router.navigate(-1));
    await press('Ở lại', await askedToLeave());
    expect(screen.getByText(/ khoản 9$/)).toBeInTheDocument();

    await act(async () => router.navigate(-1));
    await press('Vẫn rời đi', await askedToLeave());
    await waitFor(() => expect(router.state.location.pathname).toBe(CATALOGS));
  });
});

/** The pages outside `LeaveGuard`, and why. Any other page is under it, whoever adds it. */
const UNGUARDED: Record<string, string[]> = {
  'has nothing to lose: nobody is signed in': [LOGIN_PATH],
  // Their forms are known to hold unsaved input, but do not let go of it before they lead away.
  'FIN-03, until its forms call `release`': [
    PARTNERS_PATH,
    `${PARTNERS_PATH}/new`,
    `${PARTNERS_PATH}/import`,
    `${PARTNERS_PATH}/merge-suggestions`,
    `${PARTNERS_PATH}/merge-suggestions/:suggestionId`,
    `${PARTNERS_PATH}/:id`,
    `${PARTNERS_PATH}/:id/edit`,
    `${PARTNERS_PATH}/code-changes/:changeId`,
  ],
  'FIN-13, until its forms call `release`': [
    ACCOUNTING_PATH,
    CASH_FLOW_PATH,
    GENERAL_LEDGER_PATH,
    JOURNAL_DRAFTS_PATH,
    JOURNAL_ENTRY_AMEND_ROUTE,
    JOURNAL_ENTRY_EDIT_ROUTE,
    JOURNAL_ENTRY_REVERSE_ROUTE,
    JOURNAL_ENTRY_ROUTE,
    JOURNAL_PATH,
    NEW_JOURNAL_ENTRY_PATH,
    PARTY_BALANCES_PATH,
    PAYROLL_IMPORT_ROUTE,
    PAYROLL_IMPORTS_PATH,
    RECONCILIATION_PATH,
    SUB_LEDGER_PATH,
    TRIAL_BALANCE_PATH,
  ],
};

describe('every page of the app (US-08 E61, E82)', () => {
  interface IPlacedPage {
    path: string;
    guards: number;
  }

  /** The pages of the route table, each with the number of `LeaveGuard` above it. */
  const placePages = (branch: RouteObject[], above: IPlacedPage): IPlacedPage[] =>
    branch.flatMap((route) => {
      const isGuard = isValidElement(route.element) && route.element.type === LeaveGuard;
      const placed = {
        path: [above.path, route.path].filter(Boolean).join('/'),
        guards: above.guards + Number(isGuard),
      };
      return route.children ? placePages(route.children, placed) : [placed];
    });

  it('is under exactly one LeaveGuard, those named here apart', () => {
    const pages = placePages(routes, { path: '', guards: 0 });
    const outside = pages.filter(({ guards }) => guards === 0).map(({ path }) => path);

    const named = Object.values(UNGUARDED).flat();
    expect(outside.toSorted()).toEqual(named.toSorted());
    expect(pages.filter(({ guards }) => guards > 1)).toEqual([]);
  });
});

describe('a save that opens another page (US-08 E82)', () => {
  it.each(FIN01_LEADS_AWAY)(
    '$name: goes there, never held back',
    async ({ route, permissions, user, serve, fill, save, lands, focuses }) => {
      serve?.();
      const { router } = renderFin02App({ routes, route, history: [CATALOGS], permissions, user });
      await fill();
      const states: string[] = [];
      router.subscribe(({ blockers }) => blockers.forEach(({ state }) => states.push(state)));

      await save();

      await waitFor(() => expect(router.state.location.pathname).toBe(lands));
      await settleHistory();
      expect(states).not.toContain('blocked');
      expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
      expect(router.state.location.pathname).toBe(lands);
      if (focuses) expect(await screen.findByRole('heading', { name: focuses })).toHaveFocus();
    },
  );
});
