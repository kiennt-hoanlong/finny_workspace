import {
  composePermissionCode,
  EAccountDueDateSource,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { makeAccount, renderWithProviders, server, signInWith } from '@/test-utils';

import { NewEntryForm } from './new-entry-form';

const RENT = makeAccount({
  id: 'a-6427',
  code: '6427',
  name: 'Chi phí dịch vụ mua ngoài',
  requiresDepartment: false,
});
const VAT = makeAccount({
  id: 'a-133',
  code: '133',
  name: 'Thuế GTGT được khấu trừ',
  requiresDepartment: false,
  requiresExpenseItem: false,
});
const BANK = makeAccount({
  id: 'a-1121',
  code: '1121',
  name: 'Tiền gửi ngân hàng',
  requiresDepartment: false,
  requiresExpenseItem: false,
  requiresCashSource: true,
});

const PAYABLE = makeAccount({
  id: 'a-331',
  code: '331',
  name: 'Phải trả cho người bán',
  tracksPartner: true,
  requiresDepartment: false,
  requiresExpenseItem: false,
  dueDateSource: EAccountDueDateSource.PaymentTermPayable,
});

/** The form of a new entry, and the times it was sent. */
const renderForm = async () => {
  signInWith(
    [EPermissionAction.View, EPermissionAction.Create].map((action) =>
      composePermissionCode(EAuditModule.Fin13, action),
    ),
  );
  const saves = vi.fn();
  server.use(
    http.get('*/accounts', () => HttpResponse.json([BANK, VAT, RENT, PAYABLE])),
    http.post('*/journal-entries', () => {
      saves();
      return HttpResponse.json({}, { status: 500 });
    }),
  );
  renderWithProviders(
    <NewEntryForm loading={<p>loading form</p>} renderError={() => <p>failed</p>} />,
    { locale: 'vi', route: '/ledger/entries/new' },
  );
  await screen.findByRole('textbox', { name: 'Số chứng từ' });
  return saves;
};

const getCell = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}:`) });

const queryRow = (lineNo: number) =>
  screen.queryByRole('button', { name: new RegExp(`^Tài khoản (Nợ )?dòng ${lineNo}:`) });

/** Opens a cell, types in it and presses Enter, which takes the row found or the text typed. */
const enter = async (name: string, text: string, option?: RegExp) => {
  await userEvent.click(getCell(name));
  await userEvent.keyboard(text);
  if (option) await screen.findByRole('option', { name: option });
  await userEvent.keyboard('{Enter}');
};

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});

describe('Enter in the last cell of the last row (UC 4.2 bước 4)', () => {
  it('adds a row and goes on to its first cell, without sending the form', async () => {
    const saves = await renderForm();
    await enter('Tài khoản dòng 2', '1121', /1121/);

    await enter('Nguồn tiền dòng 2', 'VCB01', /VCB01/);

    await waitFor(() => expect(getCell('Tài khoản dòng 3')).toHaveFocus());
    expect(getCell('Nguồn tiền dòng 2')).toHaveAccessibleName(/Vietcombank/);
    expect(queryRow(4)).not.toBeInTheDocument();
    expect(saves).not.toHaveBeenCalled();
  });

  it('ends a row at the last cell its account has, and keeps the amount typed there', async () => {
    await renderForm();
    await enter('Tài khoản dòng 2', '133', /133/);

    await enter('Số tiền Có dòng 2', '3000000');

    await waitFor(() => expect(getCell('Tài khoản dòng 3')).toHaveFocus());
    expect(screen.getByRole('button', { name: 'Số tiền Có dòng 2: 3.000.000' })).toBeVisible();
  });

  it('adds none from another cell, nor from the last one of another row', async () => {
    await renderForm();
    await enter('Tài khoản dòng 1', '133', /133/);
    await enter('Tài khoản dòng 2', '1121', /1121/);

    await enter('Số tiền Có dòng 1', '3000000');
    await enter('Số tiền Có dòng 2', '3000000');

    expect(queryRow(3)).not.toBeInTheDocument();
  });

  it('ends the due date of another row, neither sending the form nor opening the cell again', async () => {
    const saves = await renderForm();
    await enter('Tài khoản dòng 1', '331', /331/);
    const name = 'Hạn thanh toán dòng 1';
    await userEvent.click(getCell(name));
    const box = screen.getByRole('textbox', { name });
    await userEvent.clear(box);

    await userEvent.type(box, '11/02/2027{Enter}');

    expect(screen.getByRole('button', { name: `${name}: 11/02/2027` })).toHaveFocus();
    expect(screen.queryByRole('textbox', { name })).not.toBeInTheDocument();
    expect(queryRow(3)).not.toBeInTheDocument();
    expect(saves).not.toHaveBeenCalled();
  });

  it('adds none while the list of the cell has no row to take', async () => {
    const saves = await renderForm();
    await enter('Tài khoản dòng 2', '1121', /1121/);

    await enter('Nguồn tiền dòng 2', 'không có');

    expect(screen.getByRole('combobox', { name: 'Nguồn tiền dòng 2' })).toBeInTheDocument();
    expect(queryRow(3)).not.toBeInTheDocument();
    expect(saves).not.toHaveBeenCalled();
  });

  it('stays with a row that waits for its project', async () => {
    await renderForm();
    await enter('Tài khoản dòng 2', '6427', /6427/);

    await enter('Hạng mục chi phí dòng 2', 'CP-DUAN', /CP-DUAN/);

    expect(await screen.findByRole('combobox', { name: 'Dự án' })).toBeInTheDocument();
    expect(queryRow(3)).not.toBeInTheDocument();
  });

  it('does the same for a pair', async () => {
    await renderForm();
    await userEvent.click(screen.getByRole('radio', { name: 'Cặp Nợ Có' }));
    await enter('Tài khoản Nợ dòng 2', '6427', /6427/);
    await enter('Tài khoản Có dòng 2', '1121', /1121/);

    await enter('Nguồn tiền dòng 2', 'VCB01', /VCB01/);

    await waitFor(() => expect(getCell('Tài khoản Nợ dòng 3')).toHaveFocus());
    expect(queryRow(4)).not.toBeInTheDocument();
  });
});
