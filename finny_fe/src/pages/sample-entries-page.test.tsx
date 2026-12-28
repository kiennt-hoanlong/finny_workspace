import {
  EApiErrorCode,
  ECatalogStatus,
  EExpenseItemStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makeAccount,
  makeExpenseItem,
  makeSampleEntry,
  makeVoucherType,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { ISampleEntry } from '@finny/shared';

const { View, Create, Update, Delete } = EPermissionAction;

const ROUTE = '/catalogs/sample-entries';
const NV060 = makeSampleEntry();
const NV014 = makeSampleEntry({
  id: 'se-nv014',
  code: 'NV014',
  name: 'Trả lương nhân viên',
  isSeeded: true,
  voucherType: null,
  lines: [],
});
const ACCOUNTS = [
  makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' }),
  makeAccount({ id: 'acc-1111', code: '1111', name: 'Tiền Việt Nam' }),
  makeAccount({ id: 'acc-own', code: '1112', name: 'Ngoại tệ', isOwn: true }),
];

interface IRenderOptions {
  rows?: ISampleEntry[];
  actions?: EPermissionAction[];
  route?: string;
}

/** The backend of the screen: reads `db.rows`; the test answers the writes it checks. */
const renderEntries = ({
  rows = [NV014, NV060],
  actions = [View, Create, Update, Delete],
  route = ROUTE,
}: IRenderOptions = {}) => {
  const db = { rows, listSearches: [] as string[] };
  server.use(
    http.get('*/api/backend/sample-entries', ({ request }) => {
      db.listSearches.push(new URL(request.url).search);
      return HttpResponse.json(db.rows);
    }),
    http.get('*/api/backend/sample-entries/next-code', () => HttpResponse.json({ code: 'NV061' })),
    http.get('*/api/backend/accounts', () => HttpResponse.json(ACCOUNTS)),
    http.get('*/api/backend/voucher-types', () => HttpResponse.json([makeVoucherType()])),
    http.get('*/api/backend/expense-items', () =>
      HttpResponse.json([
        makeExpenseItem({ status: EExpenseItemStatus.Active }),
        makeExpenseItem({ id: 'ei-off', code: 'VP-CU', status: EExpenseItemStatus.Inactive }),
      ]),
    ),
  );
  renderFin02App({ routes, route, actions });
  return db;
};

const rowOf = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });

const press = async (name: string, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));

const openAddForm = async (): Promise<HTMLElement> => {
  await rowOf('NV060');
  await press('Thêm nghiệp vụ mẫu');
  return screen.findByRole('dialog', { name: 'Thêm nghiệp vụ mẫu' });
};

