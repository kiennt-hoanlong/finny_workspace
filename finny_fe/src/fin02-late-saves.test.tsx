import { EApiErrorCode, ECatalogStatus, ELockStatus, EPermissionAction } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  chooseInRow,
  choosePeriodAction,
  FIN01_DIALOG_SCREENS,
  FIN01_FORMS,
  FIN02_DIALOG_SCREENS,
  FIN02_FORMS,
  FIN02_REGULATION,
  holdWrites,
  makeCurrency,
  makeLockPreview,
  makeMonthlyPeriods,
  makeVoucherType,
  NO_PERIOD_RIGHTS,
  pressInRow,
  renderFin02App,
  serveFin02,
  server,
  settleHistory,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from './router';

import type { IAppDialogScreen } from '@/test-utils';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';

let writes: string[];
const recordWrite = ({ request }: { request: Request }): void => {
  const { pathname } = new URL(request.url);
  if (request.method !== 'GET' && !pathname.endsWith('/cash-flow-preview')) {
    writes.push(`${request.method} ${pathname}`);
  }
};

const FORMS = [...FIN02_FORMS, ...FIN01_FORMS];

/** The dialog with "Lưu": the page under it may have one too. */
const findForm = async (): Promise<HTMLElement> =>
  waitFor(() => {
    const [form] = screen
      .getAllByRole('button', { name: 'Lưu' })
      .flatMap((button) => button.closest('dialog') ?? []);
    if (!form) throw new Error('"Lưu" is in no dialog');
    return form;
  });

/** What every field of the form holds. */
const readFields = (form: HTMLElement): string[] =>
  [...form.querySelectorAll<HTMLInputElement>('input, textarea, [role="combobox"]')].map(
    (field) => `${field.id}=${field.value}|${field.textContent}`,
  );

const openPage = (route: string, { permissions, serve }: Partial<IAppDialogScreen> = {}) => {
  serveFin02();
  serve?.();
  return renderFin02App({
    routes,
    route,
    actions: [View, Create, Update, Delete, ChangePolicy],
    permissions,
  });
};

/** "Lưu" of the first form, with the server slow to answer. */
const sendFirst = async ({ openFirst, change }: IAppDialogScreen) => {
  await openFirst();
  const form = await findForm();
  await change(form);
  const answer = holdWrites();
  await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
  await waitFor(() => expect(writes).toHaveLength(1));
  return { form, answer };
};

/** The screen tells of the save; where it does not, the answer has time to do its harm. */
const expectTold = async ({ said }: IAppDialogScreen): Promise<void> => {
  if (said) expect((await screen.findAllByText(said)).at(-1)).toBeInTheDocument();
  else await settleHistory();
};

const leave = async (form: HTMLElement): Promise<void> => {
  await userEvent.click(within(form).getByRole('button', { name: 'Hủy' }));
  const question = screen.queryByRole('dialog', { name: LEAVE });
  if (question) {
    await userEvent.click(within(question).getByRole('button', { name: 'Vẫn rời đi' }));
  }
  await waitFor(() => expect(form).not.toBeInTheDocument());
};

const openAgain = async ({ openFirst, change }: IAppDialogScreen) => {
  await openFirst();
  const form = await findForm();
  await change(form);
  return { form, typed: readFields(form) };
};

const openSecond = async (name: string) => {
  const row = FORMS.find((form) => form.name === name);
  if (!row) throw new Error(`No form ${name}`);
  await row.open();
  const form = await findForm();
  await row.change(form);
  return { form, typed: readFields(form) };
};

beforeEach(() => {
  stubModalDialogs();
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
  writes = [];
  server.events.on('request:start', recordWrite);
});

afterEach(() => {
  vi.unstubAllGlobals();
  server.events.removeListener('request:start', recordWrite);
  window.history.replaceState(null, '', '/');
});

