import { EAuditAction, EAuditObjectType, EAuditRecordAccess, EAuditSource } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { renderWithProviders, retypeDay, server, stubModalDialogs } from '@/test-utils';

import { AuditLogScreen } from './audit-log-screen';

import type { IAuditLogDetail, IAuditLogFilterOptions, IAuditLogRow } from '@finny/shared';

const TODAY = '2027-01-12';

const edit: IAuditLogRow = {
  seq: 10245,
  occurredAt: '2027-01-06T01:05:12.000Z',
  companyId: null,
  companyName: null,
  actorId: 'user-1',
  actorName: 'Nguyễn Văn A',
  action: EAuditAction.Update,
  module: 'FIN-03',
  objectType: EAuditObjectType.Partner,
  objectId: 'partner-1',
  objectLabel: 'DT00125 Công ty TNHH Vật tư Minh An',
};

const removal: IAuditLogRow = {
  ...edit,
  seq: 10250,
  occurredAt: '2027-01-06T01:15:00.000Z',
  companyId: 'company-hl',
  companyName: 'Hoàn Long',
  actorId: null,
  actorName: null,
  action: EAuditAction.Delete,
  module: 'FIN-21',
  objectType: EAuditObjectType.JournalEntryAttachment,
  objectLabel: null,
};

const detail: IAuditLogDetail = {
  ...edit,
  relatedCompanyNames: [],
  ip: '113.190.25.14',
  userAgent: 'Chrome trên Windows',
  traceId: '2b6e0d94',
  source: EAuditSource.User,
  values: [
    { key: 'code', before: 'DT00125', after: 'DT00125', isChanged: false },
    { key: 'paymentTermDays', before: 30, after: 45, isChanged: true },
    { key: 'fiscalYear', before: 2026, after: 2027.5, isChanged: true },
  ],
  areValuesHidden: false,
  recordAccess: EAuditRecordAccess.Open,
};

const options: IAuditLogFilterOptions = {
  companies: [{ id: 'company-hl', name: 'Hoàn Long' }],
  actors: [
    { id: 'user-1', name: 'Nguyễn Văn A', isLocked: false },
    { id: 'user-2', name: 'Trần B', isLocked: true },
  ],
  objectTypes: [EAuditObjectType.Partner, EAuditObjectType.JournalEntryAttachment],
};

const renderScreen = (
  rows: IAuditLogRow[] = [removal, edit],
  {
    locale = 'vi',
    searchParams = '',
    line = detail,
  }: { locale?: 'vi' | 'en'; searchParams?: string; line?: IAuditLogDetail } = {},
) => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/api/backend/audit-logs/filter-options', () =>
      HttpResponse.json({ success: true, data: options }),
    ),
    http.get('*/api/backend/audit-logs/:seq', () =>
      HttpResponse.json({ success: true, data: line }),
    ),
    http.get('*/api/backend/audit-logs', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json({
        success: true,
        data: rows,
        meta: { page: 1, limit: 50, total: rows.length, totalPages: rows.length > 0 ? 1 : 0 },
      });
    }),
  );
  renderWithProviders(
    <AuditLogScreen loading={<p>loading</p>} renderError={() => <p>error</p>} today={TODAY} />,
    { locale, searchParams, hasUrlMemory: true },
  );
  return requests;
};

const choose = async (box: string, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: box }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};
const openMore = () => userEvent.click(screen.getByRole('button', { name: /Bộ lọc khác/ }));
const lastOf = (requests: URLSearchParams[]) => Object.fromEntries(requests.at(-1) ?? []);

