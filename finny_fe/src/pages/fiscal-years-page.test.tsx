import { EApiErrorCode, ELockStatus, EPermissionAction } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  findToast,
  hoanLongFixture,
  makeFiscalYear,
  renderFiscalYearApp,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IFiscalYearView } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const Y2025 = makeFiscalYear();
const Y2026 = makeFiscalYear({
  id: 'y-2026',
  year: 2026,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  lockedPeriodCount: 0,
  isFirstYear: false,
  firstPeriodStart: null,
  updatedAt: '2026-12-17T01:00:00.000Z',
});
const Y2024 = makeFiscalYear({
  id: 'y-2024',
  year: 2024,
  startDate: '2024-01-01',
  endDate: '2024-12-31',
  status: ELockStatus.Locked,
  lockedPeriodCount: 12,
});
/** Newest first, as the backend sends them. */
const YEARS = [Y2026, Y2025, Y2024];

const renderYears = (options: Partial<Parameters<typeof renderFiscalYearApp>[0]> = {}) =>
  renderFiscalYearApp({ routes, years: YEARS, ...options });

const rowOf = async (year: number) => screen.findByRole('row', { name: new RegExp(`^${year} `) });

const yearsShown = (): (string | undefined)[] =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0]?.textContent);

/** Answers the delete of `id` with 204 and takes the year off the list, or with `refusal`. */
const answerDelete = (db: { years: IFiscalYearView[] }, refusal?: Record<string, unknown>) => {
  const requests: string[] = [];
  server.use(
    http.delete('*/api/backend/fiscal-years/:id', ({ request, params }) => {
      requests.push(new URL(request.url).search);
      if (refusal) return HttpResponse.json(refusal, { status: 409 });
      Object.assign(db, { years: db.years.filter(({ id }) => id !== params.id) });
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return requests;
};

describe('Danh mục › Năm và kỳ (FIN-02 UC 4.3): the list of years', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  describe('reading', () => {
    it('H01 shows the empty state and the way to open a year', async () => {
      renderYears({ years: [] });

      expect(await screen.findByText('Chưa có năm tài chính')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Mở năm tài chính' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1, name: 'Năm và kỳ' })).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Danh mục' })).toHaveAttribute('href', '/catalogs');
    });

    it('H01 tells whoever may open a year how to start (Figma 752:26010)', async () => {
      renderYears({ years: [] });

      expect(
        await screen.findByText('Bấm Mở năm tài chính để bắt đầu dùng Finny.'),
      ).toBeInTheDocument();
    });

    it('H01 shows only the title of the empty state to whoever may only view', async () => {
      renderYears({ years: [], actions: [View] });

      expect(await screen.findByText('Chưa có năm tài chính')).toBeInTheDocument();
      expect(
        screen.queryByText('Bấm Mở năm tài chính để bắt đầu dùng Finny.'),
      ).not.toBeInTheDocument();
    });

    it('H01 leaves the hint out at an inactive company, which has no button to press', async () => {
      renderYears({ years: [], company: { ...hoanLongFixture, isActive: false } });

      expect(await screen.findByText('Chưa có năm tài chính')).toBeInTheDocument();
      expect(
        screen.queryByText('Bấm Mở năm tài chính để bắt đầu dùng Finny.'),
      ).not.toBeInTheDocument();
    });

    it('H04 lists the years newest first, each with its seven columns', async () => {
      renderYears();

      const row = await rowOf(2025);

      expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
        'Năm',
        'Ngày bắt đầu',
        'Ngày kết thúc',
        'Chế độ kế toán của version gốc',
        'Chế độ kế toán của version MISA',
        'Trạng thái',
        'Số kỳ đã khóa',
        'Thao tác',
      ]);
      expect(
        within(row)
          .getAllByRole('cell')
          .slice(0, 7)
          .map((cell) => cell.textContent),
      ).toEqual([
        '2025',
        '01/01/2025',
        '31/12/2025',
        'Thông tư 99 (số liệu nhập bù, quy đổi từ Thông tư 133)',
        'Thông tư 99',
        'Đang mở',
        '6/12',
      ]);
      expect(yearsShown()).toEqual(['2026', '2025', '2024']);
      expect(await rowOf(2026)).toHaveTextContent('0/12');
    });

    it('H04 names the working company beside the title', async () => {
      renderYears();

      await rowOf(2025);

      expect(screen.getByRole('heading', { level: 1 }).parentElement).toHaveTextContent(
        'Hoàn Long',
      );
    });

    it('H04 filters by status, "Tất cả" to start with', async () => {
      const { db } = renderYears();
      await rowOf(2025);
      const filter = screen.getByRole('combobox', { name: 'Trạng thái' });
      expect(filter).toHaveTextContent('Tất cả');

      await userEvent.click(filter);
      await userEvent.click(await screen.findByRole('option', { name: 'Đã khóa' }));

      await waitFor(() => expect(yearsShown()).toEqual(['2024']));
      expect(db.listRequests).toEqual(['', '?status=LOCKED']);
    });

    it('H04 the filter "Đang mở" leaves the open years', async () => {
      renderYears();
      await rowOf(2025);

      await userEvent.click(screen.getByRole('combobox', { name: 'Trạng thái' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Đang mở' }));

      await waitFor(() => expect(yearsShown()).toEqual(['2026', '2025']));
    });

    it('says so when the filter leaves no year', async () => {
      renderYears({ years: [Y2026], route: '/catalogs/fiscal-years?status=LOCKED' });

      expect(
        await screen.findByText('Không tìm thấy năm tài chính phù hợp. Hãy đổi bộ lọc'),
      ).toBeInTheDocument();
    });

    it('H04 a press on a row opens the periods of that year', async () => {
      const { router } = renderYears();

      await userEvent.click(await rowOf(2026));

      expect(
        await screen.findByRole('heading', { name: 'Danh sách kỳ của năm tài chính 2026' }),
      ).toBeInTheDocument();
      expect(router.state.location.pathname).toBe('/catalogs/fiscal-years/y-2026');
    });

    it('H10 marks a year whose issue date has no file "Thiếu tệp"', async () => {
      renderYears({ years: [Y2026, { ...Y2025, fsIssuedOn: '2026-03-20' }] });

      expect(within(await rowOf(2025)).getByText('Thiếu tệp')).toBeInTheDocument();
      expect(within(await rowOf(2026)).queryByText('Thiếu tệp')).not.toBeInTheDocument();
    });

    it.each([
      ['H29 the requester', true, ['Sửa', 'Rút đề nghị', 'Xóa']],
      ['E65 someone else', false, ['Sửa', 'Xóa']],
    ])(
      '%s sees "Sửa" and "Xóa" dimmed while a change of the issue date waits',
      async (_who, canWithdraw, names) => {
        renderYears({
          years: [
            {
              ...Y2025,
              pendingStatementsChange: {
                requestId: 'r-fs',
                fsIssuedOn: '2026-04-05',
                fsFile: null,
                requesterName: 'Trần Thị Hạnh',
                canWithdraw,
              },
            },
          ],
        });
        const row = await rowOf(2025);

        expect(
          within(row)
            .getAllByRole('button')
            .map((button) => button.textContent),
        ).toEqual(names);
        const held = ['Sửa', 'Xóa'].map((name) => within(row).getByRole('button', { name }));
        held.forEach((button) => {
          expect(button).toHaveAttribute('aria-disabled', 'true');
          expect(button).toHaveAccessibleDescription('Đang chờ Tổng giám đốc xác nhận');
        });
        await Promise.all(held.map(async (button) => userEvent.click(button)));
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 1, name: 'Năm và kỳ' })).toBeInTheDocument();
      },
    );

    describe('US-02 "Rút đề nghị" goes with the request, not with the cell Sửa (QT-63 a)', () => {
      const waiting = (canWithdraw: boolean) => ({
        ...Y2025,
        pendingStatementsChange: {
          requestId: 'r-fs',
          fsIssuedOn: '2026-04-05',
          fsFile: null,
          requesterName: 'Trần Thị Hạnh',
          canWithdraw,
        },
      });
      const inactive = { ...hoanLongFixture, isActive: false };

      it.each([
        ['H29 the requester who may only view', true, hoanLongFixture, ['Rút đề nghị']],
        ['R44 someone else who may only view', false, hoanLongFixture, []],
        ['R45 the requester at an inactive company', true, inactive, []],
      ])('%s', async (_who, canWithdraw, company, names) => {
        renderYears({ years: [waiting(canWithdraw)], actions: [View], company });

        const buttons = within(await rowOf(2025)).queryAllByRole('button');

        expect(buttons.map((button) => button.textContent)).toEqual(names);
        expect(screen.getByRole('columnheader', { name: 'Thao tác' })).toBeInTheDocument();
      });
    });

    it('H09 does not mark a year whose statements are attached', async () => {
      const fsFile = { id: 'f-1', fileName: 'bctc.pdf', sizeBytes: 10 };
      renderYears({ years: [{ ...Y2025, fsIssuedOn: '2026-03-20', fsFile }] });

      expect(within(await rowOf(2025)).queryByText('Thiếu tệp')).not.toBeInTheDocument();
    });
  });

  describe('who may do what', () => {
    const buttonsShown = (): Record<string, boolean> => ({
      open: screen.queryByRole('button', { name: 'Mở năm tài chính' }) !== null,
      edit: screen.queryAllByRole('button', { name: 'Sửa' }).length > 0,
      remove: screen.queryAllByRole('button', { name: 'Xóa' }).length > 0,
    });

    it('R24 offers no button to whoever may only view', async () => {
      renderYears({ actions: [View] });
      await rowOf(2025);

      expect(buttonsShown()).toEqual({ open: false, edit: false, remove: false });
    });

    it.each([
      ['Tạo', Create, { open: true, edit: false, remove: false }],
      ['Sửa', Update, { open: false, edit: true, remove: false }],
      ['Xóa', Delete, { open: false, edit: false, remove: true }],
    ])('R25 shows only the button of the cell %s', async (_cell, action, shown) => {
      renderYears({ actions: [View, action] });
      await rowOf(2025);

      expect(buttonsShown()).toEqual(shown);
    });

    it('R26 refuses whoever may not view FIN-02', async () => {
      server.use(
        http.post('*/api/backend/access/screen-checks', () =>
          HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
        ),
      );
      renderYears({ actions: [] });

      expect(
        await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('R27 refuses the administrator role with its own sentence', async () => {
      server.use(
        http.post('*/api/backend/access/screen-checks', () =>
          HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
        ),
      );
      renderYears({ actions: [], isAdministrator: true });

      expect(
        await screen.findByText(
          'Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu',
        ),
      ).toBeInTheDocument();
    });

    it('R27 shows the refusal of the backend in the place of the list', async () => {
      renderYears({ isAdministrator: true });
      server.use(
        http.get('*/api/backend/fiscal-years', () =>
          HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
        ),
      );

      expect(
        await screen.findByText(
          'Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu',
        ),
      ).toBeInTheDocument();
    });

    it('R28 an inactive company is shown, with no button to write', async () => {
      renderYears({ company: { ...hoanLongFixture, isActive: false } });
      await rowOf(2025);

      expect(buttonsShown()).toEqual({ open: false, edit: false, remove: false });
    });

    it('offers a retry when the list cannot be read', async () => {
      renderYears();
      server.use(
        http.get('*/api/backend/fiscal-years', () => new HttpResponse(null, { status: 500 })),
      );

      expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument();
    });
  });

  describe('deleting a year (luồng sửa 4)', () => {
    const askToDelete = async (year: number) => {
      await userEvent.click(within(await rowOf(year)).getByRole('button', { name: 'Xóa' }));
      return screen.findByRole('dialog');
    };

    it('H11, H18 asks with the sentence of step 4, "Xóa" in red and "Không"', async () => {
      const { router } = renderYears();

      const dialog = await askToDelete(2026);

      expect(dialog).toHaveTextContent('Xóa năm tài chính 2026? Việc này không hoàn tác được');
      expect(
        within(dialog)
          .getAllByRole('button')
          .map((button) => button.textContent),
      ).toEqual(['Không', 'Xóa']);
      // A press on a button of the row is not a press on the row.
      expect(router.state.location.pathname).toBe('/catalogs/fiscal-years');
    });

    it('H11 deletes, says so and selects the row above', async () => {
      const { db } = renderYears({ years: [Y2026, Y2025] });
      const requests = answerDelete(db);
      const dialog = await askToDelete(2025);

      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      await findToast('Đã xóa năm tài chính 2025');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(yearsShown()).toEqual(['2026']);
      expect(await rowOf(2026)).toHaveAttribute('aria-selected', 'true');
      expect(requests).toEqual([`?expectedUpdatedAt=${encodeURIComponent(Y2025.updatedAt)}`]);
    });

    it('H11 selects the row below when the first row goes (QT-93 b)', async () => {
      const { db } = renderYears({ years: [Y2026, Y2025] });
      answerDelete(db);
      const dialog = await askToDelete(2026);

      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      expect(await screen.findByText('Đã xóa năm tài chính 2026')).toBeInTheDocument();
      expect(await rowOf(2025)).toHaveAttribute('aria-selected', 'true');
    });

    it('H12 goes back to the empty state when the only year goes', async () => {
      const { db } = renderYears({ years: [Y2025] });
      answerDelete(db);
      const dialog = await askToDelete(2025);

      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      expect(await screen.findByText('Chưa có năm tài chính')).toBeInTheDocument();
    });

    it('"Không" closes the question and deletes nothing', async () => {
      const { db } = renderYears();
      const requests = answerDelete(db);
      const dialog = await askToDelete(2026);

      await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(requests).toEqual([]);
    });

    it('R21 says 4a in the question when the year has data, and keeps the year', async () => {
      const { db } = renderYears();
      answerDelete(db, { code: EApiErrorCode.FiscalYearHasData, mentions: ['2026'] });
      const dialog = await askToDelete(2026);

      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      expect(
        await within(dialog).findByText(
          'Năm tài chính 2026 đã có dữ liệu nên không xóa được. Năm này giữ nguyên trong danh sách. Hãy dùng năm này như bình thường; chỉ xóa được năm còn trống',
        ),
      ).toBeInTheDocument();
      expect(yearsShown()).toContain('2026');
    });

    it('R23 says 4b when the year lies between two others', async () => {
      const { db } = renderYears();
      answerDelete(db, { code: EApiErrorCode.FiscalYearBetweenYears });
      const dialog = await askToDelete(2025);

      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      expect(
        await within(dialog).findByText(
          'Năm này nằm giữa hai năm tài chính khác nên không xóa được. Hãy xóa năm đầu hoặc năm cuối trước',
        ),
      ).toBeInTheDocument();
    });

    it('E13 says who deleted the year first', async () => {
      const { db } = renderYears();
      answerDelete(db, {
        code: EApiErrorCode.FiscalYearRemoved,
        mentions: ['2026', 'Trần Thị Hạnh', 'CHIEF_ACCOUNTANT', '2027-01-12T03:05:00.000Z'],
      });
      const dialog = await askToDelete(2026);

      await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

      expect(
        await within(dialog).findByText(
          'Năm tài chính 2026 đã được Trần Thị Hạnh, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
        ),
      ).toBeInTheDocument();
    });
  });
});
