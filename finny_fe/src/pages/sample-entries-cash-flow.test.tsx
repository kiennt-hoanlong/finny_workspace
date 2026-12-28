import { EApiErrorCode, ECashFlowClassification } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  makeAccount,
  makeSampleEntry,
  makeVoucherType,
  renderFin02App,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { ICashFlowTarget, ISampleEntryCashFlowPreviewInput } from '@finny/shared';

const LABEL = 'Chỉ tiêu lưu chuyển tiền';
const { Classified, Excluded, Unclassified } = ECashFlowClassification;

const TARGET_02: ICashFlowTarget = {
  classification: Classified,
  indicator: { id: 'rl-02', code: '02', name: 'Tiền chi trả cho người cung cấp' },
};
const TARGET_03: ICashFlowTarget = {
  classification: Classified,
  indicator: { id: 'rl-03', code: '03', name: 'Tiền chi trả cho người lao động' },
};
const NV061 = makeSampleEntry({
  id: 'se-nv061',
  code: 'NV061',
  cashFlowTargets: [TARGET_02, TARGET_03],
});
const NV001 = makeSampleEntry({ id: 'se-nv001', code: 'NV001', lines: [], cashFlowTargets: [] });
const NV047 = makeSampleEntry({
  id: 'se-nv047',
  code: 'NV047',
  cashFlowTargets: [{ classification: Excluded, indicator: null }],
});
const NV063 = makeSampleEntry({
  id: 'se-nv063',
  code: 'NV063',
  cashFlowTargets: [{ classification: Unclassified, indicator: null }],
});

/** The backend answers the line of the debit account of the first line: 6421 goes to 03. */
const renderEntries = () => {
  const asked: ISampleEntryCashFlowPreviewInput[] = [];
  server.use(
    http.get('*/api/backend/sample-entries', () => HttpResponse.json([NV001, NV047, NV061, NV063])),
    http.get('*/api/backend/sample-entries/next-code', () => HttpResponse.json({ code: 'NV064' })),
    http.post<never, ISampleEntryCashFlowPreviewInput>(
      '*/api/backend/sample-entries/cash-flow-preview',
      async ({ request }) => {
        const input = await request.json();
        asked.push(input);
        const isSales = input.lines[0]?.debitAccountId === 'acc-6421';
        return HttpResponse.json([isSales ? TARGET_03 : TARGET_02]);
      },
    ),
    http.get('*/api/backend/accounts', () =>
      HttpResponse.json([
        makeAccount({ id: 'acc-6427', code: '6427', name: 'Chi phí dịch vụ mua ngoài' }),
        makeAccount({ id: 'acc-6421', code: '6421', name: 'Chi phí nhân viên' }),
        makeAccount({ id: 'acc-1121', code: '1121', name: 'Tiền gửi' }),
      ]),
    ),
    http.get('*/api/backend/voucher-types', () => HttpResponse.json([makeVoucherType()])),
    http.get('*/api/backend/expense-items', () => HttpResponse.json([])),
  );
  renderFin02App({ routes, route: '/catalogs/sample-entries' });
  return asked;
};

const rowOf = async (code: string) => screen.findByRole('row', { name: new RegExp(`^${code} `) });
const press = async (name: string, inside: HTMLElement = document.body) =>
  userEvent.click(within(inside).getByRole('button', { name }));