describe('AuditLogScreen: the list (FIN-21 UC-02 steps 1 and 2)', () => {
  it('asks for the seven days that end today, newest first, 50 lines (H01)', async () => {
    const requests = renderScreen();

    await screen.findByRole('table');
    expect(lastOf(requests)).toEqual({
      page: '1',
      limit: '50',
      from: '2027-01-06',
      to: '2027-01-12',
    });
    expect(screen.getByLabelText('Từ ngày')).toHaveValue('06/01/2027');
    expect(screen.getByLabelText('Đến ngày')).toHaveValue('12/01/2027');
  });

  it('shows the seven columns, without a column for the line number (H03)', async () => {
    renderScreen();

    const table = await screen.findByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((cell) => cell.textContent),
    ).toEqual([
      'Thời điểm',
      'Pháp nhân',
      'Người thao tác',
      'Thao tác',
      'Phân hệ',
      'Loại đối tượng',
      'Bản ghi bị tác động',
    ]);
  });

  it('writes a line with its time to the second, the name of its module and its record (H03, H05, H06, D14)', async () => {
    renderScreen();

    const table = await screen.findByRole('table');
    const line = within(within(table).getByText('Nguyễn Văn A').closest('tr') as HTMLElement);
    expect(line.getByText('06/01/2027 08:05:12')).toBeInTheDocument();
    expect(line.getByText('Dùng chung')).toBeInTheDocument();
    expect(line.getByText('Sửa')).toBeInTheDocument();
    expect(line.getByText('Danh bạ đối tác')).toBeInTheDocument();
    expect(line.getByText('Đối tác')).toBeInTheDocument();
    expect(line.getByText('DT00125 Công ty TNHH Vật tư Minh An')).toBeInTheDocument();
    const system = within(within(table).getByText('Hoàn Long').closest('tr') as HTMLElement);
    expect(system.getByText('Hệ thống')).toBeInTheDocument();
    expect(system.getByText('Nhật ký và kiểm toán')).toBeInTheDocument();
  });

  it('warns with the badge of a deletion, not with that of an edit (H04)', async () => {
    renderScreen();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Xóa')).toHaveAttribute('data-warning', 'true');
    expect(within(table).getByText('Sửa')).not.toHaveAttribute('data-warning');
  });

  it('says so when no line matches (E4)', async () => {
    renderScreen([]);

    expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('offers no column to sort by: the list comes newest first (decided 31/12/2026)', async () => {
    const requests = renderScreen();

    await screen.findByRole('table');
    expect(screen.getAllByRole('columnheader')).toHaveLength(7);
    expect(screen.queryByRole('button', { name: 'Thao tác' })).not.toBeInTheDocument();
    expect(lastOf(requests)).not.toHaveProperty('sort');
    expect(lastOf(requests)).not.toHaveProperty('direction');
  });

  it('shows the table in English with the names of the action and the module (H71)', async () => {
    renderScreen([edit], { locale: 'en' });

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Edit')).toBeInTheDocument();
    expect(within(table).getByText('Shared')).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Record affected' })).toBeInTheDocument();
  });
});

describe('AuditLogScreen: the filters (table "Điều kiện lọc nhật ký")', () => {
  it('shows four filters in the row and six behind "Bộ lọc khác", with the grey line (H37, H67)', async () => {
    renderScreen();
    await screen.findByRole('table');

    ['Pháp nhân', 'Người thao tác', 'Phân hệ'].forEach((name) =>
      expect(screen.getByRole('combobox', { name })).toBeInTheDocument(),
    );
    expect(screen.queryByLabelText('Mã truy vết')).not.toBeInTheDocument();
    await openMore();
    ['Thao tác', 'Loại đối tượng', 'Nguồn'].forEach((name) =>
      expect(screen.getByRole('combobox', { name })).toBeInTheDocument(),
    );
    ['Mã truy vết', 'Bản ghi bị tác động', 'Số thứ tự'].forEach((name) =>
      expect(screen.getByLabelText(name)).toBeInTheDocument(),
    );
    expect(
      screen.getByText(
        'Muốn xem mọi thay đổi của một đối tác hay tài khoản kế toán, có thể mở bản ghi đó, phần Lịch sử thay đổi',
      ),
    ).toBeInTheDocument();
  });

  it('offers the actions of the list of the spec: "Ghi đảo" among them, "Bỏ ghi sổ" not (H26)', async () => {
    renderScreen();
    await screen.findByRole('table');
    await openMore();

    await userEvent.click(screen.getByRole('combobox', { name: 'Thao tác' }));

    expect(screen.getByRole('option', { name: 'Ghi đảo' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Việc chạy hỏng' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Bỏ ghi sổ' })).not.toBeInTheDocument();
  });

  it('filters as soon as a choice is made, with one request (H34, H22)', async () => {
    const requests = renderScreen();
    await screen.findByRole('table');
    const before = requests.length;

    await choose('Người thao tác', 'Trần B (Đã khóa)');

    await waitFor(() => expect(requests).toHaveLength(before + 1));
    expect(lastOf(requests)).toMatchObject({ actorId: 'user-2', page: '1' });
  });

  it('offers the system and the shared data among the choices (H21, H24)', async () => {
    const requests = renderScreen();
    await screen.findByRole('table');

    await choose('Pháp nhân', 'Dùng chung');
    await waitFor(() => expect(lastOf(requests)).toMatchObject({ companyId: 'SHARED' }));
    await choose('Người thao tác', 'Hệ thống');
    await waitFor(() => expect(lastOf(requests)).toMatchObject({ actorId: 'SYSTEM' }));
  });

  it('filters by a typed box on Enter or on leaving it, not at each key (H35, E28)', async () => {
    const requests = renderScreen();
    await screen.findByRole('table');
    await openMore();
    const before = requests.length;

    await userEvent.type(screen.getByLabelText('Bản ghi bị tác động'), 'DT0012');
    expect(requests).toHaveLength(before);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(requests).toHaveLength(before + 1));
    expect(lastOf(requests)).toMatchObject({ subject: 'DT0012' });
    await userEvent.tab();
    expect(requests).toHaveLength(before + 1);

    await userEvent.type(screen.getByLabelText('Mã truy vết'), '7f3a9c21');
    await userEvent.tab();
    await waitFor(() => expect(lastOf(requests)).toMatchObject({ traceId: '7f3a9c21' }));
  });

  it('drops a typed filter once its box is emptied and left (H36)', async () => {
    const requests = renderScreen([edit], { searchParams: '?traceId=7f3a9c21' });
    await screen.findByRole('table');

    await userEvent.clear(screen.getByLabelText('Mã truy vết'));
    await userEvent.tab();

    await waitFor(() => expect(lastOf(requests)).not.toHaveProperty('traceId'));
  });

  it('asks for a line by its number alone, 00012 read as 12 (H30, E20)', async () => {
    const requests = renderScreen();
    await screen.findByRole('table');
    await openMore();

    await userEvent.type(screen.getByLabelText('Số thứ tự'), '00012{Enter}');

    await waitFor(() => expect(lastOf(requests)).toMatchObject({ seq: '12' }));
    expect(lastOf(requests)).not.toHaveProperty('from');
  });

  it.each(['0', '000'])('refuses the line number %s and keeps the list (R14)', async (text) => {
    const requests = renderScreen();
    await screen.findByRole('table');
    await openMore();
    const before = requests.length;

    await userEvent.type(screen.getByLabelText('Số thứ tự'), `${text}{Enter}`);

    expect(
      await screen.findByText('Số thứ tự không hợp lệ. Hãy nhập số, ví dụ 10245'),
    ).toBeInTheDocument();
    expect(requests).toHaveLength(before);
    expect(
      screen.getByText('Kết quả của lần lọc trước, 06/01/2027 – 12/01/2027'),
    ).toBeInTheDocument();
  });

  it('takes digits only in the box of the line number (E24)', async () => {
    renderScreen();
    await screen.findByRole('table');
    await openMore();

    await userEvent.type(screen.getByLabelText('Số thứ tự'), '1a-2');

    expect(screen.getByLabelText('Số thứ tự')).toHaveValue('12');
  });

  it('keeps the list and says so when the range runs backwards (E2, R06)', async () => {
    const requests = renderScreen();
    await screen.findByRole('table');
    const before = requests.length;

    await retypeDay(screen.getByLabelText('Từ ngày'), '13/01/2027');

    expect(
      await screen.findByText('Ngày bắt đầu phải trước hoặc bằng ngày kết thúc. Hãy chọn lại'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Kết quả của lần lọc trước, 06/01/2027 – 12/01/2027'),
    ).toBeInTheDocument();
    expect(requests).toHaveLength(before);
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('asks for the day of an emptied date box and keeps the list (E3, R08, R09)', async () => {
    const requests = renderScreen();
    await screen.findByRole('table');
    const before = requests.length;

    await retypeDay(screen.getByLabelText('Từ ngày'), '');
    expect(await screen.findByText('Chưa nhập Từ ngày. Hãy nhập Từ ngày')).toBeInTheDocument();
    await retypeDay(screen.getByLabelText('Đến ngày'), '');
    expect(await screen.findByText('Chưa nhập Đến ngày. Hãy nhập Đến ngày')).toBeInTheDocument();

    expect(requests).toHaveLength(before);
    expect(
      screen.getByText('Kết quả của lần lọc trước, 06/01/2027 – 12/01/2027'),
    ).toBeInTheDocument();
  });

  it('filters again and drops the sentences once the days are right (R12)', async () => {
    const requests = renderScreen();
    await screen.findByRole('table');
    await retypeDay(screen.getByLabelText('Từ ngày'), '13/01/2027');
    await screen.findByText(/Kết quả của lần lọc trước/);

    await retypeDay(screen.getByLabelText('Từ ngày'), '07/01/2027');

    await waitFor(() => expect(lastOf(requests)).toMatchObject({ from: '2027-01-07' }));
    expect(screen.queryByText(/Kết quả của lần lọc trước/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Ngày bắt đầu phải trước/)).not.toBeInTheDocument();
  });

  it('says nothing about an emptied day while a line number is given (E21)', async () => {
    renderScreen([edit], { searchParams: '?seq=10245' });
    await screen.findByRole('table');

    await retypeDay(screen.getByLabelText('Từ ngày'), '');

    expect(screen.queryByText(/Chưa nhập Từ ngày/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Kết quả của lần lọc trước/)).not.toBeInTheDocument();
  });

  it('opens "Bộ lọc khác" by itself when the address sets one of its filters (E38)', async () => {
    renderScreen([edit], { searchParams: '?seq=10245' });
    await screen.findByRole('table');

    expect(screen.getByRole('button', { name: /Bộ lọc khác/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByLabelText('Số thứ tự')).toHaveValue('10245');
  });

  it('takes no line number, page or line that is no number from the address (R22)', async () => {
    const requests = renderScreen([edit], { searchParams: '?seq=abc&page=0&line=-3' });
    await screen.findByRole('table');

    expect(lastOf(requests)).toMatchObject({ page: '1', from: '2027-01-06' });
    expect(lastOf(requests)).not.toHaveProperty('seq');
    expect(screen.getByRole('button', { name: /Bộ lọc khác/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('puts every filter back to the seven days with "Xóa lọc" (H33)', async () => {
    const requests = renderScreen([edit], {
      searchParams: '?from=2026-12-01&to=2026-12-31&module=FIN-13&subject=DT&page=3',
    });
    await screen.findByRole('table');

    await userEvent.click(screen.getByRole('button', { name: 'Xóa lọc' }));

    await waitFor(() =>
      expect(lastOf(requests)).toEqual({
        page: '1',
        limit: '50',
        from: '2027-01-06',
        to: '2027-01-12',
      }),
    );
    expect(screen.getByLabelText('Từ ngày')).toHaveValue('06/01/2027');
  });
});

describe('AuditLogScreen: one line (step 5, A2 to A4, E5)', () => {
  const openLine = async () => {
    await userEvent.click(within(await screen.findByRole('table')).getByText('Nguyễn Văn A'));
    return within(await screen.findByRole('region', { name: 'Chi tiết dòng nhật ký' }));
  };

  it('shows every field of the line under the list, and that it cannot be changed (H39, H51)', async () => {
    renderScreen();

    const region = await openLine();

    ['10245', '06/01/2027 08:05:12', '113.190.25.14', 'Chrome trên Windows', '2b6e0d94'].forEach(
      (text) => expect(region.getByText(text)).toBeInTheDocument(),
    );
    expect(region.getByText('Người dùng thao tác')).toBeInTheDocument();
    expect(region.getByText('Không sửa, không xóa được')).toBeInTheDocument();
    expect(region.queryByText('Pháp nhân liên quan')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hiện|Sửa|Xóa$/ })).not.toBeInTheDocument();
  });

  it('compares the values field by field and marks the one that changed (H45, E32)', async () => {
    renderScreen();
    await openLine();

    const values = within(
      await screen.findByRole('region', { name: 'Giá trị trước, giá trị sau' }),
    );
    const changed = values.getByText('paymentTermDays').closest('tr') as HTMLElement;
    expect(within(changed).getByText('30')).toBeInTheDocument();
    expect(within(changed).getByText('45')).toBeInTheDocument();
    expect(changed).toHaveAttribute('data-changed', 'true');
    expect(within(changed).getByText('Có thay đổi')).toBeInTheDocument();
    expect(values.getByText('code').closest('tr')).not.toHaveAttribute('data-changed');
    // A number shows as stored: not grouped, not rounded.
    const year = values.getByText('fiscalYear').closest('tr') as HTMLElement;
    expect(within(year).getByText('2026')).toBeInTheDocument();
    expect(within(year).getByText('2027.5')).toBeInTheDocument();
  });

  it('shows the sentence in place of values the viewer may not see, and dims "Mở bản ghi" (E5, A3)', async () => {
    renderScreen([edit], {
      line: {
        ...detail,
        values: null,
        areValuesHidden: true,
        recordAccess: EAuditRecordAccess.Forbidden,
      },
    });
    const region = await openLine();

    expect(
      await screen.findByText(
        'Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp',
      ),
    ).toBeInTheDocument();
    expect(region.getByText('Nguyễn Văn A')).toBeInTheDocument();
    const open = region.getByRole('button', { name: 'Mở bản ghi' });
    expect(open).toHaveAttribute('aria-disabled', 'true');
    expect(open).toHaveAccessibleDescription(
      'Bạn không có quyền xem bản ghi này. Hãy nhờ người có quyền Xem ở phân hệ đó mở giúp',
    );
  });

  it('says the record was deleted and has no "Mở bản ghi" (A4)', async () => {
    renderScreen([edit], { line: { ...detail, recordAccess: EAuditRecordAccess.Deleted } });
    const region = await openLine();

    expect(
      region.getByText('Bản ghi đã bị xóa nên không mở được. Lịch sử của bản ghi vẫn xem được'),
    ).toBeInTheDocument();
    expect(region.queryByRole('button', { name: 'Mở bản ghi' })).not.toBeInTheDocument();
    expect(region.queryByRole('link', { name: 'Mở bản ghi' })).not.toBeInTheDocument();
  });

  it('has no comparison table for a line without values (A2)', async () => {
    renderScreen([edit], {
      line: { ...detail, values: null, recordAccess: EAuditRecordAccess.None },
    });
    const region = await openLine();

    expect(region.getByText('10245')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Giá trị trước, giá trị sau' }),
    ).not.toBeInTheDocument();
  });

  it('opens a line with the keyboard and marks it as the one shown (H59)', async () => {
    renderScreen();
    const table = within(await screen.findByRole('table'));
    const row = table.getByText('Nguyễn Văn A').closest('tr') as HTMLElement;

    row.focus();
    await userEvent.keyboard('{Enter}');

    await screen.findByRole('region', { name: 'Chi tiết dòng nhật ký' });
    expect(row).toHaveAttribute('aria-selected', 'true');
  });
  describe('"Xem lịch sử bản ghi" (UC-02 step 6, FIN-21 US-04)', () => {
    const serveHistory = (isDeleted = false): string[] => {
      const asked: string[] = [];
      server.use(
        http.get('*/api/backend/audit-record-history', ({ request }) => {
          asked.push(new URL(request.url).search);
          return HttpResponse.json({
            success: true,
            data: {
              objectType: detail.objectType,
              objectId: detail.objectId,
              objectLabel: 'DT00125 Công ty Minh An Phát',
              isDeleted,
              items: [
                {
                  id: '10245',
                  occurredAt: detail.occurredAt,
                  actorName: 'Nguyễn Văn A',
                  action: EAuditAction.Update,
                  changes: [
                    {
                      change: 'UPDATED',
                      field: null,
                      before: null,
                      after: null,
                      parentName: null,
                      followedCode: null,
                      companyName: null,
                      permissionCode: null,
                    },
                  ],
                  comparison: null,
                  isValueHidden: false,
                },
              ],
              meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
            },
          });
        }),
      );
      return asked;
    };
    const HISTORY = 'Xem lịch sử bản ghi';

    beforeEach(() => {
      stubModalDialogs();
    });

    it('H12, H13: opens the history of the record of the line in a frame, and "Đóng" gives the line back', async () => {
      const asked = serveHistory();
      renderScreen([edit]);
      const region = await openLine();

      await userEvent.click(region.getByRole('button', { name: HISTORY }));

      const frame = within(await screen.findByRole('dialog'));
      expect(
        await frame.findByRole('heading', {
          name: 'Lịch sử thay đổi: DT00125 Công ty Minh An Phát',
        }),
      ).toBeInTheDocument();
      expect(await frame.findByRole('cell', { name: 'Sửa' })).toBeInTheDocument();
      expect(asked[0]).toContain(`objectType=${detail.objectType}`);
      expect(asked[0]).toContain(`objectId=${String(detail.objectId)}`);

      await userEvent.click(frame.getByRole('button', { name: 'Đóng' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      // The line stays open under the frame that was closed.
      expect(region.getByText('10245')).toBeInTheDocument();
    });

    it('H15: a deleted record still opens its history, which says it was deleted (A4, UC-03 A3)', async () => {
      serveHistory(true);
      renderScreen([edit], { line: { ...detail, recordAccess: EAuditRecordAccess.Deleted } });
      const region = await openLine();

      await userEvent.click(region.getByRole('button', { name: HISTORY }));

      expect(
        await within(await screen.findByRole('dialog')).findByText(
          'Bản ghi đã bị xóa nên không còn trang chi tiết. Lịch sử chỉ mở được từ nhật ký truy cập',
        ),
      ).toBeInTheDocument();
    });

    it('R18: a line about no record has no history to open', async () => {
      renderScreen([edit], {
        line: {
          ...detail,
          objectId: null,
          objectLabel: null,
          recordAccess: EAuditRecordAccess.None,
        },
      });
      const region = await openLine();

      expect(region.getByText('10245')).toBeInTheDocument();
      expect(region.queryByRole('button', { name: HISTORY })).not.toBeInTheDocument();
    });
  });
});
