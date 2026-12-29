import { EApiErrorCode, EPermissionAction, EProjectStatus } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  dayInvalidText,
  expectDayRefused,
  makeProject,
  makeProjectFormOptions,
  renderFin02App,
  retypeDay,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IProject } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const ROUTE = '/catalogs/projects';
const DA01 = makeProject();
const DA02 = makeProject({
  id: 'a1b2c3d4-0000-4000-8000-000000000002',
  code: 'DA-2027-02',
  name: 'Kho dữ liệu nội bộ',
  customer: null,
  startDate: '2027-02-01',
  endDate: null,
});
const DA03 = makeProject({
  id: 'a1b2c3d4-0000-4000-8000-000000000003',
  code: 'DA-2027-03',
  name: 'Ứng dụng đặt lịch',
  status: EProjectStatus.Closed,
  startDate: '2026-09-01',
  isUsed: true,
});
const ROWS = [DA01, DA02, DA03];

const renderProjects = (rows: IProject[] = ROWS, actions = [View, Create, Update, Delete]) => {
  const db = { rows };
  server.use(
    http.get('*/api/backend/projects', () => HttpResponse.json(db.rows)),
    http.get('*/api/backend/projects/form-options', () =>
      HttpResponse.json(makeProjectFormOptions()),
    ),
  );
  return Object.assign(db, renderFin02App({ routes, route: ROUTE, actions }));
};

const rowOf = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });

/** The menu of a row (Figma 1481:48884): its button names the actions, a press opens them. */
const runRowAction = async (row: HTMLElement, action: string) => {
  await userEvent.click(within(row).getByRole('button'));
  await userEvent.click(await screen.findByRole('menuitem', { name: action }));
};

const codesShown = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent);