describe('a save answered once its form was left (mục 2.3 dòng 8; FIN-01 mục 6 dòng 19 g)', () => {
  it.each([...FIN02_DIALOG_SCREENS, ...FIN01_DIALOG_SCREENS])(
    'US-03 H125 $name: tells that it is saved, and leaves the form opened since alone',
    async (row) => {
      openPage(row.route, row);
      const { form, answer } = await sendFirst(row);
      await leave(form);
      const { form: second, typed } = row.second
        ? await openSecond(row.second)
        : await openAgain(row);
      const address = window.location.href;

      answer(row.saved);

      await expectTold(row);
      expect(second).toBeInTheDocument();
      expect(readFields(second)).toEqual(typed);
      expect(window.location.href).toBe(address);
      expect(writes).toHaveLength(1);
    },
  );
});

describe('a save answered once its page was left', () => {
  it.each([...FIN02_DIALOG_SCREENS, ...FIN01_DIALOG_SCREENS])(
    'US-03 E138 $name: leads nowhere, and FIN-02 tells that it is saved',
    async (row) => {
      const { router } = openPage(row.route, row);
      const { form, answer } = await sendFirst(row);
      await leave(form);
      await act(async () => router.navigate('/catalogs'));
      await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs'));

      answer(row.saved);

      // The screens of FIN-01 tell it on the page itself, which is gone.
      if (FIN02_DIALOG_SCREENS.includes(row)) await expectTold(row);
      else await settleHistory();
      expect(router.state.location.pathname).toBe('/catalogs');
      expect(router.state.location.search).toBe('');
    },
  );
});

