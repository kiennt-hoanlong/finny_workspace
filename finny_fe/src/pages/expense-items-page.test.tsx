import {
  EApiErrorCode,
  EExpenseItemMissing,
  EExpenseItemStatus,
  EExpenseNature,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makeAccount,
  makeExpenseGroup,
  makeExpenseItem,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IExpenseItem } from '@finny/shared';

const { View, Create, Update, Delete, Export } = EPermissionAction;

const ROUTE = '/catalogs/expense-items';
const VP = makeExpenseGroup();
const THUE = makeExpenseItem();
const DIEN = makeExpenseItem({
  id: 'b6f1c2a4-1111-4aaa-8bbb-000000000003',
  code: 'VP-DIEN',
  name: 'Điện nước',
  status: EExpenseItemStatus.NotActivated,
  documents: [],
  missing: [EExpenseItemMissing.RequiredDocument],
});
const CU = makeExpenseItem({
  id: 'b6f1c2a4-1111-4aaa-8bbb-000000000004',
  code: 'VP-CU',
  name: 'Cũ',
  status: EExpenseItemStatus.Inactive,
});
const CP = makeExpenseGroup({
  id: 'b6f1c2a4-1111-4aaa-8bbb-000000000010',
  code: 'CP',
  name: 'Chi phí dự án',
  nature: EExpenseNature.DirectService,
  isSystem: true,
});
const CP_DUAN = makeExpenseItem({
  id: 'b6f1c2a4-1111-4aaa-8bbb-000000000011',
  code: 'CP-DUAN',
  name: 'Chi phí cho dự án',
  parentId: CP.id,
  nature: EExpenseNature.DirectService,
  isSystem: true,
  documents: [],
});
const ROWS = [CP, CP_DUAN, VP, THUE, DIEN, CU];

const renderExpenseItems = (
  rows: IExpenseItem[] = ROWS,
  actions = [View, Create, Update, Delete, Export],
) => {
  const db = { rows };
  server.use(
    http.get('*/api/backend/expense-items', () => HttpResponse.json(db.rows)),
    http.get('*/api/backend/accounts', () => HttpResponse.json([])),
  );
  renderFin02App({ routes, route: ROUTE, actions });
  return db;
};

const rowOf = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });

