import {
  EApiErrorCode,
  ECatalogStatus,
  EExpenseItemStatus,
  EPermissionAction,
  EProjectStatus,
} from '@finny/shared';
import { QueryObserver } from '@tanstack/react-query';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { projectListOptions } from '@/features/project';
import {
  makeCostType,
  makeProjectDetail,
  makeProjectFormOptions,
  makeSubItem,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IProjectDetail } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const GD = makeSubItem();
const LT = makeSubItem({ id: 's-lt', code: 'LT', name: 'Lập trình', isUsed: true });
const KT = makeSubItem({
  id: 's-kt',
  code: 'KT',
  name: 'Kiểm thử',
  status: ECatalogStatus.Inactive,
});
const TB = makeSubItem({
  id: 's-tb',
  code: 'TB',
  name: 'Thiết bị mạng',
  costType: makeCostType({
    id: 'e-tb-mua',
    code: 'TB-MUA',
    name: 'Thiết bị mua ngoài',
    status: EExpenseItemStatus.Inactive,
  }),
});
const DA01 = makeProjectDetail({ subItems: [GD, LT, KT, TB] });
const ROUTE = `/catalogs/projects/${DA01.id}`;

const renderProject = (
  project: IProjectDetail = DA01,
  actions = [View, Create, Update, Delete],
  history: string[] = [],
) => {
  const db = { project };
  server.use(
    http.get('*/api/backend/projects/form-options', () =>
      HttpResponse.json(makeProjectFormOptions()),
    ),
    http.get('*/api/backend/projects/:id', () => HttpResponse.json(db.project)),
  );
  return Object.assign(db, renderFin02App({ routes, route: ROUTE, actions, history }));
};

const subItemRow = async (code: string) =>
  within(await screen.findByRole('region', { name: 'Hạng mục con' })).findByRole('row', {
    name: new RegExp(`^${code} `),
  });

/** The menu of a row (Figma 1481:48884): its button names the actions, a press opens them. */
const runRowAction = async (row: HTMLElement, action: string) => {
  await userEvent.click(within(row).getByRole('button'));
  await userEvent.click(await screen.findByRole('menuitem', { name: action }));
};

