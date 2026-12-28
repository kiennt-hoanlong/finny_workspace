import {
  EApiErrorCode,
  EExpenseItemMissing,
  EExpenseItemStatus,
  EExpenseNature,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  makeExpenseGroup,
  makeExpenseItem,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IExpenseItem } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const VP = makeExpenseGroup();
const WAITING = makeExpenseItem({
  status: EExpenseItemStatus.NotActivated,
  documents: [],
  missing: [EExpenseItemMissing.RequiredDocument],
});

const renderDetail = (item: IExpenseItem, actions = [View, Create, Update, Delete]) => {
  server.use(
    http.get('*/api/backend/expense-items', () => HttpResponse.json([VP, item])),
    http.get(`*/api/backend/expense-items/${item.id}`, () => HttpResponse.json(item)),
  );
  return renderFin02App({ routes, route: `/catalogs/expense-items/${item.id}`, actions });
};

describe('Hạng mục chi phí, trang của một hạng mục (Figma 673:155243)', () => {
  it('R25 shows each of the three conditions, present or missing', async () => {
    renderDetail(WAITING);

    const panel = (await screen.findByRole('heading', { name: 'Điều kiện kích hoạt' })).closest(
      'div',
    )?.parentElement as HTMLElement;
    const missing = within(panel).getByText('Ít nhất một hồ sơ bắt buộc').closest('li');
    expect(missing).toHaveTextContent('Còn thiếu');
    expect(within(panel).getByText('Căn cứ pháp lý').closest('li')).toHaveTextContent('Đã có');
    expect(screen.getByRole('button', { name: 'Kích hoạt' })).toBeInTheDocument();
  });

  it('4.9 kiểm thêm 1: whoever holds only Tạo sees no "Kích hoạt"', async () => {
    renderDetail(WAITING, [View, Create]);

    await screen.findByRole('heading', { name: 'Điều kiện kích hoạt' });
    expect(screen.queryByRole('button', { name: 'Kích hoạt' })).not.toBeInTheDocument();
  });

  it('4.9 kiểm thêm 2: CP-DUAN has no "Sửa", "Ngừng dùng", "Xóa"', async () => {
    renderDetail(
      makeExpenseItem({
        code: 'CP-DUAN',
        name: 'Chi phí cho dự án',
        nature: EExpenseNature.DirectService,
        isSystem: true,
      }),
    );

    await screen.findByRole('heading', { name: 'CP-DUAN Chi phí cho dự án' });
    ['Sửa', 'Ngừng dùng', 'Xóa'].forEach((name) => {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    });
    // M9 review round 2: an item Finny loads never goes through activation (QT-41 d).
    expect(screen.queryByRole('heading', { name: 'Điều kiện kích hoạt' })).not.toBeInTheDocument();
  });

  it('H11 a non deductible item names its reason and needs no document', async () => {
    renderDetail(makeExpenseItem({ isDeductible: false, documents: [] }));

    const panel = (await screen.findByRole('heading', { name: 'Điều kiện kích hoạt' })).closest(
      'div',
    )?.parentElement as HTMLElement;
    expect(within(panel).getByText('Lý do không được trừ')).toBeInTheDocument();
    expect(within(panel).queryByText('Ít nhất một hồ sơ bắt buộc')).not.toBeInTheDocument();
  });

  describe('"Hồ sơ" with no document (QT-41 b, d)', () => {
    const NONE = 'Chưa có hồ sơ nào.';

    it.each([
      ['H29 a group', makeExpenseGroup({ documents: [] })],
      ['H30 an item not deductible', makeExpenseItem({ isDeductible: false, documents: [] })],
      ['H31 LUONG', makeExpenseItem({ code: 'LUONG', isSystem: true, documents: [] })],
      ['H31 CP-DUAN', makeExpenseItem({ code: 'CP-DUAN', isSystem: true, documents: [] })],
    ])('%s is not asked for a required document', async (_name, item) => {
      renderDetail(item);

      expect(await screen.findByText(NONE)).toBeInTheDocument();
      expect(screen.queryByText(/cần ít nhất một hồ sơ bắt buộc/)).not.toBeInTheDocument();
    });

    it('E32 a deductible item is asked for one', async () => {
      renderDetail(WAITING);

      expect(
        await screen.findByText(
          `${NONE} Hạng mục cần ít nhất một hồ sơ bắt buộc mới kích hoạt được.`,
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Thêm hồ sơ' })).toBeInTheDocument();
    });
  });

  it('E30 marks the missing reason of an item not deductible', async () => {
    renderDetail(
      makeExpenseItem({
        code: 'VP-KHONGHD',
        status: EExpenseItemStatus.NotActivated,
        isDeductible: false,
        deductionCondition: null,
        documents: [],
        missing: [EExpenseItemMissing.NonDeductibleReason],
      }),
    );

    const panel = (await screen.findByRole('heading', { name: 'Điều kiện kích hoạt' })).closest(
      'div',
    )?.parentElement as HTMLElement;
    expect(
      within(panel)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual(['Căn cứ pháp lýĐã có', 'Lý do không được trừCòn thiếu']);
  });

  it('Figma 673:155243: a refused activation stays on the page', async () => {
    renderDetail(WAITING);
    server.use(
      http.post('*/api/backend/expense-items/:id/activate', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.ExpenseItemActivationIncomplete,
            message: 'refused',
            mentions: ['VP-THUE', EExpenseItemMissing.RequiredDocument],
          },
          { status: 409 },
        ),
      ),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Kích hoạt' }));

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('Chưa kích hoạt được hạng mục VP-THUE');
    expect(callout).toHaveTextContent('Còn thiếu hồ sơ bắt buộc. Hãy bổ sung rồi kích hoạt lại');
  });

  it('Figma 673:155409: "Thêm hồ sơ" opens "Sửa" with an empty document row', async () => {
    stubModalDialogs();
    renderDetail(WAITING);
    server.use(http.get('*/api/backend/accounts', () => HttpResponse.json([])));

    await userEvent.click(await screen.findByRole('button', { name: 'Thêm hồ sơ' }));

    const dialog = screen.getByRole('dialog', { name: 'Sửa hạng mục VP-THUE' });
    expect(within(dialog).getByRole('textbox', { name: 'Tên hồ sơ' })).toHaveValue('');
  });

  it('E29 QT-93 a: "Ngừng dùng" goes back to the tree, filtered on the new status, with the row', async () => {
    stubModalDialogs();
    const active = makeExpenseItem();
    const { router } = renderDetail(active);
    server.use(
      http.post('*/api/backend/expense-items/:id/deactivate', () =>
        HttpResponse.json({ ...active, status: EExpenseItemStatus.Inactive }),
      ),
    );

    await userEvent.click(await screen.findByRole('button', { name: 'Ngừng dùng' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ngừng dùng' }),
    );

    expect(await screen.findByText('Đã ngừng dùng hạng mục VP-THUE')).toBeInTheDocument();
    expect(router.state.location).toMatchObject({
      pathname: '/catalogs/expense-items',
      search: `?status=INACTIVE&item=${active.id}`,
    });
  });

  it.each([
    ['H33 "Sửa"', 'Sửa', 'Tên hạng mục', 'Thuê kho cũ'],
    ['H34 "Thêm hồ sơ"', 'Thêm hồ sơ', 'Tên hồ sơ', 'Biên bản bàn giao'],
  ])('%s of a stopped item goes back to the tree on Ngừng dùng', async (_id, open, field, text) => {
    stubModalDialogs();
    const stopped = makeExpenseItem({ status: EExpenseItemStatus.Inactive, documents: [] });
    const { router } = renderDetail(stopped);
    // Saved, the form holds nothing unsaved any more: the way to the tree is not held even for a turn.
    const held = vi.fn();
    router.subscribe(({ blockers }) => {
      if ([...blockers.values()].some(({ state }) => state === 'blocked')) held();
    });
    server.use(
      http.get('*/api/backend/accounts', () => HttpResponse.json([])),
      http.patch('*/api/backend/expense-items/:id', () => HttpResponse.json(stopped)),
    );

    await userEvent.click(await screen.findByRole('button', { name: open }));
    const dialog = screen.getByRole('dialog', { name: 'Sửa hạng mục VP-THUE' });
    const box = within(dialog)
      .getAllByRole('textbox', { name: new RegExp(`^${field}`) })
      .at(-1) as HTMLElement;
    await userEvent.clear(box);
    await userEvent.type(box, text);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Đã lưu hạng mục VP-THUE')).toBeInTheDocument();
    await waitFor(() =>
      expect(router.state.location).toMatchObject({
        pathname: '/catalogs/expense-items',
        search: `?status=INACTIVE&item=${stopped.id}`,
      }),
    );
    expect(held).not.toHaveBeenCalled();
  });

  it('US-06 E44 "Xóa" goes back to the tree though the item is gone before the tree is read', async () => {
    stubModalDialogs();
    const { router } = renderDetail(WAITING);
    const remove = await screen.findByRole('button', { name: 'Xóa' });
    server.use(
      http.delete('*/api/backend/expense-items/:id', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/backend/expense-items/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.NotFound, message: 'gone' }, { status: 404 }),
      ),
      http.get('*/api/backend/expense-items', async () => {
        await delay(100);
        return HttpResponse.json([VP]);
      }),
    );

    await userEvent.click(remove);
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa' }),
    );

    expect(await screen.findByText('Đã xóa hạng mục VP-THUE')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/expense-items'));
    expect(await screen.findByRole('link', { name: VP.code })).toBeInTheDocument();
  });
});