const chooseAccount = async (dialog: HTMLElement, name: string, code: string) => {
  await userEvent.click(within(dialog).getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};

describe('SampleEntriesPage (FIN-02 UC 4.11)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('H01 lists the entries by code with their columns, in use by default', async () => {
    const db = renderEntries();

    const row = await rowOf('NV060');
    expect(within(row).getByText('Trả tiền thuê kho')).toBeInTheDocument();
    expect(within(row).getByText('Phiếu chi')).toBeInTheDocument();
    expect(within(row).getByText('2')).toBeInTheDocument();
    expect(within(row).getByText('Tự thêm')).toBeInTheDocument();
    expect(within(await rowOf('NV014')).getByText('Nạp sẵn')).toBeInTheDocument();
    const [, first] = screen.getAllByRole('row');
    expect(first).toHaveTextContent(/^NV014/);
    expect(db.listSearches[0]).toBe('?status=ACTIVE');
  });

  it('E11 says no entry matches the search', async () => {
    renderEntries({ rows: [], route: `${ROUTE}?q=xyz` });

    expect(await screen.findByText('Không tìm thấy nghiệp vụ mẫu phù hợp')).toBeInTheDocument();
  });

  it('H01 opens the detail of an entry with its lines when its code is pressed', async () => {
    renderEntries();

    await userEvent.click(await screen.findByRole('button', { name: 'NV060' }));

    const dialog = await screen.findByRole('dialog', { name: 'Nghiệp vụ mẫu NV060' });
    expect(within(dialog).getByText('Trả tiền thuê kho hằng tháng')).toBeInTheDocument();
    expect(within(dialog).getAllByText(/1111/)).toHaveLength(2);
    expect(within(dialog).getByRole('button', { name: 'Sửa' })).toBeInTheDocument();
  });

  it('opens the form on "Tải lại" once what it needs is read (MSG-CHUNG-35)', async () => {
    renderEntries();
    server.use(
      http.get('*/api/backend/sample-entries/next-code', () => HttpResponse.error(), {
        once: true,
      }),
    );
    const dialog = await openAddForm();

    expect(
      await within(dialog).findByText(
        'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
      ),
    ).toBeInTheDocument();
    await press('Tải lại', dialog);

    expect(await screen.findByDisplayValue('NV061')).toBeInTheDocument();
  });

  it('H02 adds an entry with the next code filled in and numbers each new line', async () => {
    const db = renderEntries();
    let sent: unknown = null;
    server.use(
      http.post('*/api/backend/sample-entries', async ({ request }) => {
        sent = await request.json();
        const saved = makeSampleEntry({ id: 'se-nv061', code: 'NV061', name: 'Thuê kho' });
        db.rows = [NV014, NV060, saved];
        return HttpResponse.json(saved, { status: 201 });
      }),
    );
    const dialog = await openAddForm();

    expect(await within(dialog).findByDisplayValue('NV061')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Tên nghiệp vụ'), 'Thuê kho');
    await press('Thêm dòng', dialog);
    await press('Thêm dòng', dialog);
    expect(within(dialog).getByLabelText('Số thứ tự dòng 2')).toHaveValue(2);
    await press('Xóa dòng 2', dialog);
    await chooseAccount(dialog, 'Tài khoản Nợ dòng 1', '6427');
    await chooseAccount(dialog, 'Tài khoản Có dòng 1', '1111');
    await press('Lưu', dialog);

    expect(await screen.findByText('Đã thêm nghiệp vụ mẫu NV061')).toBeInTheDocument();
    expect(sent).toMatchObject({
      code: 'NV061',
      name: 'Thuê kho',
      lines: [{ lineNo: 1, debitAccountId: 'acc-6427', creditAccountId: 'acc-1111' }],
    });
    await waitFor(async () => {
      expect(await rowOf('NV061')).toHaveAttribute('aria-selected', 'true');
    });
  });

  it('R12 the code box drops a character outside the rule as it is typed', async () => {
    renderEntries();
    const box = within(await openAddForm()).getByLabelText('Mã nghiệp vụ');
    await userEvent.clear(box);

    await userEvent.type(box, 'NV 06!Ê-_.a');

    expect(box).toHaveValue('NV06-_.a');
  });

  it('R12 typing goes on at the caret after a dropped character', async () => {
    renderEntries();
    const box = within(await openAddForm()).getByLabelText('Mã nghiệp vụ');
    await userEvent.clear(box);
    await userEvent.type(box, 'NV060');

    await userEvent.type(box, '#5', { initialSelectionStart: 3 });

    expect(box).toHaveValue('NV0560');
  });

  it('R12 a paste stays in the code box and "Lưu" names what is wrong, sending nothing', async () => {
    renderEntries();
    let isSent = false;
    server.use(
      http.post('*/api/backend/sample-entries', () => {
        isSent = true;
        return HttpResponse.json(NV060, { status: 201 });
      }),
    );
    const dialog = await openAddForm();
    const box = within(dialog).getByLabelText('Mã nghiệp vụ');
    await userEvent.clear(box);
    await userEvent.paste('NV 06!');
    expect(box).toHaveValue('NV 06!');

    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText(
        'Mã nghiệp vụ chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
      ),
    ).toBeInTheDocument();
    expect(box).toBeInvalid();
    expect(isSent).toBe(false);
  });

  it('R11 the code box stops at 30 characters and says when a paste was cut', async () => {
    renderEntries();
    const dialog = await openAddForm();
    const box = within(dialog).getByLabelText('Mã nghiệp vụ');
    await userEvent.clear(box);
    await userEvent.type(box, 'N'.repeat(31));
    expect(box).toHaveValue('N'.repeat(30));

    await userEvent.clear(box);
    await userEvent.paste('N'.repeat(31));

    expect(box).toHaveValue('N'.repeat(30));
    expect(
      await within(dialog).findByText(
        'Mã nghiệp vụ tối đa 30 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeInTheDocument();
  });

  it('E29 says the working company changed since the form opened, and keeps the form', async () => {
    renderEntries();
    server.use(
      http.post('*/api/backend/sample-entries', () =>
        HttpResponse.json(
          { code: EApiErrorCode.WorkingCompanyChanged, message: 'Company changed' },
          { status: 409 },
        ),
      ),
    );
    const dialog = await openAddForm();
    await userEvent.type(within(dialog).getByLabelText('Tên nghiệp vụ'), 'Thuê kho');

    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText(
        'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Tên nghiệp vụ')).toHaveValue('Thuê kho');
  });

  it('E03 offers only the shared accounts in use on a line (QT-04)', async () => {
    renderEntries();
    const dialog = await openAddForm();
    await press('Thêm dòng', dialog);

    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Tài khoản Nợ dòng 1' }));

    expect(await screen.findByRole('option', { name: /6427/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /1112/ })).not.toBeInTheDocument();
  });

  it('R03 shows 4b under the lines and keeps the form', async () => {
    renderEntries();
    server.use(
      http.post('*/api/backend/sample-entries', () =>
        HttpResponse.json(
          { code: EApiErrorCode.SampleEntryNoLines, message: 'No lines', mentions: [] },
          { status: 400 },
        ),
      ),
    );
    const dialog = await openAddForm();
    await userEvent.type(within(dialog).getByLabelText('Tên nghiệp vụ'), 'Thuê kho');

    await press('Lưu', dialog);

    expect(
      await within(dialog).findByText(
        'Nghiệp vụ mẫu chưa có dòng định khoản. Hãy thêm ít nhất một dòng',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByLabelText('Tên nghiệp vụ')).toHaveValue('Thuê kho');
  });

  it('R04 shows 4d under the name', async () => {
    renderEntries();
    server.use(
      http.post('*/api/backend/sample-entries', () =>
        HttpResponse.json(
          { code: EApiErrorCode.SampleEntryNameRequired, message: 'Name', mentions: [] },
          { status: 400 },
        ),
      ),
    );
    const dialog = await openAddForm();

    await press('Lưu', dialog);

    const name = within(dialog).getByLabelText('Tên nghiệp vụ');
    expect(
      await within(dialog).findByText('Chưa nhập Tên nghiệp vụ. Hãy nhập Tên nghiệp vụ'),
    ).toBeInTheDocument();
    expect(name).toHaveAttribute('aria-invalid', 'true');
  });

  it('E06 asks MSG-CHUNG-37 before leaving a typed form', async () => {
    renderEntries();
    const dialog = await openAddForm();
    await userEvent.type(within(dialog).getByLabelText('Tên nghiệp vụ'), 'Thuê kho');

    await press('Hủy', dialog);

    expect(await screen.findByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
  });

  it('H03 saves an edit with the time it read', async () => {
    renderEntries();
    let sent: unknown = null;
    server.use(
      http.patch('*/api/backend/sample-entries/se-nv060', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(NV060);
      }),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'NV060' }));
    const detail = await screen.findByRole('dialog', { name: 'Nghiệp vụ mẫu NV060' });
    await press('Sửa', detail);
    const dialog = await screen.findByRole('dialog', { name: 'Sửa nghiệp vụ mẫu NV060' });

    await press('Lưu', dialog);

    expect(await screen.findByText('Đã lưu nghiệp vụ mẫu NV060')).toBeInTheDocument();
    expect(sent).toMatchObject({ code: 'NV060', expectedUpdatedAt: NV060.updatedAt });
  });

  it('H24, E31 locks the code of a preloaded or a used entry, not of an unused added one', async () => {
    const NV061 = makeSampleEntry({ id: 'se-nv061', code: 'NV061' });
    renderEntries({ rows: [NV014, { ...NV060, isUsed: true }, NV061] });
    const isCodeLocked = async (code: string): Promise<boolean> => {
      await userEvent.click(await screen.findByRole('button', { name: code }));
      await press('Sửa', await screen.findByRole('dialog', { name: `Nghiệp vụ mẫu ${code}` }));
      const dialog = await screen.findByRole('dialog', { name: `Sửa nghiệp vụ mẫu ${code}` });
      const isLocked = within(dialog)
        .getByRole('textbox', { name: 'Mã nghiệp vụ' })
        .hasAttribute('readonly');
      await press('Hủy', dialog);
      await waitFor(() => expect(dialog).not.toBeInTheDocument());
      return isLocked;
    };

    expect([
      await isCodeLocked('NV014'),
      await isCodeLocked('NV060'),
      await isCodeLocked('NV061'),
    ]).toEqual([true, true, false]);
  });

  it('H06, E14 stops an entry after the question and follows it to its new status', async () => {
    const db = renderEntries();
    server.use(
      http.post('*/api/backend/sample-entries/se-nv060/deactivate', () => {
        const stopped = { ...NV060, status: ECatalogStatus.Inactive };
        db.rows = [stopped];
        return HttpResponse.json(stopped);
      }),
    );
    await press('Ngừng dùng', await rowOf('NV060'));

    expect(
      await screen.findByText('Nghiệp vụ này sẽ không còn được đưa vào gợi ý định khoản'),
    ).toBeInTheDocument();
    await press(
      'Ngừng dùng',
      screen.getByRole('dialog', { name: 'Ngừng dùng nghiệp vụ mẫu NV060?' }),
    );

    expect(await screen.findByText('Đã ngừng dùng nghiệp vụ mẫu NV060')).toBeInTheDocument();
    await waitFor(() => {
      expect(db.listSearches.at(-1)).toBe('?status=INACTIVE');
    });
  });

  it('H07 uses an entry again without asking', async () => {
    const stopped = { ...NV060, status: ECatalogStatus.Inactive };
    renderEntries({ rows: [stopped], route: `${ROUTE}?status=INACTIVE` });
    server.use(
      http.post('*/api/backend/sample-entries/se-nv060/reactivate', () => HttpResponse.json(NV060)),
    );

    await press('Dùng lại', await rowOf('NV060'));

    expect(await screen.findByText('Đã dùng lại nghiệp vụ mẫu NV060')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('H09 deletes an added entry after the question', async () => {
    const db = renderEntries();
    let isDeleted = false;
    server.use(
      http.delete('*/api/backend/sample-entries/se-nv060', () => {
        isDeleted = true;
        db.rows = [NV014];
        return new HttpResponse(null, { status: 204 });
      }),
    );
    await press('Xóa', await rowOf('NV060'));

    const question = await screen.findByRole('dialog', { name: 'Xóa nghiệp vụ mẫu NV060?' });
    expect(within(question).getByText('Việc này không hoàn tác được')).toBeInTheDocument();
    await press('Xóa', question);

    expect(await screen.findByText('Đã xóa nghiệp vụ mẫu NV060')).toBeInTheDocument();
    expect(isDeleted).toBe(true);
  });

  describe('R49 an entry someone else deleted while the list was open (MSG-CHUNG-10)', () => {
    const SENTENCE =
      'Nghiệp vụ mẫu NV060 đã được Trần Thị B, Kế toán trưởng, xóa lúc 10:05 12/01/2027. Hãy tải lại trang';
    const removed = () =>
      HttpResponse.json(
        {
          success: false,
          statusCode: 409,
          code: EApiErrorCode.SampleEntryRemoved,
          message: 'Sample entry refused: SAMPLE_ENTRY_REMOVED',
          mentions: ['NV060', 'Trần Thị B', 'CHIEF_ACCOUNTANT', '2027-01-12T03:05:00.000Z'],
        },
        { status: 409 },
      );

    it('says so in the question of "Ngừng dùng"', async () => {
      renderEntries();
      server.use(http.post('*/api/backend/sample-entries/se-nv060/deactivate', removed));

      await press('Ngừng dùng', await rowOf('NV060'));
      const question = await screen.findByRole('dialog', {
        name: 'Ngừng dùng nghiệp vụ mẫu NV060?',
      });
      await press('Ngừng dùng', question);

      expect(await within(question).findByText(SENTENCE)).toBeInTheDocument();
    });

    it('says so in the question of "Xóa"', async () => {
      renderEntries();
      server.use(http.delete('*/api/backend/sample-entries/se-nv060', removed));

      await press('Xóa', await rowOf('NV060'));
      const question = await screen.findByRole('dialog', { name: 'Xóa nghiệp vụ mẫu NV060?' });
      await press('Xóa', question);

      expect(await within(question).findByText(SENTENCE)).toBeInTheDocument();
    });

    it('says so in the corner for "Dùng lại", which asks nothing', async () => {
      const stopped = { ...NV060, status: ECatalogStatus.Inactive };
      renderEntries({ rows: [stopped], route: `${ROUTE}?status=INACTIVE` });
      server.use(http.post('*/api/backend/sample-entries/se-nv060/reactivate', removed));

      await press('Dùng lại', await rowOf('NV060'));

      expect(await screen.findByText(SENTENCE)).toBeInTheDocument();
    });
  });

  it('R19 refuses to delete a preloaded entry before asking (2a)', async () => {
    renderEntries();

    await press('Xóa', await rowOf('NV014'));

    expect(await screen.findByText('Chưa xóa được nghiệp vụ NV014')).toBeInTheDocument();
    expect(
      screen.getByText('Nghiệp vụ nạp sẵn không xóa được. Hãy ngừng dùng nghiệp vụ này'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('R20 refuses to delete a used entry before asking (2b)', async () => {
    renderEntries({ rows: [{ ...NV060, isUsed: true }] });

    await press('Xóa', await rowOf('NV060'));

    expect(
      await screen.findByText(
        'Nghiệp vụ mẫu đã được dùng nên không xóa được. Hãy ngừng dùng nghiệp vụ này',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('R01 shows no write button to a user holding only View', async () => {
    renderEntries({ actions: [View] });

    const row = await rowOf('NV060');
    expect(screen.queryByRole('button', { name: 'Thêm nghiệp vụ mẫu' })).not.toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'Ngừng dùng' })).not.toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
  });
});