const choose = async (name: string | RegExp, option: string, scope: HTMLElement) => {
  await userEvent.click(within(scope).getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

const openAddSubItem = async () => {
  await subItemRow('GD');
  await userEvent.click(screen.getByRole('button', { name: 'Thêm hạng mục con' }));
  return screen.getByRole('dialog', { name: 'Thêm hạng mục con' });
};

describe('Trang dự án và hạng mục con (FIN-02 UC 4.15)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('shows the project and the buttons of each sub item by its state', async () => {
    renderProject();

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'DA-2027-01 Xây dựng cổng thông tin khách hàng An Phát',
      }),
    ).toBeInTheDocument();
    const buttonsOf = async (code: string) =>
      within(await subItemRow(code))
        .queryAllByRole('button')
        .map((button) => button.textContent);
    expect(await buttonsOf('GD')).toEqual(['Sửa · Xóa']);
    expect(await buttonsOf('LT')).toEqual(['Sửa · Ngừng dùng']);
    // QT-93 g: a stopped sub item is still edited.
    expect(await buttonsOf('KT')).toEqual(['Sửa · Dùng lại']);
    // Figma 1481:76484: the columns of the buttons have no title.
    screen.getAllByRole('table').forEach((table) => {
      expect(within(table).getAllByRole('columnheader').at(-1)).toHaveTextContent(/^$/);
    });
  });

  it('H19 1g marks a sub item whose cost type stopped', async () => {
    renderProject();

    expect(
      within(await subItemRow('TB')).getByText('Loại chi phí đã ngừng dùng'),
    ).toBeInTheDocument();
    expect(within(await subItemRow('GD')).queryByText('Loại chi phí đã ngừng dùng')).toBeNull();
  });

  it('E23 edits only the name of a sub item of a closed project, and never restarts it', async () => {
    renderProject({ ...DA01, status: EProjectStatus.Closed });

    const labelOf = async (code: string) =>
      within(await subItemRow(code)).getByRole('button').textContent;
    expect(await labelOf('GD')).toBe('Sửa · Xóa');
    expect(await labelOf('LT')).toBe('Sửa · Ngừng dùng');
    expect(await labelOf('KT')).toBe('Sửa');
    expect(screen.queryByRole('button', { name: 'Thêm hạng mục con' })).not.toBeInTheDocument();

    await runRowAction(await subItemRow('GD'), 'Sửa');
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText(/Mã hạng mục con/)).toHaveAttribute('readonly');
    expect(within(dialog).getByLabelText(/Loại chi phí/)).toHaveAttribute('readonly');
    expect(within(dialog).getByLabelText(/Tên hạng mục con/)).not.toHaveAttribute('readonly');
  });

  it('H22 says a project has no sub item yet, and how to add one when it can', async () => {
    renderProject({ ...DA01, subItems: [] });

    expect(
      await screen.findByText(
        'Dự án DA-2027-01 chưa có hạng mục con. Bấm Thêm hạng mục con để khai báo',
      ),
    ).toBeInTheDocument();
  });

  it('H22 leaves the button out of the sentence on an internal project', async () => {
    renderProject({ ...DA01, customer: null, subItems: [] });

    expect(await screen.findByText('Dự án DA-2027-01 chưa có hạng mục con')).toBeInTheDocument();
  });

  it('H03 has no Thêm hạng mục con on an internal project (1d)', async () => {
    renderProject({ ...DA01, customer: null });

    await subItemRow('GD');
    expect(screen.queryByRole('button', { name: 'Thêm hạng mục con' })).not.toBeInTheDocument();
  });

  it('H08 H09 adds a sub item, the read-only fields from CP-DUAN and the cost type', async () => {
    const db = renderProject();
    const bodies: unknown[] = [];
    const added = makeSubItem({ id: 's-tk', code: 'TK', name: 'Thiết kế logo' });
    server.use(
      http.post('*/api/backend/projects/:id/sub-items', async ({ request }) => {
        bodies.push(await request.json());
        db.project = { ...DA01, subItems: [...DA01.subItems, added] };
        return HttpResponse.json(added, { status: 201 });
      }),
    );
    const dialog = await openAddSubItem();

    expect(within(dialog).getByLabelText('Dự án')).toHaveValue(
      'DA-2027-01 Xây dựng cổng thông tin khách hàng An Phát',
    );
    expect(within(dialog).getByLabelText('Hạng mục')).toHaveValue('CP-DUAN Chi phí cho dự án');
    expect(within(dialog).getByLabelText('Tính chất chi phí')).toHaveValue('Trực tiếp dịch vụ');
    expect(within(dialog).getByLabelText('Tài khoản chi phí gợi ý')).toHaveValue(
      '154 - Chi phí sản xuất, kinh doanh dở dang',
    );
    expect(within(dialog).getByLabelText('Hồ sơ bắt buộc')).toHaveValue('');
    expect(
      within(dialog).getByLabelText('Được trừ khi tính thuế thu nhập doanh nghiệp'),
    ).toHaveValue('');

    await choose(/Loại chi phí/, 'CT-PHI Chi phí tiếp khách', dialog);
    expect(
      within(dialog).getByLabelText('Được trừ khi tính thuế thu nhập doanh nghiệp'),
    ).toHaveValue('Không được trừ: Không có hóa đơn hợp lệ');

    await choose(/Loại chi phí/, 'DV-NGOAI Dịch vụ thuê ngoài', dialog);
    expect(within(dialog).getByLabelText('Hồ sơ bắt buộc')).toHaveValue('Hợp đồng');
    await userEvent.type(within(dialog).getByLabelText(/Mã hạng mục con/), 'TK');
    await userEvent.type(within(dialog).getByLabelText(/Tên hạng mục con/), 'Thiết kế logo');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Đã thêm hạng mục con Thiết kế logo vào dự án DA-2027-01'),
    ).toBeInTheDocument();
    expect(bodies).toEqual([{ code: 'TK', name: 'Thiết kế logo', costTypeId: 'e-dv-ngoai' }]);
    expect(await subItemRow('TK')).toHaveAttribute('aria-selected', 'true');
  });

  it('R22 one "Lưu" names the code, the name and the cost type at once', async () => {
    renderProject();
    const dialog = await openAddSubItem();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findByText(/^Chưa nhập Mã hạng mục con/)).toBeInTheDocument();
    expect(within(dialog).getByText(/^Chưa nhập Tên hạng mục con/)).toBeInTheDocument();
    expect(within(dialog).getByText(/^Chưa chọn Loại chi phí/)).toBeInTheDocument();
    expect(within(dialog).getByRole('combobox', { name: /Loại chi phí/ })).toBeInvalid();
  });

  it('R22 1e asks for the cost type; R15 1a shows the refusal under the code', async () => {
    renderProject();
    server.use(
      http.post('*/api/backend/projects/:id/sub-items', () =>
        HttpResponse.json(
          { code: EApiErrorCode.ProjectSubItemCodeTaken, message: 'x', mentions: ['DA-2027-01'] },
          { status: 409 },
        ),
      ),
    );
    const dialog = await openAddSubItem();
    await userEvent.type(within(dialog).getByLabelText(/Mã hạng mục con/), 'GD');
    await userEvent.type(within(dialog).getByLabelText(/Tên hạng mục con/), 'Khác');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText('Chưa chọn Loại chi phí. Hãy chọn Loại chi phí'),
    ).toBeInTheDocument();
    await choose(/Loại chi phí/, 'DV-NGOAI Dịch vụ thuê ngoài', dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(
      await within(dialog).findByText(
        'Mã hạng mục con đã tồn tại trong dự án DA-2027-01. Hãy nhập mã khác',
      ),
    ).toBeInTheDocument();
  });

  it('E16 H19 edits a used sub item: code locked, the stopped cost type kept', async () => {
    const bodies: unknown[] = [];
    renderProject({ ...DA01, subItems: [{ ...TB, isUsed: true }] });
    server.use(
      http.patch('*/api/backend/projects/:id/sub-items/:subItemId', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ ...TB, name: 'Thiết bị mạng mới' });
      }),
    );
    await runRowAction(await subItemRow('TB'), 'Sửa');
    const dialog = screen.getByRole('dialog', { name: 'Sửa hạng mục con Thiết bị mạng' });

    expect(within(dialog).getByLabelText(/Mã hạng mục con/)).toHaveAttribute('readonly');
    expect(within(dialog).getByRole('combobox', { name: /Loại chi phí/ })).toHaveTextContent(
      'TB-MUA Thiết bị mua ngoài',
    );
    const name = within(dialog).getByLabelText(/Tên hạng mục con/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Thiết bị mạng mới');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Đã lưu hạng mục con Thiết bị mạng mới')).toBeInTheDocument();
    expect(bodies).toEqual([
      {
        code: 'TB',
        name: 'Thiết bị mạng mới',
        costTypeId: 'e-tb-mua',
        expectedUpdatedAt: TB.updatedAt,
      },
    ]);
  });

  it('H11 asks before stopping a used sub item', async () => {
    renderProject();
    server.use(
      http.post('*/api/backend/projects/:id/sub-items/:subItemId/deactivate', () =>
        HttpResponse.json({ ...LT, status: ECatalogStatus.Inactive }),
      ),
    );
    await runRowAction(await subItemRow('LT'), 'Ngừng dùng');

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Ngừng dùng hạng mục con Lập trình?')).toBeInTheDocument();
    expect(
      within(dialog).getByText('Chứng từ mới không chọn được hạng mục con này'),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

    expect(await screen.findByText('Đã ngừng dùng hạng mục con Lập trình')).toBeInTheDocument();
  });

  it('H12 asks with a red Xóa before deleting an unused sub item', async () => {
    renderProject();
    server.use(
      http.delete(
        '*/api/backend/projects/:id/sub-items/:subItemId',
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    await runRowAction(await subItemRow('GD'), 'Xóa');

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Xóa hạng mục con Thiết kế giao diện?')).toBeInTheDocument();
    expect(within(dialog).getByText('Việc này không hoàn tác được')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText('Đã xóa hạng mục con Thiết kế giao diện')).toBeInTheDocument();
  });

  it('H07 deleting the project from its page does not read the deleted project again', async () => {
    renderProject();
    let reads = 0;
    server.use(
      http.get('*/api/backend/projects/:id', () => {
        reads += 1;
        return HttpResponse.json(DA01);
      }),
      http.get('*/api/backend/projects', () => HttpResponse.json([])),
      http.delete('*/api/backend/projects/:id', () => new HttpResponse(null, { status: 204 })),
    );
    const info = await screen.findByRole('region', { name: 'Thông tin dự án' });
    reads = 0;
    await runRowAction(info, 'Xóa');
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa' }),
    );

    expect(await screen.findByText('Đã xóa dự án DA-2027-01')).toBeInTheDocument();
    expect(reads).toBe(0);
  });

  it('US-07 E36 goes back to the list though the project is gone before the list is read', async () => {
    const { router, queryClient } = renderProject();
    const info = await screen.findByRole('region', { name: 'Thông tin dự án' });
    server.use(
      http.delete('*/api/backend/projects/:id', () => new HttpResponse(null, { status: 204 })),
      http.get('*/api/backend/projects/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.NotFound, message: 'gone' }, { status: 404 }),
      ),
      http.get('*/api/backend/projects', async () => {
        await delay(100);
        return HttpResponse.json([]);
      }),
    );
    // Something on screen lists the projects too: it is read again, and answers last.
    onTestFinished(new QueryObserver(queryClient, projectListOptions()).subscribe(() => undefined));
    await runRowAction(info, 'Xóa');
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa' }),
    );

    expect(await screen.findByText('Đã xóa dự án DA-2027-01')).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/projects'));
  });

  it('H04 saving the project from its page stays on the page', async () => {
    const db = renderProject();
    server.use(
      http.patch('*/api/backend/projects/:id', () => {
        db.project = { ...DA01, name: 'Cổng mới' };
        return HttpResponse.json(db.project);
      }),
    );
    const info = await screen.findByRole('region', { name: 'Thông tin dự án' });
    await runRowAction(info, 'Sửa');
    const dialog = await screen.findByRole('dialog');
    const name = within(dialog).getByLabelText(/Tên dự án/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Cổng mới');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByText('Đã lưu dự án DA-2027-01')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'DA-2027-01 Cổng mới' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['R71', 'GD', 'Sửa', 'Lưu', 'patch', ''],
    ['R74', 'LT', 'Ngừng dùng', 'Ngừng dùng', 'post', '/deactivate'],
    ['R75', 'GD', 'Xóa', 'Xóa', 'delete', ''],
  ] as const)(
    '%s a sub item %s: "%s" sends the version its dialog was opened on (FIN-01 mục 6 dòng 7)',
    async (_id, code, action, confirm, method, suffix) => {
      const db = renderProject();
      const versions: unknown[] = [];
      const newer = '2027-01-06T03:05:00.000Z';
      server.use(
        http[method](
          `*/api/backend/projects/:id/sub-items/:subItemId${suffix}`,
          async ({ request }) => {
            versions.push(
              method === 'delete'
                ? new URL(request.url).searchParams.get('expectedUpdatedAt')
                : await request.json(),
            );
            const mentions = ['PROJECT_SUB_ITEM', code, '', 'Trần Thị B', '', newer];
            return HttpResponse.json(
              { code: EApiErrorCode.RecordRemoved, message: 'refused', mentions },
              { status: 409 },
            );
          },
        ),
      );
      await runRowAction(await subItemRow(code), action);
      const dialog = await screen.findByRole('dialog');
      db.project = {
        ...DA01,
        subItems: [GD, LT].map((item) => ({
          ...item,
          name: `${item.name} của người khác`,
          updatedAt: newer,
        })),
      };
      await act(async () => db.queryClient.invalidateQueries());
      await screen.findByText('Lập trình của người khác');

      await userEvent.click(within(dialog).getByRole('button', { name: confirm }));

      expect(
        await within(dialog).findByText(
          `Hạng mục ${code} đã được Trần Thị B xóa lúc 10:05 06/01/2027. Hãy tải lại trang`,
        ),
      ).toBeInTheDocument();
      expect(versions).toEqual([
        method === 'delete'
          ? GD.updatedAt
          : expect.objectContaining({ expectedUpdatedAt: GD.updatedAt }),
      ]);
    },
  );

  it('E42 a project deleted since is told on "Sửa" and "Xóa", and nobody is moved', async () => {
    const db = renderProject(DA01, undefined, ['/catalogs/projects']);
    const WHO = ['Trần Thị B', 'CHIEF_ACCOUNTANT', '2027-01-06T03:05:00.000Z'];
    const mentions = ['PROJECT', DA01.code, '', ...WHO];
    const answer = () =>
      HttpResponse.json(
        { code: EApiErrorCode.RecordRemoved, message: 'refused', mentions },
        { status: 409 },
      );
    server.use(
      http.patch('*/api/backend/projects/:id', answer),
      http.delete('*/api/backend/projects/:id', answer),
      http.get('*/api/backend/projects', () => HttpResponse.json([])),
    );
    const told =
      'Dự án DA-2027-01 đã được Trần Thị B, Kế toán trưởng, xóa lúc 10:05 06/01/2027. Hãy tải lại trang';

    await runRowAction(await screen.findByRole('region', { name: 'Thông tin dự án' }), 'Sửa');
    const form = await screen.findByRole('dialog');
    await userEvent.type(within(form).getByLabelText(/Tên dự án/), ' mới');
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));
    expect(await within(form).findByText(told)).toBeInTheDocument();
    expect(within(form).getByLabelText(/Tên dự án/)).toHaveValue(`${DA01.name} mới`);
    await userEvent.click(within(form).getByRole('button', { name: 'Hủy' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));

    await runRowAction(screen.getByRole('region', { name: 'Thông tin dự án' }), 'Xóa');
    const question = await screen.findByRole('dialog');
    await userEvent.click(within(question).getByRole('button', { name: 'Xóa' }));
    expect(await within(question).findByText(told)).toBeInTheDocument();
    expect(db.router.state.location.pathname).toBe(ROUTE);

    // Loaded again: the project is gone, and Back leads to a list without it.
    cleanup();
    const again = renderProject(DA01, undefined, ['/catalogs/projects']);
    server.use(
      http.get('*/api/backend/projects/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.NotFound, message: 'gone' }, { status: 404 }),
      ),
    );
    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
    await act(async () => again.router.navigate(-1));
    expect(await screen.findByRole('heading', { level: 1, name: 'Dự án' })).toBeInTheDocument();
    expect(screen.queryByText(/DA-2027-01/)).not.toBeInTheDocument();
  });

  it('H13 Dùng lại a sub item asks nothing', async () => {
    renderProject();
    const bodies: unknown[] = [];
    server.use(
      http.post(
        '*/api/backend/projects/:id/sub-items/:subItemId/reactivate',
        async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json({ ...KT, status: ECatalogStatus.Active });
        },
      ),
    );
    await runRowAction(await subItemRow('KT'), 'Dùng lại');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('Đã dùng lại hạng mục con Kiểm thử')).toBeInTheDocument();
    expect(bodies).toEqual([{ expectedUpdatedAt: KT.updatedAt }]);
  });

  it('R45 shows Thêm hạng mục con but no other button to whoever may only create', async () => {
    renderProject(DA01, [View, Create]);

    await subItemRow('GD');
    expect(screen.getByRole('button', { name: 'Thêm hạng mục con' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Sửa/ })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('button', { name: /Đóng dự án/ })).not.toBeInTheDocument();
  });
});