/** Picks `option` in the mindra-ui select named `name`. */
const choose = async (
  name: string | RegExp,
  option: string | RegExp,
  scope: HTMLElement = document.body,
) => {
  await userEvent.click(within(scope).getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

/** Picks `action` in the menu at the end of the row of `code`. */
const pickAction = async (code: string, action: string) => {
  const row = await rowOf(code);
  await userEvent.click(within(row).getByRole('button', { name: new RegExp(`hạng mục ${code}$`) }));
  await userEvent.click(await screen.findByRole('menuitem', { name: action }));
};

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

describe('Danh mục › Hạng mục chi phí (FIN-02 UC 4.8, 4.9)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('H01 shows groups with their items, CP-DUAN fixed, no stopped item by default', async () => {
    renderExpenseItems();

    const fixed = await rowOf('CP-DUAN');
    expect(within(fixed).getByText('Cố định')).toBeInTheDocument();
    expect(within(fixed).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('row', { name: /^VP-CU / })).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole('row')
        .slice(1)
        .map((row) => within(row).getAllByRole('cell')[0]?.textContent),
    ).toEqual(['CP', 'CP-DUAN', 'VP', 'VP-DIEN', 'VP-THUE']);
  });

  it('E18 shows no button to whoever may only view', async () => {
    renderExpenseItems(ROWS, [View]);

    await rowOf('VP-THUE');
    expect(screen.queryByRole('button', { name: 'Thêm hạng mục' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xuất ra Excel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sửa/ })).not.toBeInTheDocument();
  });

  it('E14 says nothing matches the search', async () => {
    renderExpenseItems();
    await rowOf('VP-THUE');

    await userEvent.type(screen.getByRole('searchbox'), 'khongcoma');

    expect(await screen.findByText('Không tìm thấy hạng mục phù hợp')).toBeInTheDocument();
  });

  it('R23 2a: a refused activation says what is missing, in the corner', async () => {
    renderExpenseItems();
    server.use(
      http.post('*/api/backend/expense-items/:id/activate', () =>
        refuse(EApiErrorCode.ExpenseItemActivationIncomplete, [
          'VP-DIEN',
          EExpenseItemMissing.RequiredDocument,
        ]),
      ),
    );

    await pickAction('VP-DIEN', 'Kích hoạt');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa kích hoạt được hạng mục VP-DIENCòn thiếu hồ sơ bắt buộc. Hãy bổ sung rồi kích hoạt lại',
    );
  });

  it('R61 2a: an item not deductible is told to give its reason', async () => {
    renderExpenseItems();
    server.use(
      http.post('*/api/backend/expense-items/:id/activate', () =>
        refuse(EApiErrorCode.ExpenseItemActivationIncomplete, [
          'VP-DIEN',
          EExpenseItemMissing.NonDeductibleReason,
        ]),
      ),
    );

    await pickAction('VP-DIEN', 'Kích hoạt');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa kích hoạt được hạng mục VP-DIENCòn thiếu lý do không được trừ. Hãy bổ sung rồi kích hoạt lại',
    );
  });

  it('H13 Dùng lại asks nothing and says it is done (issue #42)', async () => {
    const db = renderExpenseItems();
    server.use(
      http.post('*/api/backend/expense-items/:id/reactivate', () => {
        const back = { ...CU, status: EExpenseItemStatus.Active };
        db.rows = [CP, CP_DUAN, VP, THUE, DIEN, back];
        return HttpResponse.json(back);
      }),
    );
    await rowOf('VP-THUE');
    await choose('Trạng thái', 'Ngừng dùng');

    await pickAction('VP-CU', 'Dùng lại');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('Đã dùng lại hạng mục VP-CU')).toBeInTheDocument();
    // QT-93 a: the filter follows the new status, so the row shows, selected.
    expect(await rowOf('VP-CU')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Đang dùng');
  });

  it('H12 a stopped item stays on screen: the filter turns to Ngừng dùng (QT-93 a)', async () => {
    const db = renderExpenseItems();
    server.use(
      http.post('*/api/backend/expense-items/:id/deactivate', () => {
        const stopped = { ...THUE, status: EExpenseItemStatus.Inactive };
        db.rows = [CP, CP_DUAN, VP, stopped, DIEN, CU];
        return HttpResponse.json(stopped);
      }),
    );
    await pickAction('VP-THUE', 'Ngừng dùng');
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ngừng dùng' }),
    );

    expect(await screen.findByText('Đã ngừng dùng hạng mục VP-THUE')).toBeInTheDocument();
    expect(await rowOf('VP-THUE')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Ngừng dùng');
  });

  it('H27 a deleted group selects the row below it (QT-93 b)', async () => {
    const kho = makeExpenseGroup({
      id: 'b6f1c2a4-1111-4aaa-8bbb-000000000020',
      code: 'KHO',
      name: 'Kho',
    });
    const db = renderExpenseItems([...ROWS, kho]);
    server.use(
      http.delete('*/api/backend/expense-items/:id', () => {
        db.rows = ROWS;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await pickAction('KHO', 'Xóa');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Việc này không hoàn tác được')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText('Đã xóa hạng mục KHO')).toBeInTheDocument();
    expect(await rowOf('VP')).toHaveAttribute('aria-selected', 'true');
  });

  it('H17 the form of the group CP shows no cost element, a new group does (QT-39 b)', async () => {
    renderExpenseItems();
    await pickAction('CP', 'Sửa');
    const edit = screen.getByRole('dialog', { name: 'Sửa hạng mục CP' });
    expect(within(edit).queryByLabelText('Yếu tố chi phí')).not.toBeInTheDocument();
    await userEvent.click(within(edit).getByRole('button', { name: 'Hủy' }));

    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const add = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await choose(/Tính chất chi phí/, 'Trực tiếp dịch vụ', add);
    expect(within(add).getByLabelText('Yếu tố chi phí')).toBeInTheDocument();
  });

  it('H12 Ngừng dùng asks first, with the sentence of 4.9', async () => {
    renderExpenseItems();

    await pickAction('VP-THUE', 'Ngừng dùng');

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Ngừng dùng hạng mục VP-THUE?')).toBeInTheDocument();
    expect(within(dialog).getByText('Phiếu mới không chọn được hạng mục này')).toBeInTheDocument();
  });

  it('H03 adds an item with a document and says to activate it', async () => {
    const db = renderExpenseItems([VP]);
    const bodies: unknown[] = [];
    const added = makeExpenseItem({
      code: 'VP-MAY',
      name: 'Máy chủ',
      status: EExpenseItemStatus.NotActivated,
    });
    server.use(
      http.post('*/api/backend/expense-items', async ({ request }) => {
        bodies.push(await request.json());
        db.rows = [VP, added];
        return HttpResponse.json(added, { status: 201 });
      }),
    );
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await userEvent.type(within(dialog).getByLabelText('Mã hạng mục'), 'VP-MAY');
    await userEvent.type(within(dialog).getByLabelText('Tên hạng mục'), 'Máy chủ');
    await choose('Nhóm cha', 'VP · Văn phòng', dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm dòng' }));
    await userEvent.type(within(dialog).getByLabelText('Tên hồ sơ'), 'Hóa đơn');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Đã thêm hạng mục VP-MAY. Hãy kích hoạt để dùng trên chứng từ'),
    ).toBeInTheDocument();
    expect(bodies).toEqual([
      expect.objectContaining({
        code: 'VP-MAY',
        parentId: VP.id,
        documents: [{ name: 'Hóa đơn', isRequired: true, sortOrder: 1, requiredAt: 'ON_SUBMIT' }],
      }),
    ]);
  });

  it('R16 5d asks for the cost element of a direct service item before sending', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await userEvent.type(within(dialog).getByLabelText('Mã hạng mục'), 'DV-01');
    await userEvent.type(within(dialog).getByLabelText('Tên hạng mục'), 'Thiết kế');
    await choose('Nhóm cha', 'VP · Văn phòng', dialog);
    await choose(/Tính chất chi phí/, 'Trực tiếp dịch vụ', dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText(/^Hạng mục Trực tiếp dịch vụ chưa có yếu tố chi phí/),
    ).toBeInTheDocument();
  });

  describe('R71 the account does not fit the nature (5e, 5g)', () => {
    const NOT_FOR_NATURE = /^Hạng mục bán hàng, quản lý không dùng tài khoản 154, 632/;
    const NEEDS_811 = /^Hạng mục chi phí khác chỉ dùng tài khoản thuộc 811/;

    const openWithAccounts = async () => {
      renderExpenseItems([VP]);
      const sent = vi.fn();
      server.use(
        http.get('*/api/backend/accounts', () =>
          HttpResponse.json([
            makeAccount({ id: 'acc-632', code: '632' }),
            makeAccount({ id: 'acc-8111', code: '8111' }),
          ]),
        ),
        http.post('*/api/backend/expense-items', () => {
          sent();
          return refuse(EApiErrorCode.ExpenseItemAccountInactive, ['8111']);
        }),
      );
      await rowOf('VP');
      await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
      const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
      const account = within(dialog).getByRole('combobox', { name: 'Tài khoản chi phí gợi ý' });
      const save = async () => userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
      return { dialog, account, save, sent };
    };

    it('says so with the empty code and name, and follows the account chosen', async () => {
      const { dialog, account, save, sent } = await openWithAccounts();
      await choose('Tài khoản chi phí gợi ý', /^632/, dialog);

      await save();

      expect(await within(dialog).findByText(NOT_FOR_NATURE)).toBeInTheDocument();
      expect(within(dialog).getByText(/^Chưa nhập Mã hạng mục/)).toBeInTheDocument();
      expect(within(dialog).getByText(/^Chưa nhập Tên hạng mục/)).toBeInTheDocument();
      expect(account).toBeInvalid();

      await choose('Tài khoản chi phí gợi ý', /^8111/, dialog);

      await waitFor(() => expect(account).not.toBeInvalid());
      expect(sent).not.toHaveBeenCalled();
    });

    it('follows the nature chosen after "Lưu"', async () => {
      const { dialog, account, save } = await openWithAccounts();
      await choose('Tài khoản chi phí gợi ý', /^632/, dialog);
      await save();
      await within(dialog).findByText(NOT_FOR_NATURE);

      await choose(/Tính chất chi phí/, 'Chi phí khác', dialog);

      expect(await within(dialog).findByText(NEEDS_811)).toBeInTheDocument();
      expect(within(dialog).queryByText(NOT_FOR_NATURE)).not.toBeInTheDocument();

      await choose(/Tính chất chi phí/, 'Trực tiếp dịch vụ', dialog);

      await waitFor(() => expect(account).not.toBeInvalid());
    });

    it('E41 keeps the refusal of the backend about an account that did not change', async () => {
      const { dialog, account, save, sent } = await openWithAccounts();
      await userEvent.type(within(dialog).getByLabelText('Mã hạng mục'), 'VP-P');
      await userEvent.type(within(dialog).getByLabelText('Tên hạng mục'), 'Phạt');
      await choose('Tài khoản chi phí gợi ý', /^8111/, dialog);
      await save();
      const refusal = await within(dialog).findByText(/^Tài khoản 8111 đang ngừng dùng/);

      await choose(/Tính chất chi phí/, 'Chi phí khác', dialog);

      expect(refusal).toBeInTheDocument();
      expect(account).toBeInvalid();
      expect(sent).toHaveBeenCalledTimes(1);
    });
  });

  it('R72 names an empty order of a document and the missing cost element at once', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await choose(/Tính chất chi phí/, 'Trực tiếp dịch vụ', dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Thêm dòng' }));
    await userEvent.clear(within(dialog).getByLabelText('Thứ tự hiển thị'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findByText(/^Chưa nhập Thứ tự hiển thị/)).toBeInTheDocument();
    expect(within(dialog).getByText(/chưa có yếu tố chi phí/)).toBeInTheDocument();
    expect(within(dialog).getByText(/^Chưa nhập Mã hạng mục/)).toBeInTheDocument();
  });

  it('drops what the backend said once the form refuses the next "Lưu" itself', async () => {
    renderExpenseItems([VP]);
    server.use(http.post('*/api/backend/expense-items', () => HttpResponse.error()));
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await userEvent.type(within(dialog).getByLabelText('Mã hạng mục'), 'VP-MAY');
    await userEvent.type(within(dialog).getByLabelText('Tên hạng mục'), 'Máy chủ');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    const lost = await within(dialog).findByText(/^Không kết nối được/);

    await userEvent.clear(within(dialog).getByLabelText('Tên hạng mục'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findByText(/^Chưa nhập Tên hạng mục/)).toBeInTheDocument();
    await waitFor(() => expect(lost).not.toBeInTheDocument());
  });

  it('R11 5b1: the refusal of the backend shows under the name', async () => {
    renderExpenseItems([VP, THUE]);
    server.use(
      http.post('*/api/backend/expense-items', () =>
        refuse(EApiErrorCode.ExpenseItemNameTaken, ['VP-THUE', 'Thuê văn phòng']),
      ),
    );
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await userEvent.type(within(dialog).getByLabelText('Mã hạng mục'), 'VP-THUE2');
    await userEvent.type(within(dialog).getByLabelText('Tên hạng mục'), 'THUE  VAN PHONG');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText(
        'Đã có hạng mục VP-THUE Thuê văn phòng. Hãy dùng lại hạng mục này',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Tên hạng mục')).toBeInvalid();
  });

  it('R64 a refused account is right again once the cost element suggests another', async () => {
    renderExpenseItems([VP]);
    server.use(
      http.get('*/api/backend/accounts', () =>
        HttpResponse.json([
          makeAccount({ id: 'acc-621', code: '621' }),
          makeAccount({ id: 'acc-622', code: '622' }),
        ]),
      ),
      http.post('*/api/backend/expense-items', () =>
        refuse(EApiErrorCode.ExpenseItemAccountInactive, ['621']),
      ),
    );
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await userEvent.type(within(dialog).getByLabelText('Mã hạng mục'), 'VT');
    await userEvent.type(within(dialog).getByLabelText('Tên hạng mục'), 'Vật tư');
    await choose(/Tính chất chi phí/, 'Trực tiếp dịch vụ', dialog);
    await choose('Yếu tố chi phí', 'Nguyên vật liệu trực tiếp', dialog);
    const account = within(dialog).getByRole('combobox', { name: 'Tài khoản chi phí gợi ý' });
    expect(account).toHaveTextContent('621');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    const refusal = await within(dialog).findByText(/^Tài khoản 621 đang ngừng dùng/);
    expect(account).toBeInvalid();

    await choose('Yếu tố chi phí', 'Nhân công trực tiếp', dialog);

    expect(account).toHaveTextContent('622');
    await waitFor(() => expect(refusal).not.toBeInTheDocument());
    expect(account).not.toBeInvalid();
  });

  it('E33 a refused account stays so when the cost element suggests the same one', async () => {
    renderExpenseItems([VP]);
    server.use(
      http.get('*/api/backend/accounts', () =>
        HttpResponse.json([
          makeAccount({ id: 'acc-621', code: '621' }),
          makeAccount({ id: 'acc-622', code: '622' }),
        ]),
      ),
      http.post('*/api/backend/expense-items', () =>
        refuse(EApiErrorCode.ExpenseItemAccountInactive, ['621']),
      ),
    );
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await userEvent.type(within(dialog).getByLabelText('Mã hạng mục'), 'VT');
    await userEvent.type(within(dialog).getByLabelText('Tên hạng mục'), 'Vật tư');
    await choose(/Tính chất chi phí/, 'Trực tiếp dịch vụ', dialog);
    await choose('Yếu tố chi phí', 'Nhân công trực tiếp', dialog);
    await choose('Tài khoản chi phí gợi ý', /^621/, dialog);
    const account = within(dialog).getByRole('combobox', { name: 'Tài khoản chi phí gợi ý' });
    expect(account).toHaveTextContent('621');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    const refusal = await within(dialog).findByText(/^Tài khoản 621 đang ngừng dùng/);
    expect(account).toBeInvalid();

    await choose('Yếu tố chi phí', 'Nguyên vật liệu trực tiếp', dialog);

    expect(account).toHaveTextContent('621');
    expect(refusal).toBeInTheDocument();
    expect(account).toBeInvalid();
  });

  it('Figma 752:28910: a refused deletion closes the question and says why in the corner', async () => {
    renderExpenseItems();
    server.use(
      http.delete('*/api/backend/expense-items/:id', () =>
        refuse(EApiErrorCode.ExpenseItemGroupHasItems, ['VP', '3']),
      ),
    );
    await pickAction('VP', 'Xóa');
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa xóa được nhóm VPNhóm VP còn 3 hạng mục nên không xóa được. Hãy xóa các hạng mục trong nhóm trước, hoặc ngừng dùng nhóm này',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await rowOf('VP')).toHaveAttribute('aria-selected', 'true');
  });

  it('Figma 1476:318473: a row names its actions, without "Xóa" for a used item', async () => {
    renderExpenseItems([VP, { ...THUE, isUsed: true }]);

    const row = await rowOf('VP-THUE');

    expect(within(row).getByRole('button')).toHaveTextContent('Sửa · Ngừng dùng');
    expect(within(await rowOf('VP')).getByText('Sửa · Ngừng dùng · Xóa')).toBeInTheDocument();
  });

  it('Figma 1476:318473: the arrow of a group hides and shows its items', async () => {
    renderExpenseItems([VP, THUE]);
    const arrow = within(await rowOf('VP')).getByRole('button', { name: 'Văn phòng' });

    await userEvent.click(arrow);
    expect(screen.queryByRole('row', { name: /^VP-THUE / })).not.toBeInTheDocument();
    await userEvent.click(arrow);

    expect(await rowOf('VP-THUE')).toBeInTheDocument();
  });

  it('"Hủy" after typing in one box asks before the text is lost', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    await userEvent.type(within(dialog).getByLabelText('Tên hạng mục'), 'Thuê xe');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));

    expect(await screen.findByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
  });

  it('5f: two documents of one name are named once under the table', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    const addRow = within(dialog).getByRole('button', { name: 'Thêm dòng' });
    await userEvent.click(addRow);
    await userEvent.click(addRow);
    const [first, second] = within(dialog).getAllByRole('textbox', { name: 'Tên hồ sơ' });
    await userEvent.type(first as HTMLElement, 'Hóa đơn');
    await userEvent.type(second as HTMLElement, 'hoa don');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText('Hồ sơ này đã có trong danh sách. Hãy đổi tên hồ sơ'),
    ).toBeInTheDocument();
    expect(second).toBeInvalid();
  });

  it('R05 the code box does not take a character outside the rule as it is typed', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const box = within(screen.getByRole('dialog', { name: 'Thêm hạng mục' })).getByLabelText(
      'Mã hạng mục',
    );

    await userEvent.type(box, 'VP#1 Ê');

    expect(box).toHaveValue('VP1');
  });

  it('R05 typing goes on at the caret after a dropped character', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const box = within(screen.getByRole('dialog', { name: 'Thêm hạng mục' })).getByLabelText(
      'Mã hạng mục',
    );
    await userEvent.type(box, 'VP060');

    await userEvent.type(box, '#5', { initialSelectionStart: 3 });

    expect(box).toHaveValue('VP0560');
  });

  it('R05 a paste stays as it is in the code box', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const box = within(screen.getByRole('dialog', { name: 'Thêm hạng mục' })).getByLabelText(
      'Mã hạng mục',
    );

    await userEvent.click(box);
    await userEvent.paste('VP 1!');

    expect(box).toHaveValue('VP 1!');
  });

  it('Figma 743:106470: the documents are a table with the four columns of Bảng 4.8b', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });

    const table = within(dialog).getByRole('table', { name: 'Hồ sơ của hạng mục' });

    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual(['Tên hồ sơ', 'Hồ sơ bắt buộc', 'Cần có lúc', 'Thứ tự hiển thị', 'Thao tác']);
  });

  it('Bảng 4.8b dòng 3: a new row takes the next order, which can be typed over', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    const addRow = within(dialog).getByRole('button', { name: 'Thêm dòng' });
    await userEvent.click(addRow);
    const first = within(dialog).getByRole('textbox', { name: 'Thứ tự hiển thị' });
    await userEvent.clear(first);
    await userEvent.type(first, '5');
    await userEvent.click(addRow);

    expect(
      within(dialog)
        .getAllByRole('textbox', { name: 'Thứ tự hiển thị' })
        .map((box) => (box as HTMLInputElement).value),
    ).toEqual(['5', '6']);
  });

  it('Bảng 4.8a dòng 8, 9: legal basis and deduction condition take several lines', async () => {
    renderExpenseItems([VP]);
    await rowOf('VP');
    await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm hạng mục' });
    const box = within(dialog).getByLabelText('Căn cứ pháp lý');

    await userEvent.type(box, 'Luật{Enter}Thông tư');

    expect(box).toHaveValue('Luật\nThông tư');
  });

  it('"Sửa" shows the account and group of the item once their lists arrive after it opened', async () => {
    renderExpenseItems([VP, THUE]);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.get('*/api/backend/accounts', async () => {
        await gate;
        return HttpResponse.json([
          makeAccount({ id: 'acc-6421', code: '6421', name: 'Lương', isOwn: false }),
          makeAccount({ id: 'acc-6427', code: '6427', name: 'Dịch vụ mua ngoài', isOwn: false }),
        ]);
      }),
    );
    await pickAction('VP-THUE', 'Sửa');
    const dialog = screen.getByRole('dialog', { name: 'Sửa hạng mục VP-THUE' });
    const account = within(dialog).getByRole('combobox', { name: 'Tài khoản chi phí gợi ý' });
    release();

    expect(await within(dialog).findAllByText('6421 · Lương')).not.toHaveLength(0);
    expect(account).toHaveTextContent('6427');
    expect(within(dialog).getByRole('combobox', { name: 'Nhóm cha' })).toHaveTextContent('VP');
  });
});