const choose = async (
  name: string | RegExp,
  option: string,
  scope: HTMLElement = document.body,
) => {
  await userEvent.click(within(scope).getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

const openAdd = async () => {
  await rowOf('DA-2027-01');
  await userEvent.click(screen.getByRole('button', { name: 'Thêm dự án' }));
  return screen.getByRole('dialog', { name: 'Thêm dự án' });
};

describe('Danh mục › Dự án (FIN-02 UC 4.15)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  describe('the list (bước 1)', () => {
    it('H01 shows the projects in progress, newest start first, an internal one as Nội bộ', async () => {
      renderProjects();

      const internal = await rowOf('DA-2027-02');
      expect(codesShown()).toEqual(['DA-2027-02', 'DA-2027-01']);
      expect(within(internal).getByText('Nội bộ')).toBeInTheDocument();
      expect(screen.getByRole('columnheader', { name: /Người quản lý/ })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Xuất ra Excel' })).not.toBeInTheDocument();
      // Figma 681:59966: the column of the buttons has no title.
      expect(screen.getAllByRole('columnheader').at(-1)).toHaveTextContent(/^$/);
    });

    it('E08 filters by status and customer, and searches without diacritics', async () => {
      renderProjects();
      await rowOf('DA-2027-01');

      await choose('Trạng thái', 'Đã đóng');
      expect(await rowOf('DA-2027-03')).toBeInTheDocument();
      expect(codesShown()).toEqual(['DA-2027-03']);

      await choose('Trạng thái', 'Tất cả');
      await choose('Khách hàng', 'Công ty CP An Phát');
      await waitFor(() => expect(codesShown()).toEqual(['DA-2027-01', 'DA-2027-03']));

      await userEvent.type(screen.getByRole('searchbox'), 'ung DUNG');
      await waitFor(() => expect(codesShown()).toEqual(['DA-2027-03']));
    });

    it('E09 says nothing matches, and that the company has no project', async () => {
      renderProjects();
      await rowOf('DA-2027-01');
      await userEvent.type(screen.getByRole('searchbox'), 'khong co');
      expect(await screen.findByText('Không tìm thấy dự án phù hợp')).toBeInTheDocument();
    });

    it('E09 names the company without a project', async () => {
      renderProjects([]);

      expect(
        await screen.findByText('Hoàn Long chưa có dự án. Bấm Thêm dự án để khai báo'),
      ).toBeInTheDocument();
    });

    it('E10 shows 50 rows a page and sorts by the column pressed', async () => {
      const many = Array.from({ length: 51 }, (_, index) =>
        makeProject({
          id: `p-${index}`,
          code: `DA-${String(index).padStart(2, '0')}`,
          startDate: `2027-01-${String((index % 28) + 1).padStart(2, '0')}`,
        }),
      );
      renderProjects(many);
      await screen.findByText('DA-00');

      expect(screen.getAllByRole('row')).toHaveLength(51);
      await userEvent.click(screen.getByRole('button', { name: 'Mã' }));
      expect(codesShown()[0]).toBe('DA-00');
      expect(codesShown()[1]).toBe('DA-01');
    });

    it('R43 shows no write button to whoever may only view', async () => {
      renderProjects(ROWS, [View]);

      await rowOf('DA-2027-01');
      expect(screen.queryByRole('button', { name: 'Thêm dự án' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Đóng dự án' })).not.toBeInTheDocument();
    });
  });

  describe('Thêm dự án (bước 2, 3)', () => {
    it('H02 adds the project, says so and selects its row', async () => {
      const db = renderProjects();
      const bodies: unknown[] = [];
      const added = makeProject({
        id: 'a1b2c3d4-0000-4000-8000-000000000004',
        code: 'DA-2027-04',
        name: 'Cổng thanh toán',
        startDate: '2027-04-01',
      });
      server.use(
        http.post('*/api/backend/projects', async ({ request }) => {
          bodies.push(await request.json());
          db.rows = [...ROWS, added];
          return HttpResponse.json(added, { status: 201 });
        }),
      );
      const dialog = await openAdd();

      expect(within(dialog).getByLabelText('Pháp nhân')).toHaveValue('Hoàn Long');
      await userEvent.type(within(dialog).getByLabelText(/Mã dự án/), 'DA-2027-04');
      await userEvent.type(within(dialog).getByLabelText(/Tên dự án/), 'Cổng thanh toán');
      await choose('Khách hàng', 'Công ty CP An Phát', dialog);
      await choose('Người quản lý dự án', 'Trưởng bộ phận phát triển', dialog);
      await userEvent.type(within(dialog).getByLabelText('Ngày bắt đầu'), '01042027');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(await screen.findByText('Đã thêm dự án DA-2027-04')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(await rowOf('DA-2027-04')).toHaveAttribute('aria-selected', 'true');
      expect(bodies).toEqual([
        {
          code: 'DA-2027-04',
          name: 'Cổng thanh toán',
          customerPartnerId: 'p-an-phat',
          managerUserId: 'u-dev',
          startDate: '2027-04-01',
          endDate: null,
        },
      ]);
    });

    it('R01 R02 3c names the missing field before sending', async () => {
      renderProjects();
      const dialog = await openAdd();

      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(
        await within(dialog).findByText('Chưa nhập Mã dự án. Hãy nhập Mã dự án'),
      ).toBeInTheDocument();
      expect(
        within(dialog).getByText('Chưa nhập Tên dự án. Hãy nhập Tên dự án'),
      ).toBeInTheDocument();
    });

    it('R06 drops a character typed outside the rule, marks a pasted one in red', async () => {
      renderProjects();
      const dialog = await openAdd();
      const code = within(dialog).getByLabelText(/Mã dự án/);

      await userEvent.type(code, 'DA#1 Ê');
      expect(code).toHaveValue('DA1');

      await userEvent.clear(code);
      await userEvent.click(code);
      await userEvent.paste('DA 2027/01');
      expect(code).toHaveValue('DA 2027/01');
      expect(code).toHaveAttribute('aria-invalid', 'true');
      expect(
        await within(dialog).findByText(
          'Mã dự án chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
        ),
      ).toBeInTheDocument();
    });

    it('R04 3a shows the refusal of the backend under the code', async () => {
      renderProjects();
      server.use(
        http.post('*/api/backend/projects', () =>
          refuse(EApiErrorCode.ProjectCodeTaken, ['DA-2027-01']),
        ),
      );
      const dialog = await openAdd();
      await userEvent.type(within(dialog).getByLabelText(/Mã dự án/), 'DA-2027-01');
      await userEvent.type(within(dialog).getByLabelText(/Tên dự án/), 'Trùng');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(
        await within(dialog).findByText(
          'Mã dự án DA-2027-01 đã có ở Hoàn Long. Hãy nhập mã dự án khác',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Mã dự án/)).toHaveAttribute('aria-invalid', 'true');
    });

    it('drops the refusal of the backend once its field is changed', async () => {
      renderProjects();
      server.use(
        http.post('*/api/backend/projects', () =>
          refuse(EApiErrorCode.ProjectCodeTaken, ['DA-2027-01']),
        ),
      );
      const dialog = await openAdd();
      await userEvent.type(within(dialog).getByLabelText(/Mã dự án/), 'DA-2027-01');
      await userEvent.type(within(dialog).getByLabelText(/Tên dự án/), 'Trùng');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
      const taken = 'Mã dự án DA-2027-01 đã có ở Hoàn Long. Hãy nhập mã dự án khác';
      expect(await within(dialog).findByText(taken)).toBeInTheDocument();

      await userEvent.type(within(dialog).getByLabelText(/Mã dự án/), '9');

      expect(within(dialog).queryByText(taken)).not.toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Mã dự án/)).not.toHaveAttribute('aria-invalid', 'true');
    });

    it('R48 keeps what was typed when the network fails', async () => {
      renderProjects();
      server.use(http.post('*/api/backend/projects', () => HttpResponse.error()));
      const dialog = await openAdd();
      await userEvent.type(within(dialog).getByLabelText(/Mã dự án/), 'DA-2027-09');
      await userEvent.type(within(dialog).getByLabelText(/Tên dự án/), 'Mất mạng');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(
        await within(dialog).findByText(
          'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
        ),
      ).toBeInTheDocument();
      expect(within(dialog).getByLabelText(/Mã dự án/)).toHaveValue('DA-2027-09');
    });

    it('E14 asks before leaving typed data, closes at once when nothing was typed', async () => {
      renderProjects();
      let dialog = await openAdd();
      await userEvent.type(within(dialog).getByLabelText(/Mã dự án/), 'DA');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));

      expect(await screen.findByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Ở lại' }));
      expect(within(dialog).getByLabelText(/Mã dự án/)).toHaveValue('DA');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      await userEvent.click(screen.getByRole('button', { name: 'Thêm dự án' }));
      dialog = screen.getByRole('dialog', { name: 'Thêm dự án' });
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });

  describe('Sửa (luồng sửa)', () => {
    it('H17 keeps a manager who left, shown with Đã nghỉ; the status is read only', async () => {
      const left = { id: 'u-left', fullName: 'Nguyễn Văn B', isResigned: true };
      const db = renderProjects([{ ...DA01, manager: left }]);
      const bodies: unknown[] = [];
      server.use(
        http.patch('*/api/backend/projects/:id', async ({ request }) => {
          bodies.push(await request.json());
          const saved = { ...DA01, manager: left, name: 'Tên mới' };
          db.rows = [saved];
          return HttpResponse.json(saved);
        }),
      );
      const row = await rowOf('DA-2027-01');
      await runRowAction(row, 'Sửa');
      const dialog = screen.getByRole('dialog', { name: 'Sửa dự án DA-2027-01' });

      expect(
        within(dialog).getByRole('combobox', { name: 'Người quản lý dự án' }),
      ).toHaveTextContent('Nguyễn Văn B (Đã nghỉ)');
      expect(within(dialog).getByLabelText('Trạng thái')).toHaveAttribute('readonly');
      const name = within(dialog).getByLabelText(/Tên dự án/);
      await userEvent.clear(name);
      await userEvent.type(name, 'Tên mới');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      expect(await screen.findByText('Đã lưu dự án DA-2027-01')).toBeInTheDocument();
      expect(bodies).toEqual([
        expect.objectContaining({ name: 'Tên mới', managerUserId: 'u-left' }),
      ]);
    });

    it('E57 keeps a customer the list no longer offers, and sends it with the rest', async () => {
      const former = { id: 'p-former', code: 'CU', name: 'Công ty Khách Cũ' };
      renderProjects([{ ...DA01, customer: former, isUsed: true }]);
      const bodies: unknown[] = [];
      server.use(
        http.patch('*/api/backend/projects/:id', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json({ ...DA01, customer: former, name: 'Tên mới' });
        }),
      );
      await runRowAction(await rowOf('DA-2027-01'), 'Sửa');
      const dialog = screen.getByRole('dialog', { name: 'Sửa dự án DA-2027-01' });
      expect(within(dialog).getByRole('combobox', { name: 'Khách hàng' })).toHaveTextContent(
        'Công ty Khách Cũ',
      );
      await userEvent.clear(within(dialog).getByLabelText(/Tên dự án/));
      await userEvent.type(within(dialog).getByLabelText(/Tên dự án/), 'Tên mới');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      await waitFor(() =>
        expect(bodies).toEqual([
          expect.objectContaining({ name: 'Tên mới', customerPartnerId: 'p-former' }),
        ]),
      );
    });

    it('H33, E94 takes the partner a merged customer became in the list, the filter and the form', async () => {
      // The backend answers the partner kept. It may be out of use, so the form does not offer it.
      const kept = { id: 'p-kept', code: 'KH0099', name: 'Công ty Giữ Lại' };
      renderProjects([{ ...DA01, customer: kept, isUsed: true }, DA02]);
      const bodies: unknown[] = [];
      server.use(
        http.patch('*/api/backend/projects/:id', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json({ ...DA01, customer: kept, name: 'Tên mới' });
        }),
      );
      expect(within(await rowOf('DA-2027-01')).getByText('Công ty Giữ Lại')).toBeInTheDocument();
      await choose('Khách hàng', 'Công ty Giữ Lại');
      await waitFor(() => expect(codesShown()).toEqual(['DA-2027-01']));

      await runRowAction(await rowOf('DA-2027-01'), 'Sửa');
      const dialog = screen.getByRole('dialog', { name: 'Sửa dự án DA-2027-01' });
      expect(within(dialog).getByRole('combobox', { name: 'Khách hàng' })).toHaveTextContent(
        'Công ty Giữ Lại',
      );
      await userEvent.type(within(dialog).getByLabelText(/Tên dự án/), ' 2');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      await waitFor(() =>
        expect(bodies).toEqual([expect.objectContaining({ customerPartnerId: 'p-kept' })]),
      );
    });

    it('R17 shows under the customer why a project with entries keeps one', async () => {
      renderProjects([{ ...DA01, isUsed: true }]);
      server.use(
        http.patch('*/api/backend/projects/:id', () =>
          refuse(EApiErrorCode.ProjectCustomerRequired, ['DA-2027-01']),
        ),
      );
      await runRowAction(await rowOf('DA-2027-01'), 'Sửa');
      const dialog = screen.getByRole('dialog', { name: 'Sửa dự án DA-2027-01' });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      const refusal = await within(dialog).findByText(
        'Dự án DA-2027-01 đã có bút toán nên không bỏ trống Khách hàng được. Hãy giữ khách hàng hoặc chọn khách hàng khác',
      );
      const customer = within(dialog).getByRole('combobox', { name: 'Khách hàng' });
      expect(refusal.closest('[data-invalid="true"]')).toContainElement(customer);
      expect(customer).toBeInvalid();
    });

    it('R61 marks the manager who can no longer be chosen', async () => {
      renderProjects([DA01]);
      server.use(
        http.patch('*/api/backend/projects/:id', () =>
          refuse(EApiErrorCode.ProjectManagerNotSelectable, []),
        ),
      );
      await runRowAction(await rowOf('DA-2027-01'), 'Sửa');
      const dialog = screen.getByRole('dialog', { name: 'Sửa dự án DA-2027-01' });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      await within(dialog).findByText(/^Người quản lý dự án đã chọn không còn chọn được/);
      expect(within(dialog).getByRole('combobox', { name: 'Người quản lý dự án' })).toBeInvalid();
    });

    it('E15 locks the code of a used project', async () => {
      renderProjects([{ ...DA01, isUsed: true }]);
      const row = await rowOf('DA-2027-01');
      await runRowAction(row, 'Sửa');

      const dialog = screen.getByRole('dialog', { name: 'Sửa dự án DA-2027-01' });
      expect(within(dialog).getByLabelText(/Mã dự án/)).toHaveAttribute('readonly');
    });
  });

  describe('a closed project (hạng mục con bước 4)', () => {
    it('H18 changes its name only', async () => {
      const bodies: unknown[] = [];
      renderProjects([{ ...DA03, isUsed: false }]);
      server.use(
        http.patch('*/api/backend/projects/:id', async ({ request }) => {
          bodies.push(await request.json());
          return HttpResponse.json({ ...DA03, name: 'Tên mới' });
        }),
      );
      await screen.findByText('Không tìm thấy dự án phù hợp');
      await choose('Trạng thái', 'Đã đóng');
      await runRowAction(await rowOf('DA-2027-03'), 'Sửa');

      const dialog = screen.getByRole('dialog', { name: 'Sửa dự án DA-2027-03' });
      ['Mã dự án', 'Khách hàng', 'Người quản lý dự án', 'Ngày bắt đầu', 'Ngày kết thúc'].forEach(
        (label) =>
          expect(within(dialog).getByLabelText(new RegExp(`^${label}`))).toHaveAttribute(
            'readonly',
          ),
      );
      const name = within(dialog).getByLabelText(/Tên dự án/);
      await userEvent.clear(name);
      await userEvent.type(name, 'Tên mới');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

      await waitFor(() =>
        expect(bodies).toEqual([
          expect.objectContaining({
            code: 'DA-2027-03',
            name: 'Tên mới',
            customerPartnerId: DA03.customer?.id,
            startDate: '2026-09-01',
          }),
        ]),
      );
    });
  });

  describe('Đóng dự án, Dùng lại, Xóa (bước 4, 5)', () => {
    it('H05 asks before closing, then says so and keeps the row selected', async () => {
      const db = renderProjects();
      server.use(
        http.post('*/api/backend/projects/:id/close', () => {
          const closed = { ...DA01, status: EProjectStatus.Closed };
          db.rows = [closed, DA02, DA03];
          return HttpResponse.json(closed);
        }),
      );
      const row = await rowOf('DA-2027-01');
      await runRowAction(row, 'Đóng dự án');

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('Đóng dự án DA-2027-01?')).toBeInTheDocument();
      expect(
        within(dialog).getByText('Chứng từ mới không chọn được dự án này'),
      ).toBeInTheDocument();
      expect(within(dialog).getByRole('button', { name: 'Không' })).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Đóng dự án' }));

      expect(await screen.findByText('Đã đóng dự án DA-2027-01')).toBeInTheDocument();
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      // QT-93 a: the filter follows the row, so it stays on screen, selected.
      expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveTextContent('Đã đóng');
      expect(await rowOf('DA-2027-01')).toHaveAttribute('aria-selected', 'true');
    });

    it('H06 Dùng lại asks nothing', async () => {
      const db = renderProjects();
      server.use(
        http.post('*/api/backend/projects/:id/reopen', () => {
          const back = { ...DA03, status: EProjectStatus.InProgress };
          db.rows = [DA01, DA02, back];
          return HttpResponse.json(back);
        }),
      );
      await rowOf('DA-2027-01');
      await choose('Trạng thái', 'Đã đóng');
      const row = await rowOf('DA-2027-03');

      await runRowAction(row, 'Dùng lại');

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(await screen.findByText('Đã dùng lại dự án DA-2027-03')).toBeInTheDocument();
      expect(await rowOf('DA-2027-03')).toHaveAttribute('aria-selected', 'true');
    });

    it('H07 asks with a red Xóa, then selects the row above', async () => {
      const db = renderProjects();
      server.use(
        http.delete('*/api/backend/projects/:id', () => {
          db.rows = [DA02, DA03];
          return new HttpResponse(null, { status: 204 });
        }),
      );
      const row = await rowOf('DA-2027-01');
      await runRowAction(row, 'Xóa');

      const dialog = await screen.findByRole('dialog');
      expect(within(dialog).getByText('Xóa dự án DA-2027-01?')).toBeInTheDocument();
      expect(within(dialog).getByText('Việc này không hoàn tác được')).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      expect(await screen.findByText('Đã xóa dự án DA-2027-01')).toBeInTheDocument();
      expect(await rowOf('DA-2027-02')).toHaveAttribute('aria-selected', 'true');
    });

    it('R13 5a tells why a used project was not deleted', async () => {
      renderProjects();
      server.use(
        http.delete('*/api/backend/projects/:id', () => refuse(EApiErrorCode.ProjectInUse)),
      );
      const row = await rowOf('DA-2027-01');
      await runRowAction(row, 'Xóa');
      await userEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', { name: 'Xóa' }),
      );

      const blocked = await screen.findByRole('dialog', { name: 'Chưa xóa được dự án DA-2027-01' });
      expect(
        within(blocked).getByText(
          'Dự án đã được dùng nên không xóa được. Hãy chuyển dự án sang Đã đóng',
        ),
      ).toBeInTheDocument();
      await userEvent.click(within(blocked).getByRole('button', { name: 'Đóng' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });

  describe('a project changed since it was read (FIN-01 mục 6 dòng 7, 12)', () => {
    const NEWER = '2027-01-05T03:05:00.000Z';
    const WHO = ['Trần Thị B', 'CHIEF_ACCOUNTANT', NEWER];

    it.each([
      ['R65', 'Sửa', 'Lưu', 'patch', ''],
      ['R67', 'Đóng dự án', 'Đóng dự án', 'post', '/close'],
      ['R68', 'Xóa', 'Xóa', 'delete', ''],
    ] as const)(
      '%s "%s" sends the version its dialog was opened on, though the list was read again',
      async (_id, action, confirm, method, suffix) => {
        const db = renderProjects();
        const versions: unknown[] = [];
        server.use(
          http[method](`*/api/backend/projects/:id${suffix}`, async ({ request }) => {
            versions.push(
              method === 'delete'
                ? new URL(request.url).searchParams.get('expectedUpdatedAt')
                : await request.json(),
            );
            return refuse(EApiErrorCode.RecordChanged, ['PROJECT', 'DA-2027-01', '', ...WHO]);
          }),
        );
        await runRowAction(await rowOf('DA-2027-01'), action);
        const dialog = await screen.findByRole('dialog');
        db.rows = [{ ...DA01, name: 'Tên của người khác', updatedAt: NEWER }, DA02, DA03];
        await act(async () => db.queryClient.invalidateQueries());
        await screen.findByText('Tên của người khác');

        await userEvent.click(within(dialog).getByRole('button', { name: confirm }));

        expect(
          await within(dialog).findByText(
            'Dự án DA-2027-01 đã được Trần Thị B, Kế toán trưởng, đổi lúc 10:05 05/01/2027. Hãy tải lại trang để xem bản mới nhất',
          ),
        ).toBeInTheDocument();
        expect(versions).toEqual([
          method === 'delete'
            ? DA01.updatedAt
            : expect.objectContaining({ expectedUpdatedAt: DA01.updatedAt }),
        ]);
      },
    );

    it('R70 "Dùng lại" sends the version of the row, and says someone else did it', async () => {
      renderProjects([DA03]);
      const bodies: unknown[] = [];
      server.use(
        http.post('*/api/backend/projects/:id/reopen', async ({ request }) => {
          bodies.push(await request.json());
          return refuse(EApiErrorCode.ProjectStatusChanged, ['DA-2027-03', 'IN_PROGRESS']);
        }),
      );
      await screen.findByText('Không tìm thấy dự án phù hợp');
      await choose('Trạng thái', 'Đã đóng');
      await runRowAction(await rowOf('DA-2027-03'), 'Dùng lại');

      expect(
        await screen.findByText('Việc này vừa được người khác làm. Hãy tải lại trang'),
      ).toBeInTheDocument();
      expect(bodies).toEqual([{ expectedUpdatedAt: DA03.updatedAt }]);
    });
  });

  describe('a date that does not exist (US-07, MSG-CHUNG-16)', () => {
    const DATED = makeProject({ startDate: '2027-01-04', endDate: '2027-06-30' });
    const START = 'Ngày bắt đầu';
    const END = 'Ngày kết thúc';
    const box = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
    const save = async () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    /** Every body a save sends; each is answered with the project as saved. */
    const recordSaves = () => {
      const bodies: unknown[] = [];
      const answer = async ({ request }: { request: Request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(DATED);
      };
      server.use(
        http.patch('*/api/backend/projects/:id', answer),
        http.put('*/api/backend/projects/:id', answer),
        http.post('*/api/backend/projects', answer),
      );
      return bodies;
    };
    const openEditDated = async (project = DATED) => {
      renderProjects([project]);
      await runRowAction(await rowOf(DATED.code), 'Sửa');
      await screen.findByRole('dialog');
      return recordSaves();
    };

    it.each([
      ['R52', END, '31/06/2027'],
      ['R54', START, '29/02/2027'],
    ])('%s editing "%s" to %s saves nothing', async (_id, label, text) => {
      const bodies = await openEditDated();
      await retypeDay(box(label), text);
      // US-02 E37: the box is red like on every other form, before "Lưu" too.
      expect(box(label)).toHaveAttribute('aria-invalid', 'true');
      await save();

      await expectDayRefused(box(label), label, text);
      expect(bodies).toEqual([]);
    });

    it('E29 a day pasted in another form is refused', async () => {
      const bodies = await openEditDated();
      await userEvent.clear(box(START));
      await userEvent.click(box(START));
      await userEvent.paste('2027-06-30');
      await save();

      await expectDayRefused(box(START), START, '20/27/0630');
      expect(bodies).toEqual([]);
    });

    it('R51, H26 adding a project with a wrong start adds none, with 29/02 of a leap year one', async () => {
      renderProjects();
      const bodies = recordSaves();
      const dialog = await openAdd();
      await userEvent.type(within(dialog).getByLabelText('Mã dự án'), 'DA-2027-09');
      await userEvent.type(within(dialog).getByLabelText('Tên dự án'), 'Kho');
      await retypeDay(box(START), '31/06/2027');
      await save();

      await expectDayRefused(box(START), START, '31/06/2027');
      expect(bodies).toEqual([]);

      await retypeDay(box(START), '29/02/2028');
      await save();
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ startDate: '2028-02-29' });
    });

    it('R53, E27 two wrong dates have two sentences, and each goes when its box is right', async () => {
      const bodies = await openEditDated();
      await retypeDay(box(START), '31/06/2027');
      await retypeDay(box(END), '31/04/2027');
      await save();

      await expectDayRefused(box(START), START, '31/06/2027');
      await expectDayRefused(box(END), END, '31/04/2027');
      expect(screen.getAllByRole('alert')).toHaveLength(2);

      await retypeDay(box(START), '30/06/2027');
      expect(screen.queryByText(dayInvalidText(START))).not.toBeInTheDocument();
      expect(box(START)).not.toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText(dayInvalidText(END))).toBeInTheDocument();
      expect(bodies).toEqual([]);
    });

    it('H27 a day picked in the calendar clears the sentence and is saved', async () => {
      // The day picked is today, which is after this start.
      const bodies = await openEditDated({ ...DATED, startDate: '2020-01-01' });
      await retypeDay(box(END), '31/06/2027');
      await save();
      await expectDayRefused(box(END), END, '31/06/2027');

      await userEvent.click(screen.getByRole('button', { name: 'Chọn ngày kết thúc' }));
      await userEvent.keyboard('{Enter}');
      expect(screen.queryByText(dayInvalidText(END))).not.toBeInTheDocument();
      expect(box(END)).not.toHaveAttribute('aria-invalid', 'true');
      expect(box(END).value).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
      await save();
      await waitFor(() => expect(bodies).toHaveLength(1));
    });

    it('H25, H26 empty boxes and 29/02 of a leap year are saved', async () => {
      const bodies = await openEditDated();
      await retypeDay(box(START), '');
      await retypeDay(box(END), '29/02/2028');
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ startDate: null, endDate: '2028-02-29' });
    });
  });
});