const chooseAccount = async (dialog: HTMLElement, name: string, code: string) => {
  await userEvent.click(within(dialog).getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};
const openDetail = async (code: string) => {
  await userEvent.click(await screen.findByRole('button', { name: code }));
  return screen.findByRole('dialog', { name: `Nghiệp vụ mẫu ${code}` });
};

describe('"Chỉ tiêu lưu chuyển tiền" of a sample transaction (Bảng 4.11a dòng 7)', () => {
  beforeEach(() => {
    stubModalDialogs();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('H33, E46, E47 has a column with each line, "Không tính", "Chưa phân loại" or nothing', async () => {
    renderEntries();

    const row = await rowOf('NV061');
    expect(screen.getByRole('columnheader', { name: LABEL })).toBeInTheDocument();
    expect(within(row).getByText('02 Tiền chi trả cho người cung cấp')).toBeInTheDocument();
    expect(within(row).getByText('03 Tiền chi trả cho người lao động')).toBeInTheDocument();
    expect(within(await rowOf('NV047')).getByText('Không tính')).toBeInTheDocument();
    expect(within(await rowOf('NV063')).getByText('Chưa phân loại')).toBeInTheDocument();
    expect(within(await rowOf('NV001')).queryByText(/Tiền chi trả/)).not.toBeInTheDocument();
  });

  it('H34, E46 shows the lines in the detail, and leaves the field out without a cash line', async () => {
    renderEntries();

    const dialog = await openDetail('NV061');
    expect(within(dialog).getByText(LABEL)).toBeInTheDocument();
    expect(within(dialog).getByText('03 Tiền chi trả cho người lao động')).toBeInTheDocument();
    await press('Đóng', dialog);

    expect(within(await openDetail('NV001')).queryByText(LABEL)).not.toBeInTheDocument();
  });

  it('E48, E56 works the field out again as the accounts change, read only', async () => {
    const asked = renderEntries();
    await rowOf('NV001');
    await press('Thêm nghiệp vụ mẫu');
    const dialog = await screen.findByRole('dialog', { name: 'Thêm nghiệp vụ mẫu' });
    expect(within(dialog).queryByLabelText(LABEL)).not.toBeInTheDocument();

    await press('Thêm dòng', dialog);
    await chooseAccount(dialog, 'Tài khoản Nợ dòng 1', '6427');
    expect(asked).toEqual([]);
    await chooseAccount(dialog, 'Tài khoản Có dòng 1', '1121');
    const field = await within(dialog).findByLabelText(LABEL);
    expect(field).toHaveTextContent('02 Tiền chi trả cho người cung cấp');
    expect(within(dialog).queryByRole('textbox', { name: LABEL })).not.toBeInTheDocument();
    await chooseAccount(dialog, 'Tài khoản Nợ dòng 1', '6421');
    await waitFor(() => expect(field).toHaveTextContent('03 Tiền chi trả cho người lao động'));
    expect(asked.at(-1)).toEqual({
      sampleEntryId: null,
      lines: [{ debitAccountId: 'acc-6421', creditAccountId: 'acc-1121' }],
    });

    await press('Xóa dòng 1', dialog);
    await waitFor(() => expect(within(dialog).queryByLabelText(LABEL)).not.toBeInTheDocument());
  });

  it.each([
    [
      'R59 a failure, with its lookup code (2.3 dòng 12)',
      { status: 500, code: EApiErrorCode.Internal, requestId: 'E20270115-0932' },
      'Hệ thống gặp lỗi, mã tra cứu E20270115-0932. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    ],
    [
      'another working company (2.3 dòng 9)',
      { status: 409, code: EApiErrorCode.WorkingCompanyChanged },
      'Bạn đã chuyển sang pháp nhân khác. Hãy mở lại biểu mẫu ở pháp nhân cần lưu',
    ],
  ])('says why the preview failed and keeps the field: %s', async (_, answer, sentence) => {
    renderEntries();
    server.use(
      http.post('*/api/backend/sample-entries/cash-flow-preview', () =>
        HttpResponse.json(answer, { status: answer.status }),
      ),
    );
    await press('Sửa', await openDetail('NV061'));

    const dialog = await screen.findByRole('dialog', { name: 'Sửa nghiệp vụ mẫu NV061' });
    expect(await within(dialog).findByText(sentence)).toBeInTheDocument();
    expect(within(dialog).getByText(LABEL)).toBeInTheDocument();
    expect(within(dialog).queryByText(/Tiền chi trả/)).not.toBeInTheDocument();
  });

  it('reads the lines again on "Tải lại" when the connection was lost (MSG-CHUNG-35)', async () => {
    renderEntries();
    server.use(
      http.post('*/api/backend/sample-entries/cash-flow-preview', () => HttpResponse.error(), {
        once: true,
      }),
    );
    await press('Sửa', await openDetail('NV061'));
    const dialog = await screen.findByRole('dialog', { name: 'Sửa nghiệp vụ mẫu NV061' });

    expect(
      await within(dialog).findByText(
        'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
      ),
    ).toBeInTheDocument();
    await press('Tải lại', dialog);

    await waitFor(() =>
      expect(within(dialog).getByLabelText(LABEL)).toHaveTextContent(
        '02 Tiền chi trả cho người cung cấp',
      ),
    );
    expect(within(dialog).queryByRole('button', { name: 'Tải lại' })).not.toBeInTheDocument();
  });

  it('H34 opens "Sửa" on the lines of the entry, asked for that entry', async () => {
    const asked = renderEntries();
    await press('Sửa', await openDetail('NV061'));

    const dialog = await screen.findByRole('dialog', { name: 'Sửa nghiệp vụ mẫu NV061' });
    expect(await within(dialog).findByLabelText(LABEL)).toBeInTheDocument();
    await waitFor(() => expect(asked[0]).toMatchObject({ sampleEntryId: 'se-nv061' }));
  });
});