describe('the questions of a tab that deletes (Quy chế)', () => {
  const [first, second] = [
    { ...FIN02_REGULATION, isReferenced: false },
    { ...FIN02_REGULATION, id: 'qc-2', documentNo: '02/2027/QC-HL', isReferenced: false },
  ];
  const deleteFirst = async () => {
    const app = openPage('/catalogs/accounting-policies');
    server.use(
      http.get('*/api/backend/accounting-regulations', () => HttpResponse.json([first, second])),
    );
    await screen.findByRole('row', { name: /^02\/2027\/QC/ });
    await pressInRow(/^01\/2027\/QC/, 'Xóa');
    const question = await screen.findByRole('dialog');
    const answer = holdWrites();
    await userEvent.click(within(question).getByRole('button', { name: 'Xóa' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(question).not.toBeInTheDocument());
    return { ...app, answer };
  };
  const askSecond = async (): Promise<HTMLElement> => {
    await pressInRow(/^02\/2027\/QC/, 'Xóa');
    return screen.findByRole('dialog');
  };

  it('US-04 E92 names the regulation deleted, and keeps the question about another', async () => {
    const { answer } = await deleteFirst();
    const question = await askSecond();
    expect(within(question).getByRole('button', { name: 'Xóa' })).toBeEnabled();
    answer(null);
    expect(await screen.findByText(`Đã xóa quy chế ${first.documentNo}`)).toBeInTheDocument();
    expect(question).toBeInTheDocument();
    expect(question).toHaveTextContent(second.documentNo);
  });

  it('US-04 E92 says it over a form opened since', async () => {
    const { answer } = await deleteFirst();
    const { form, typed } = await openSecond('Thêm quy chế');
    answer(null);
    expect(await screen.findByText(`Đã xóa quy chế ${first.documentNo}`)).toBeInTheDocument();
    expect(form).toBeInTheDocument();
    expect(readFields(form)).toEqual(typed);
  });

  it('US-04 R113 keeps the refusal of one out of the question about another', async () => {
    const { answer, queryClient } = await deleteFirst();
    const question = await askSecond();
    answer({ code: EApiErrorCode.NotFound, message: 'gone' }, 404);
    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(question).toBeInTheDocument();
    expect(within(question).queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('a save answered while its form is still open', () => {
  it.each([...FIN02_DIALOG_SCREENS, ...FIN01_DIALOG_SCREENS])(
    '$name: closes the form, asking nothing',
    async (row) => {
      openPage(row.route, row);
      const { form, answer } = await sendFirst(row);
      answer(row.saved);
      await waitFor(() => expect(form).not.toBeInTheDocument());
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      if (row.said) expect(screen.getByText(row.said)).toBeInTheDocument();
    },
  );
});

describe('what else a late answer must not touch', () => {
  const rowOf = (name: string): IAppDialogScreen => {
    const row = FIN02_DIALOG_SCREENS.find((candidate) => candidate.name === name);
    if (!row) throw new Error(`No screen ${name}`);
    return row;
  };
  const openQuestion = async (row: RegExp, action: string): Promise<HTMLElement> => {
    await pressInRow(row, action);
    return screen.findByRole('dialog');
  };

  it('US-03 E133 selects the row as before when nothing else was opened', async () => {
    const row = rowOf('Loại tiền');
    openPage(row.route, row);
    const { form, answer } = await sendFirst(row);
    await leave(form);
    answer(row.saved);
    await expectTold(row);
    expect(screen.getByRole('row', { name: /^VND/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('US-03 E134, US-08 E74 leaves a form open when "Ngừng dùng" is answered', async () => {
    openPage('/catalogs/currencies');
    server.use(
      http.get('*/api/backend/currencies', () =>
        HttpResponse.json([
          makeCurrency(),
          makeCurrency({ code: 'USD', name: 'Đô la Mỹ', isBase: false, isUsed: false }),
        ]),
      ),
    );
    const question = await openQuestion(/^USD/, 'Ngừng dùng');
    const answer = holdWrites();
    await userEvent.click(within(question).getByRole('button', { name: 'Ngừng dùng' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    await userEvent.keyboard('{Escape}');
    const { form, typed } = await openSecond('Thêm loại tiền');

    answer(makeCurrency({ code: 'USD', isBase: false, status: ECatalogStatus.Inactive }));

    expect(await screen.findByText(/^Đã ngừng dùng/)).toBeInTheDocument();
    expect(form).toBeInTheDocument();
    expect(readFields(form)).toEqual(typed);
  });

  it('US-08 E74 keeps the question of another row open (Loại chứng từ, danh sách)', async () => {
    const [pc, tu] = [
      makeVoucherType({ isSystem: false, isUsed: false }),
      makeVoucherType({ id: 'vt-tu', code: 'TU', name: 'Tạm ứng', isSystem: false, isUsed: false }),
    ];
    openPage('/catalogs/voucher-types');
    server.use(http.get('*/api/backend/voucher-types', () => HttpResponse.json([pc, tu])));
    const question = await openQuestion(new RegExp(`^${pc.code}`), 'Ngừng dùng');
    const answer = holdWrites();
    await userEvent.click(within(question).getByRole('button', { name: 'Ngừng dùng' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    await userEvent.keyboard('{Escape}');
    const other = await openQuestion(/^TU/, 'Xóa');
    const asked = other.textContent;

    answer({ ...pc, status: ECatalogStatus.Inactive });

    expect(await screen.findByText(/^Đã ngừng dùng/)).toBeInTheDocument();
    expect(other).toBeInTheDocument();
    expect(other).toHaveTextContent(asked);
  });

  it('US-03 H125 Các kỳ của một năm: keeps the dialog of another period open', async () => {
    const periods = makeMonthlyPeriods(2027).map((period) => ({
      ...period,
      rights: { ...NO_PERIOD_RIGHTS, canLock: true },
    }));
    openPage('/catalogs/fiscal-years/fy-2027');
    server.use(
      http.get('*/api/backend/fiscal-years/:id/periods', () => HttpResponse.json(periods)),
      http.get('*/api/backend/accounting-periods/:id/lock-preview', ({ params }) =>
        HttpResponse.json(makeLockPreview(String(params.id))),
      ),
    );
    const openLock = async (from: string): Promise<HTMLElement> => {
      const row = (await screen.findByText(from)).closest('tr');
      if (!row) throw new Error('No row');
      await choosePeriodAction(row, 'Khóa kỳ');
      const dialog = await screen.findByRole('dialog');
      await within(dialog).findByRole('button', { name: 'Khóa kỳ' });
      return dialog;
    };
    const first = await openLock('01/01/2027');
    const answer = holdWrites();
    await userEvent.click(within(first).getByRole('button', { name: 'Khóa kỳ' }));
    await waitFor(() => expect(writes).toHaveLength(1));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(first).not.toBeInTheDocument());
    const second = await openLock('01/02/2027');

    answer({ ...periods[0], status: ELockStatus.Locked, rights: NO_PERIOD_RIGHTS });

    expect(await screen.findByText(/^Đã khóa kỳ 01\/2027/)).toBeInTheDocument();
    expect(second).toBeInTheDocument();
  });

  it('US-01 E75 keeps the account chosen since, with its form (Hệ thống tài khoản)', async () => {
    const row = rowOf('Hệ thống tài khoản');
    openPage(row.route, row);
    const { form, answer } = await sendFirst(row);
    await leave(form);
    const [other] = await screen.findAllByText('Phải thu của khách hàng');
    if (other) await userEvent.click(other);
    const detail = await screen.findByRole('region', { name: 'Chi tiết tài khoản' });
    await waitFor(() => expect(detail).toHaveTextContent('131'));
    await userEvent.click(within(detail).getByRole('button', { name: 'Sửa' }));
    const second = await findForm();
    await userEvent.type(within(second).getByLabelText('Tên tài khoản'), ' mới');
    const [address, typed] = [window.location.href, readFields(second)];

    answer(row.saved);

    await expectTold(row);
    expect(second).toBeInTheDocument();
    expect(readFields(second)).toEqual(typed);
    expect(window.location.href).toBe(address);
  });

  it('US-03 E136 keeps the question of the form opened since, and the form under it', async () => {
    const row = rowOf('Nguồn tiền');
    openPage(row.route, row);
    const { form, answer } = await sendFirst(row);
    await leave(form);
    const { form: second, typed } = row.second
      ? await openSecond(row.second)
      : await openAgain(row);
    await userEvent.keyboard('{Escape}');
    const question = await screen.findByRole('dialog', { name: LEAVE });

    answer(row.saved);

    await expectTold(row);
    expect(question).toBeInTheDocument();
    await userEvent.click(within(question).getByRole('button', { name: 'Ở lại' }));
    expect(second).toBeInTheDocument();
    expect(readFields(second)).toEqual(typed);
  });

  it.each([
    ['US-03 R135 refused', 409],
    ['US-03 R136 lost', 0],
  ])('%s: says nothing in the form opened since', async (_how, status) => {
    const row = rowOf('Loại tiền');
    const { queryClient } = openPage(row.route, row);
    const { form, answer } = await sendFirst(row);
    await leave(form);
    const { form: second, typed } = row.second
      ? await openSecond(row.second)
      : await openAgain(row);

    answer({ code: EApiErrorCode.CurrencyBaseFlagLocked, message: 'refused' }, status || 504);

    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(second).toBeInTheDocument();
    expect(readFields(second)).toEqual(typed);
    expect(within(second).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('US-03 E137 does not put the question of "Ngừng dùng" over a form opened while the books were asked', async () => {
    const { queryClient } = openPage('/catalogs/cash-sources');
    await screen.findByRole('row', { name: /^TM-HL/ });
    const answer = holdWrites();
    await chooseInRow(/^TM-HL/, /^Ngừng dùng/);
    await waitFor(() => expect(writes).toHaveLength(1));
    const { form, typed } = await openSecond('Thêm nguồn tiền');

    answer({});

    await waitFor(() => expect(queryClient.isMutating()).toBe(0));
    expect(form).toBeInTheDocument();
    expect(readFields(form)).toEqual(typed);
  });
});
