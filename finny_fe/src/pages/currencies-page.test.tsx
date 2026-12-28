import { EApiErrorCode, ECatalogStatus, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { makeCurrency, renderFin02App, server, stubModalDialogs } from '@/test-utils';

import { routes } from '../router';

import type { ICurrency } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const ROUTE = '/catalogs/currencies';
const VND = makeCurrency();
const USD = makeCurrency({
  code: 'USD',
  name: 'Đô la Mỹ',
  decimals: 2,
  isBase: false,
  isUsed: false,
});

/** The backend of the list: reads `db.rows`, which a write the test answers may change. */
const renderCurrencies = (
  rows: ICurrency[] = [VND, USD],
  actions = [View, Create, Update, Delete],
) => {
  const db = { rows };
  server.use(http.get('*/api/backend/currencies', () => HttpResponse.json(db.rows)));
  renderFin02App({ routes, route: ROUTE, actions });
  return db;
};

const rowOf = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });

const press = async (name: string, within_: HTMLElement = document.body) =>
  userEvent.click(within(within_).getByRole('button', { name }));

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

describe('Danh mục › Loại tiền (FIN-02 UC 4.13, issue #24 phần A)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('H01 lists VND as the base currency with the five columns', async () => {
    renderCurrencies();

    const row = await rowOf('VND');
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Mã',
      'Tên',
      'Số chữ số thập phân',
      'Đồng tiền hạch toán',
      'Trạng thái',
      'Thao tác',
    ]);
    expect(
      within(row)
        .getAllByRole('cell')
        .slice(0, 5)
        .map((cell) => cell.textContent),
    ).toEqual(['VND', 'Đồng Việt Nam', '0', 'Có', 'Đang dùng']);
  });

  it('R72 shows no button to whoever may only view', async () => {
    renderCurrencies([VND, USD], [View]);

    await rowOf('USD');
    expect(screen.queryByRole('button', { name: 'Thêm loại tiền' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
  });

  it('H02 adds USD, closes the dialog and says so in the corner', async () => {
    const db = renderCurrencies([VND]);
    const bodies: unknown[] = [];
    server.use(
      http.post('*/api/backend/currencies', async ({ request }) => {
        bodies.push(await request.json());
        db.rows = [VND, USD];
        return HttpResponse.json(USD, { status: 201 });
      }),
    );
    await rowOf('VND');
    await press('Thêm loại tiền');
    const dialog = screen.getByRole('dialog', { name: 'Thêm loại tiền' });
    await userEvent.type(within(dialog).getByLabelText('Mã loại tiền'), 'USD');
    await userEvent.type(within(dialog).getByLabelText('Tên loại tiền'), 'Đô la Mỹ');
    await press('Lưu', dialog);

    expect(await screen.findByText('Đã thêm loại tiền USD')).toBeInTheDocument();
    expect(bodies).toEqual([{ code: 'USD', name: 'Đô la Mỹ', decimals: 2, isBase: false }]);
    expect(screen.queryByRole('dialog', { name: 'Thêm loại tiền' })).not.toBeInTheDocument();
    expect(await rowOf('USD')).toHaveAttribute('aria-selected', 'true');
  });

  it('R121 the code box stops at 3 characters and says when a paste was cut', async () => {
    renderCurrencies([VND]);
    await rowOf('VND');
    await press('Thêm loại tiền');
    const dialog = screen.getByRole('dialog', { name: 'Thêm loại tiền' });
    const code = within(dialog).getByLabelText('Mã loại tiền');
    await userEvent.type(code, 'USDX');
    expect(code).toHaveValue('USD');

    await userEvent.clear(code);
    await userEvent.paste('USDX');

    expect(code).toHaveValue('USD');
    expect(
      await within(dialog).findByText(
        'Mã loại tiền tối đa 3 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeInTheDocument();
  });

  it.each([
    ['usd', 'R02'],
    ['US', 'R03'],
    ['U5D', 'R04'],
  ])('%s (%s): the code is refused before sending, with 2e', async (code) => {
    renderCurrencies([VND]);
    await rowOf('VND');
    await press('Thêm loại tiền');
    const dialog = screen.getByRole('dialog', { name: 'Thêm loại tiền' });
    await userEvent.type(within(dialog).getByLabelText('Mã loại tiền'), code);
    await userEvent.type(within(dialog).getByLabelText('Tên loại tiền'), 'Tiền');
    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText(
        'Mã loại tiền phải là 3 chữ cái in hoa, ví dụ USD. Hãy nhập lại',
      ),
    ).toBeInTheDocument();
  });

  it('R05b a name of blanks only is refused with 2f', async () => {
    renderCurrencies([VND]);
    await rowOf('VND');
    await press('Thêm loại tiền');
    const dialog = screen.getByRole('dialog', { name: 'Thêm loại tiền' });
    await userEvent.type(within(dialog).getByLabelText('Mã loại tiền'), 'EUR');
    await userEvent.type(within(dialog).getByLabelText('Tên loại tiền'), '   ');
    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText('Chưa nhập Tên loại tiền. Hãy nhập Tên loại tiền'),
    ).toBeInTheDocument();
  });

  it('R01, R99 shows 2a under the code when it exists', async () => {
    renderCurrencies([VND]);
    server.use(
      http.post('*/api/backend/currencies', () => refuse(EApiErrorCode.CurrencyCodeTaken, ['VND'])),
    );
    await rowOf('VND');
    await press('Thêm loại tiền');
    const dialog = screen.getByRole('dialog', { name: 'Thêm loại tiền' });
    await userEvent.type(within(dialog).getByLabelText('Mã loại tiền'), 'VND');
    await userEvent.type(within(dialog).getByLabelText('Tên loại tiền'), 'Đồng');
    await press('Lưu', dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Mã loại tiền VND đã có. Hãy nhập mã loại tiền khác',
    );
    expect(within(dialog).getByLabelText('Mã loại tiền')).toBeInvalid();
  });

  it('H03 edits with the code read only; a used currency keeps its decimals read only', async () => {
    renderCurrencies([VND, { ...USD, isUsed: true }]);
    await press('Sửa', await rowOf('USD'));

    const dialog = screen.getByRole('dialog', { name: 'Sửa loại tiền USD' });
    expect(within(dialog).getByLabelText('Mã loại tiền')).toHaveAttribute('readonly');
    expect(within(dialog).getByLabelText('Số chữ số thập phân')).toHaveAttribute('readonly');
  });

  it('H04, H98 asks before stopping USD, then says so in the corner', async () => {
    const db = renderCurrencies();
    server.use(
      http.post('*/api/backend/currencies/:code/deactivate', () => {
        const stopped = { ...USD, status: ECatalogStatus.Inactive };
        db.rows = [VND, stopped];
        return HttpResponse.json(stopped);
      }),
    );
    await press('Ngừng dùng', await rowOf('USD'));
    const question = screen.getByRole('dialog', { name: 'Ngừng dùng loại tiền USD?' });
    expect(
      within(question).getByText('Loại tiền này sẽ không chọn được trên chứng từ mới'),
    ).toBeInTheDocument();
    await press('Ngừng dùng', question);

    expect(await screen.findByText('Đã ngừng dùng loại tiền USD')).toBeInTheDocument();
    await waitFor(async () => expect(await rowOf('USD')).toHaveTextContent('Ngừng dùng'));
    expect(
      within(await rowOf('USD')).getByRole('button', { name: 'Dùng lại' }),
    ).toBeInTheDocument();
  });

  it('R91 (2c) keeps the question open and VND in use', async () => {
    renderCurrencies();
    server.use(
      http.post('*/api/backend/currencies/:code/deactivate', () =>
        refuse(EApiErrorCode.CurrencyBaseCannotDeactivate),
      ),
    );
    await press('Ngừng dùng', await rowOf('VND'));
    const question = screen.getByRole('dialog', { name: 'Ngừng dùng loại tiền VND?' });
    await press('Ngừng dùng', question);

    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'VND là đồng tiền hạch toán nên không ngừng dùng được. Hãy giữ loại tiền này',
    );
    expect(await rowOf('VND')).toHaveTextContent('Đang dùng');
  });

  it('R08 keeps the question open with 2g when an active cash source uses USD', async () => {
    renderCurrencies();
    server.use(
      http.post('*/api/backend/currencies/:code/deactivate', () =>
        refuse(EApiErrorCode.CurrencyUsedByActiveCashSource, ['USD', 'VCB-USD']),
      ),
    );
    await press('Ngừng dùng', await rowOf('USD'));
    const question = screen.getByRole('dialog', { name: 'Ngừng dùng loại tiền USD?' });
    await press('Ngừng dùng', question);

    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'Loại tiền USD đang được dùng ở nguồn tiền VCB-USD. Hãy ngừng dùng nguồn tiền đó trước',
    );
  });

  it('R08b names the source waiting for the CEO (issue #19)', async () => {
    renderCurrencies();
    server.use(
      http.post('*/api/backend/currencies/:code/deactivate', () =>
        refuse(EApiErrorCode.CurrencyUsedByPendingCashSource, ['USD', 'VCB-USD']),
      ),
    );
    await press('Ngừng dùng', await rowOf('USD'));
    const question = screen.getByRole('dialog', { name: 'Ngừng dùng loại tiền USD?' });
    await press('Ngừng dùng', question);

    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'Loại tiền USD đang gắn với nguồn tiền VCB-USD đang chờ Tổng giám đốc xác nhận. Hãy chờ Tổng giám đốc quyết định hoặc nhờ người đề nghị rút đề nghị',
    );
  });

  it('H05, H99 deletes after the question and selects the row above', async () => {
    const db = renderCurrencies();
    server.use(
      http.delete('*/api/backend/currencies/:code', () => {
        db.rows = [VND];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await press('Xóa', await rowOf('USD'));
    const question = screen.getByRole('dialog', { name: 'Xóa loại tiền USD?' });
    expect(within(question).getByText('Việc này không hoàn tác được')).toBeInTheDocument();
    await press('Xóa', question);

    expect(await screen.findByText('Đã xóa loại tiền USD')).toBeInTheDocument();
    await waitFor(async () => expect(await rowOf('VND')).toHaveAttribute('aria-selected', 'true'));
  });

  it('R14 keeps VND with the sentence of issue #25 câu 1', async () => {
    renderCurrencies();
    server.use(
      http.delete('*/api/backend/currencies/:code', () =>
        refuse(EApiErrorCode.CurrencyBaseCannotDelete),
      ),
    );
    await press('Xóa', await rowOf('VND'));
    const question = screen.getByRole('dialog', { name: 'Xóa loại tiền VND?' });
    await press('Xóa', question);

    expect(await within(question).findByRole('alert')).toHaveTextContent(
      'VND là đồng tiền hạch toán nên không xóa được. Hãy giữ loại tiền này',
    );
  });
});
