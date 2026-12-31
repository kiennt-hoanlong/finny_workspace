import {
  EApiErrorCode,
  EControlSettingKey,
  EPermissionAction,
  ERegulationTopic,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  expectDayRefused,
  makeFiscalYear,
  renderFin02App,
  retypeDay,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from '../router';

import type { IAccountingPolicyYear, IAccountingRegulation, IControlSettings } from '@finny/shared';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const ALL = [View, Create, Update, Delete, ChangePolicy];
const REGULATIONS = '/catalogs/accounting-policies';
const CHOICES = `${REGULATIONS}?tab=choices`;

const CONNECTION_LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';

const makeRegulation = (overrides: Partial<IAccountingRegulation> = {}): IAccountingRegulation => ({
  id: 'qc-1',
  documentNo: '01/2027/QC-HL',
  issuedOn: '2027-01-02',
  appliesFrom: '2027-01-02',
  topic: ERegulationTopic.Account,
  content: 'Mở tài khoản chi tiết 64171',
  signedFile: null,
  isMissingFile: true,
  isReferenced: false,
  isReferencedByPolicy: false,
  unlockedAccountCodes: [],
  updatedAt: '2027-01-12T03:05:00.000Z',
  ...overrides,
});

const makeYear = (isApplied: boolean): IAccountingPolicyYear => ({
  fiscalYearId: 'fy-2027',
  year: 2027,
  isApplied,
  choices: POLICY_DEFINITIONS.map((definition) => ({
    key: definition.key,
    value: definition.lawValue,
    legalBasis: definition.legalBasis,
    regulation: null,
    reason: null,
    isFixed: definition.isFixed,
    isLocked: false,
    isAtLaw: isPolicyValueAtLaw(definition.key, definition.lawValue),
    updatedAt: isApplied ? '2027-01-12T03:05:00.000Z' : null,
  })),
});

const makeSettings = (overrides: Partial<IControlSettings> = {}): IControlSettings => ({
  parameters: [
    { key: EControlSettingKey.PeriodLockDeadlineDay, value: 20, pending: null, updatedAt: null },
    { key: EControlSettingKey.FsIssueDeadlineDays, value: 90, pending: null, updatedAt: null },
  ],
  ceoOptions: [
    {
      key: EControlSettingKey.CeoConfirmsThresholdChange,
      value: 1,
      pending: null,
      updatedAt: null,
    },
    { key: EControlSettingKey.ReminderIntervalDays, value: 5, pending: null, updatedAt: null },
  ],
  requiresCeoConfirmation: true,
  canEditCeoOptions: false,
  ...overrides,
});

const serve = ({
  regulations = [makeRegulation()],
  year = makeYear(true),
  settings = makeSettings(),
}: {
  regulations?: IAccountingRegulation[];
  year?: IAccountingPolicyYear;
  settings?: IControlSettings;
} = {}) =>
  server.use(
    http.get('*/api/backend/accounting-regulations', () => HttpResponse.json(regulations)),
    http.get('*/api/backend/accounting-regulations/options', () => HttpResponse.json([])),
    http.get('*/api/backend/fiscal-years', () =>
      HttpResponse.json([makeFiscalYear({ id: 'fy-2027', year: 2027 })]),
    ),
    http.get('*/api/backend/accounting-policies/:id', () => HttpResponse.json(year)),
    http.get('*/api/backend/control-settings', () => HttpResponse.json(settings)),
  );

describe('Chính sách kế toán (FIN-02 UC 4.7)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('H01, H60: lists the regulations with a missing file marked', async () => {
    serve();
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    await screen.findByRole('button', { name: '01/2027/QC-HL' });
    const row = screen.getByRole('row', { name: /01\/2027\/QC-HL/ });
    expect(within(row).getByText('Thiếu tệp')).toBeInTheDocument();
  });

  describe('a lost connection on "Lựa chọn chính sách" (MSG-CHUNG-35)', () => {
    const loseBoth = (): { reads: string[]; restore: () => void } => {
      const reads: string[] = [];
      let isLost = true;
      server.use(
        http.get('*/api/backend/accounting-policies/:id', () => {
          reads.push('year');
          return isLost ? HttpResponse.error() : HttpResponse.json(makeYear(true));
        }),
        http.get('*/api/backend/control-settings', () => {
          reads.push('settings');
          return isLost ? HttpResponse.error() : HttpResponse.json(makeSettings());
        }),
      );
      return {
        reads,
        restore: () => {
          isLost = false;
        },
      };
    };

    it('says it once for the two parts, and "Tải lại" reads both again', async () => {
      serve();
      const { reads, restore } = loseBoth();
      renderFin02App({ routes, route: CHOICES, actions: ALL });

      expect(await screen.findByText(CONNECTION_LOST)).toBeInTheDocument();
      expect(reads.sort()).toEqual(['settings', 'year']);
      expect(screen.getAllByRole('button', { name: 'Tải lại' })).toHaveLength(1);
      restore();
      await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));

      expect(await screen.findByText('Tham số kiểm soát')).toBeInTheDocument();
      expect(screen.queryByText(CONNECTION_LOST)).not.toBeInTheDocument();
      const again = reads.slice(2);
      expect(again).toEqual(expect.arrayContaining(['settings', 'year']));
    });

    it('keeps the part that came when only the other is lost', async () => {
      serve();
      server.use(http.get('*/api/backend/control-settings', () => HttpResponse.error()));
      renderFin02App({ routes, route: CHOICES, actions: ALL });

      expect(await screen.findByText(CONNECTION_LOST)).toBeInTheDocument();
      expect(await screen.findByRole('table')).toBeInTheDocument();
    });
  });

  it('E05: a company without regulations is told how to start', async () => {
    serve({ regulations: [] });
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    expect(
      await screen.findByText(
        'Hoàn Long chưa có quy chế hạch toán kế toán. Bấm Thêm quy chế để khai báo',
      ),
    ).toBeInTheDocument();
  });

  it('E53 (QT-93 j): a filter with no match says so in the common words', async () => {
    serve();
    server.use(
      http.get('*/api/backend/accounting-regulations', ({ request }) =>
        HttpResponse.json(new URL(request.url).searchParams.has('topic') ? [] : [makeRegulation()]),
      ),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });
    await screen.findByRole('row', { name: /01\/2027\/QC-HL/ });

    await userEvent.click(screen.getByRole('combobox', { name: 'Chủ đề' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Chứng từ' }));

    expect(
      await screen.findByText('Không tìm thấy quy chế phù hợp. Hãy đổi từ khóa hoặc bộ lọc'),
    ).toBeInTheDocument();
  });

  it('H63: the form names the company "Pháp nhân"', async () => {
    serve();
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    await userEvent.click(await screen.findByRole('button', { name: 'Thêm quy chế' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('Pháp nhân')).toHaveValue('Hoàn Long');
  });

  it('3c: an empty field is named under it and nothing is sent', async () => {
    serve({ regulations: [] });
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    await userEvent.click(await screen.findByRole('button', { name: 'Thêm quy chế' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Số văn bản'), '01/2027/QC-HL');
    await userEvent.type(within(dialog).getByLabelText('Nội dung'), 'Nội dung');
    await userEvent.click(within(dialog).getByLabelText('Chủ đề'));
    await userEvent.click(await screen.findByRole('option', { name: 'Tài khoản' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText('Chưa nhập Ngày ban hành. Hãy nhập Ngày ban hành'),
    ).toBeInTheDocument();
  });

  it('R111: every empty field is marked and named by one "Lưu"', async () => {
    serve({ regulations: [] });
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm quy chế' }));
    const dialog = await screen.findByRole('dialog');

    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    const labels = ['Số văn bản', 'Ngày ban hành', 'Áp dụng từ', 'Chủ đề', 'Nội dung'];
    await within(dialog).findByText(/^Chưa nhập Số văn bản/);
    labels.forEach((label) => {
      expect(
        within(dialog).getByText(new RegExp(`^Chưa (nhập|chọn) ${label}\\. Hãy \\1 ${label}$`)),
      ).toBeInTheDocument();
      expect(within(dialog).getAllByLabelText(label)[0]).toBeInvalid();
    });
  });

  it('R07, R112: the number box stops at 50 characters and says when a paste was cut', async () => {
    serve({ regulations: [] });
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm quy chế' }));
    const dialog = await screen.findByRole('dialog');
    const number = within(dialog).getByLabelText('Số văn bản');
    await userEvent.type(number, 'A'.repeat(51));
    expect(number).toHaveValue('A'.repeat(50));

    await userEvent.clear(number);
    await userEvent.paste('B'.repeat(60));

    expect(number).toHaveValue('B'.repeat(50));
    expect(
      await within(dialog).findByText(
        'Số văn bản tối đa 50 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeInTheDocument();
  });

  it('R01, R67 (3a): a number taken is shown under its field and the form stays', async () => {
    serve();
    server.use(
      http.patch('*/api/backend/accounting-regulations/:id', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.FieldsRejected,
            message: 'refused',
            fieldErrors: [
              {
                field: 'documentNo',
                code: EApiErrorCode.RegulationDocumentNoTaken,
                mentions: ['02/2027/QC-HL', 'Hoàn Long'],
              },
            ],
          },
          { status: 400 },
        ),
      ),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    const row = await screen.findByRole('row', { name: /01\/2027\/QC-HL/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    const number = within(dialog).getByLabelText('Số văn bản');
    await userEvent.clear(number);
    await userEvent.type(number, '02/2027/QC-HL');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText(
        'Số văn bản 02/2027/QC-HL đã có ở Hoàn Long. Hãy nhập số văn bản khác',
      ),
    ).toBeInTheDocument();
    expect(number).toHaveValue('02/2027/QC-HL');
  });

  it('H05: the signed file goes through the regulation upload route once, then is sent by id', async () => {
    serve();
    let uploads = 0;
    const saved: unknown[] = [];
    server.use(
      http.post('*/api/backend/accounting-regulations/attachments/upload', () => {
        uploads += 1;
        return HttpResponse.json(
          { storedFileId: 'f-reg', fileName: 'ban-ky.pdf', byteSize: 3, duplicateOf: null },
          { status: 201 },
        );
      }),
      http.patch('*/api/backend/accounting-regulations/:id', async ({ request }) => {
        saved.push(await request.json());
        return saved.length === 1
          ? HttpResponse.json({ code: EApiErrorCode.Internal, message: 'x' }, { status: 500 })
          : HttpResponse.json(makeRegulation());
      }),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    const row = await screen.findByRole('row', { name: /01\/2027\/QC-HL/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.upload(
      within(dialog).getByLabelText('Tệp văn bản đã ký'),
      new File(['pdf'], 'ban-ky.pdf', { type: 'application/pdf' }),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(saved).toHaveLength(1));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(saved).toHaveLength(2));
    expect(saved[1]).toMatchObject({ signedFileId: 'f-reg' });
    expect(uploads).toBe(1);
  });

  it('R70 (MSG-CHUNG-35): a file whose upload is lost is asked for again, never sent again by itself', async () => {
    const saved = vi.fn();
    let uploads = 0;
    serve();
    server.use(
      http.post('*/api/backend/accounting-regulations/attachments/upload', () => {
        uploads += 1;
        return HttpResponse.error();
      }),
      http.patch('*/api/backend/accounting-regulations/:id', saved),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });
    const row = await screen.findByRole('row', { name: /01\/2027\/QC-HL/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Nội dung'), ' mới');
    await userEvent.upload(
      within(dialog).getByLabelText('Tệp văn bản đã ký'),
      new File(['pdf'], 'ban-ky.pdf', { type: 'application/pdf' }),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findByText(CONNECTION_LOST)).toBeInTheDocument();
    expect(within(dialog).getAllByRole('alert')).toHaveLength(1);
    const openBox = vi.spyOn(HTMLInputElement.prototype, 'click').mockReturnValue();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tải lại' }));

    expect(openBox.mock.contexts).toEqual([within(dialog).getByLabelText('Tệp văn bản đã ký')]);
    openBox.mockRestore();
    expect(within(dialog).queryByText('ban-ky.pdf')).not.toBeInTheDocument();
    expect(within(dialog).queryByText(CONNECTION_LOST)).not.toBeInTheDocument();
    expect(within(dialog).getByLabelText('Nội dung')).toHaveValue(
      'Mở tài khoản chi tiết 64171 mới',
    );
    expect(uploads).toBe(1);
    expect(saved).not.toHaveBeenCalled();
  });

  it('R05 (3f): a file over 20 MB is not taken and "Lưu" keeps the form open', async () => {
    serve();
    const sent: string[] = [];
    server.use(
      http.post('*/api/backend/accounting-regulations/attachments/upload', () => {
        sent.push('upload');
        return HttpResponse.json({}, { status: 500 });
      }),
      http.patch('*/api/backend/accounting-regulations/:id', () => {
        sent.push('save');
        return HttpResponse.json(makeRegulation());
      }),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    const row = await screen.findByRole('row', { name: /01\/2027\/QC-HL/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    const tooLarge = new File(['x'], 'qua-lon.pdf', { type: 'application/pdf' });
    Object.defineProperty(tooLarge, 'size', { value: 20 * 1024 * 1024 + 1 });
    await userEvent.upload(within(dialog).getByLabelText('Tệp văn bản đã ký'), tooLarge);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText(
        'Tệp qua-lon.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(sent).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ tệp' }));
    expect(within(dialog).queryByText(/lớn hơn 20 MB/)).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    await waitFor(() => expect(sent).toEqual(['save']));
  });

  it.each([
    [
      'R08 (3b)',
      { isReferenced: true, isReferencedByPolicy: true, unlockedAccountCodes: ['4132'] },
      'Quy chế đang được lựa chọn chính sách dẫn chiếu nên không xóa được. Hãy đổi quy chế dẫn chiếu của lựa chọn trước',
    ],
    [
      'R09 (issue #27)',
      { isReferenced: true, unlockedAccountCodes: ['4132'] },
      'Quy chế 01/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 4132 nên không xóa được. Hãy giữ quy chế này',
    ],
    [
      'R68 (QT-34 b)',
      { isReferenced: true, unlockedAccountCodes: ['136', '1361', '336'] },
      'Quy chế 01/2027/QC-HL đang là căn cứ bỏ Khóa ghi sổ của tài khoản 136 và 2 tài khoản khác nên không xóa được. Hãy giữ quy chế này',
    ],
  ])(
    '%s: a referenced regulation is refused without the delete question',
    async (_case, refs, text) => {
      serve({ regulations: [makeRegulation(refs)] });
      renderFin02App({ routes, route: REGULATIONS, actions: ALL });

      const row = await screen.findByRole('row', { name: /01\/2027\/QC-HL/ });
      await userEvent.click(within(row).getByRole('button', { name: 'Xóa' }));

      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(screen.queryByText(/Việc này không hoàn tác được/)).not.toBeInTheDocument();
    },
  );

  it('R25, R54: the signed file is a PDF or a photo that opens; else it is said under the field', async () => {
    serve();
    const saved: unknown[] = [];
    server.use(
      http.post('*/api/backend/accounting-regulations/attachments/upload', () =>
        HttpResponse.json(
          { code: EApiErrorCode.UploadFileInvalid, message: 'x', mentions: ['quy-che.pdf'] },
          { status: 400 },
        ),
      ),
      http.patch('*/api/backend/accounting-regulations/:id', async ({ request }) => {
        saved.push(await request.json());
        return HttpResponse.json(makeRegulation());
      }),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });
    const row = await screen.findByRole('row', { name: /01\/2027\/QC-HL/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');

    await userEvent.upload(
      within(dialog).getByLabelText('Tệp văn bản đã ký'),
      new File(['x'], 'bang-ke.docx'),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    expect(
      await within(dialog).findByText(
        'Tệp bang-ke.docx không đúng loại. Hãy chọn tệp PDF, JPG, JPEG hoặc PNG',
      ),
    ).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ tệp' }));
    await userEvent.upload(
      within(dialog).getByLabelText('Tệp văn bản đã ký'),
      new File(['pdf'], 'quy-che.pdf'),
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    const sentence = 'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác';
    expect(await within(dialog).findByText(sentence)).toBeInTheDocument();
    expect(within(dialog).getAllByText(sentence)).toHaveLength(1);
    expect(saved).toEqual([]);
  });

  it('H06, H61 (QT-93 b, d): after a delete the row above is selected', async () => {
    const rows = ['01', '02', '03'].map((no) =>
      makeRegulation({ id: `qc-${no}`, documentNo: `${no}/2027/QC-HL` }),
    );
    const db = { rows };
    serve();
    server.use(
      http.get('*/api/backend/accounting-regulations', () => HttpResponse.json(db.rows)),
      http.delete('*/api/backend/accounting-regulations/:id', ({ params }) => {
        db.rows = db.rows.filter((row) => row.id !== params.id);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    const middle = await screen.findByRole('row', { name: /02\/2027\/QC-HL/ });
    await userEvent.click(within(middle).getByRole('button', { name: 'Xóa' }));
    const question = await screen.findByRole('dialog');
    expect(question).toHaveTextContent('Xóa quy chế 02/2027/QC-HL? Việc này không hoàn tác được');
    await userEvent.click(within(question).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText('Đã xóa quy chế 02/2027/QC-HL')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('row', { name: /01\/2027\/QC-HL/ })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
  });

  it('H03: the detail offers Sửa and Xóa to whoever holds the cells', async () => {
    serve();
    server.use(
      http.get('*/api/backend/accounting-regulations/:id', () =>
        HttpResponse.json({
          ...makeRegulation(),
          policyChoices: [],
          accounts: [],
          replacedFiles: [],
        }),
      ),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });

    await userEvent.click(await screen.findByRole('button', { name: '01/2027/QC-HL' }));
    const dialog = await screen.findByRole('dialog');

    expect(await within(dialog).findByRole('button', { name: 'Sửa' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Xóa' })).toBeInTheDocument();
  });

  it('H15 (issue #26): the threshold takes a grouped amount and sends its digits', async () => {
    const sent = vi.fn();
    serve();
    server.use(
      http.get('*/api/backend/accounting-regulations/options', () =>
        HttpResponse.json([
          { id: 'qc-1', documentNo: '01/2027/QC-HL', topic: 'OTHER', isMissingFile: false },
        ]),
      ),
      http.patch('*/api/backend/accounting-policies/:id/:key', async ({ request }) => {
        sent(await request.json());
        return HttpResponse.json(makeYear(true));
      }),
    );
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    const row = await screen.findByRole('row', { name: /Ngưỡng ghi nhận tài sản cố định/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('đồng, dùng trên 1 năm')).toBeInTheDocument();
    await userEvent.clear(within(dialog).getByLabelText('Giá trị'));
    await userEvent.type(within(dialog).getByLabelText('Giá trị'), '50.000.000');
    await userEvent.click(within(dialog).getByLabelText('Quy chế dẫn chiếu'));
    await userEvent.click(await screen.findByRole('option', { name: '01/2027/QC-HL' }));
    await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Tài sản lớn');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    await waitFor(() =>
      expect(sent).toHaveBeenCalledWith(expect.objectContaining({ value: '50000000' })),
    );
  });

  it('R65 (5e): a value off the law without a reason is told so under "Lý do"', async () => {
    serve();
    server.use(
      http.get('*/api/backend/accounting-regulations/options', () =>
        HttpResponse.json([
          { id: 'qc-1', documentNo: '01/2027/QC-HL', topic: 'OTHER', isMissingFile: false },
        ]),
      ),
      http.patch('*/api/backend/accounting-policies/:id/:key', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.FieldsRejected,
            message: 'refused',
            fieldErrors: [
              { field: 'reason', code: EApiErrorCode.PolicyReasonRequired, mentions: [] },
            ],
          },
          { status: 400 },
        ),
      ),
    );
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    const row = await screen.findByRole('row', { name: /Số tháng phân bổ công cụ dụng cụ/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Giá trị'));
    await userEvent.type(within(dialog).getByLabelText('Giá trị'), '24');
    await userEvent.click(within(dialog).getByLabelText('Quy chế dẫn chiếu'));
    await userEvent.click(await screen.findByRole('option', { name: '01/2027/QC-HL' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
  });

  it('H20 (4a): without "Đổi chính sách" a parameter has no Sửa', async () => {
    serve();
    renderFin02App({ routes, route: CHOICES, actions: [View] });

    const row = await screen.findByRole('row', { name: /Hạn khóa kỳ, ngày của tháng sau/ });
    expect(within(row).queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
  });

  it('H22: once sent, the parameter shows its new value waiting', async () => {
    const db = { settings: makeSettings() };
    serve();
    server.use(
      http.get('*/api/backend/control-settings', () => HttpResponse.json(db.settings)),
      http.patch('*/api/backend/control-settings/parameters/:key', () => {
        db.settings = makeSettings({
          parameters: [
            {
              key: EControlSettingKey.PeriodLockDeadlineDay,
              value: 20,
              pending: { requestId: 'r-1', value: 15, canWithdraw: true },
              updatedAt: null,
            },
            {
              key: EControlSettingKey.FsIssueDeadlineDays,
              value: 90,
              pending: null,
              updatedAt: null,
            },
          ],
        });
        return HttpResponse.json(db.settings);
      }),
    );
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    const row = await screen.findByRole('row', { name: /Hạn khóa kỳ, ngày của tháng sau/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Giá trị mới'));
    await userEvent.type(within(dialog).getByLabelText('Giá trị mới'), '15');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));
    const send = await screen.findByRole('dialog');
    await userEvent.type(within(send).getByLabelText(/Lý do/), 'Rút ngắn');
    await userEvent.click(within(send).getByRole('button', { name: 'Gửi' }));

    expect(
      await screen.findByRole('row', { name: /Hạn khóa kỳ, ngày của tháng sau.*Chờ xác nhận/ }),
    ).toBeInTheDocument();
  });

  it('R11: someone with View only sees no add, edit or delete', async () => {
    serve();
    renderFin02App({ routes, route: REGULATIONS, actions: [View] });

    await screen.findByRole('button', { name: '01/2027/QC-HL' });
    expect(screen.queryByRole('button', { name: 'Thêm quy chế' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xóa' })).not.toBeInTheDocument();
  });

  it('H10, H11: a year not applied shows the suggestion, then applies it', async () => {
    const applied = vi.fn();
    serve({ year: makeYear(false) });
    server.use(
      http.post('*/api/backend/accounting-policies/:id/apply', () => {
        applied();
        return HttpResponse.json(makeYear(true));
      }),
    );
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    expect(
      await screen.findByText(
        'Năm 2027 chưa áp dụng lựa chọn chính sách. Đang hiện giá trị đề xuất. Bấm Áp dụng cho năm để dùng',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('11 lựa chọn · 2 đã khóa')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Áp dụng cho năm' }));

    await waitFor(() => expect(applied).toHaveBeenCalledTimes(1));
    expect(
      await screen.findByText('Đã áp dụng lựa chọn chính sách năm 2027 cho Hoàn Long'),
    ).toBeInTheDocument();
  });

  it.each([
    ['"Xem" alone', [View]],
    ['"Sửa"', [View, Update]],
  ])(
    'H64: a year not applied does not tell %s to press a button it has not',
    async (_case, actions) => {
      serve({ year: makeYear(false) });
      renderFin02App({ routes, route: CHOICES, actions });

      expect(
        await screen.findByText(
          'Năm 2027 chưa áp dụng lựa chọn chính sách. Đang hiện giá trị đề xuất',
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText(/Bấm Áp dụng cho năm/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Áp dụng cho năm' })).not.toBeInTheDocument();
    },
  );

  it('E55 (MSG-CHUNG-20): a text value stops at 500 characters; a longer paste is cut and says so', async () => {
    serve();
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    const row = await screen.findByRole('row', { name: /^Tỷ giá ghi sổ khi thu nợ, trả nợ/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    const value = within(dialog).getByLabelText('Giá trị');
    await userEvent.clear(value);
    await userEvent.click(value);
    await userEvent.paste('a'.repeat(600));

    expect(value).toHaveValue('a'.repeat(500));
    expect(
      within(dialog).getByText(
        'Tỷ giá ghi sổ khi thu nợ, trả nợ tối đa 500 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại',
      ),
    ).toBeInTheDocument();
    await userEvent.type(value, 'b');
    expect(value).toHaveValue('a'.repeat(500));
  });

  it('R21 (4a): without "Đổi chính sách" the choices are read only', async () => {
    serve();
    renderFin02App({ routes, route: CHOICES, actions: [View, Update] });

    expect(
      await screen.findByText(
        'Bạn không có quyền đổi chính sách kế toán tại Hoàn Long. Hãy liên hệ quản trị viên',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Áp dụng cho năm' })).not.toBeInTheDocument();
  });

  it('H22, H62: with the confirmation on, saving a parameter opens the send dialog', async () => {
    serve();
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    const row = await screen.findByRole('row', { name: /Hạn khóa kỳ, ngày của tháng sau/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('Lý do')).not.toBeInTheDocument();
    await userEvent.clear(within(dialog).getByLabelText('Giá trị mới'));
    await userEvent.type(within(dialog).getByLabelText('Giá trị mới'), '15');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByRole('button', { name: 'Gửi' })).toBeInTheDocument();
    // Bảng 3.3 dòng 7.
    expect(
      screen.getByText('Giá trị cũ vẫn dùng cho tới khi Tổng giám đốc xác nhận'),
    ).toBeInTheDocument();
  });

  it.each([
    ['empty', ''],
    ['of blanks only', '   '],
  ])('R63 (3a): a reason %s is told under "Lý do" and nothing is sent', async (_case, reason) => {
    const sent = vi.fn();
    serve({ settings: makeSettings({ requiresCeoConfirmation: false }) });
    server.use(
      http.patch('*/api/backend/control-settings/parameters/:key', () => {
        sent();
        return HttpResponse.json(makeSettings());
      }),
    );
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    const row = await screen.findByRole('row', { name: /Hạn khóa kỳ, ngày của tháng sau/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Giá trị mới'));
    await userEvent.type(within(dialog).getByLabelText('Giá trị mới'), '15');
    await userEvent.click(within(dialog).getByLabelText('Lý do'));
    await userEvent.paste(reason);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(await within(dialog).findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
    expect(sent).not.toHaveBeenCalled();
  });

  it('R41, R63 (3a, MSG-CHUNG-20): a pasted reason over 1.000 characters is cut and says so', async () => {
    serve({ settings: makeSettings({ requiresCeoConfirmation: false }) });
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    const row = await screen.findByRole('row', { name: /Hạn khóa kỳ, ngày của tháng sau/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Giá trị mới'));
    await userEvent.type(within(dialog).getByLabelText('Giá trị mới'), '15');
    await userEvent.click(within(dialog).getByLabelText('Lý do'));
    await userEvent.paste('a'.repeat(1001));

    expect(within(dialog).getByLabelText('Lý do')).toHaveValue('a'.repeat(1000));
    expect(
      within(dialog).getByText('Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('R40 (3a): a lock deadline outside 1 to 28 is refused before it is sent', async () => {
    serve({ settings: makeSettings({ requiresCeoConfirmation: false }) });
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    const row = await screen.findByRole('row', { name: /Hạn khóa kỳ, ngày của tháng sau/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.clear(within(dialog).getByLabelText('Giá trị mới'));
    await userEvent.type(within(dialog).getByLabelText('Giá trị mới'), '29');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    expect(
      await within(dialog).findByText('Hạn khóa kỳ phải từ 1 đến 28. Hãy nhập lại'),
    ).toBeInTheDocument();
  });

  it('H30 (2a): someone who is not a CEO sees the CEO options as view only', async () => {
    serve();
    renderFin02App({ routes, route: CHOICES, actions: ALL });

    expect(
      await screen.findByText('Chỉ Tổng giám đốc của Hoàn Long đổi được lựa chọn này'),
    ).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /Số ngày nhắc lại/ });
    expect(within(row).getByRole('button', { name: 'Sửa' })).toBeDisabled();
  });

  it('US-04 R80 (MSG-CHUNG-16): both dates that do not exist are told apart from empty ones', async () => {
    const bodies: unknown[] = [];
    serve();
    server.use(
      http.patch('*/api/backend/accounting-regulations/:id', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(makeRegulation());
      }),
    );
    renderFin02App({ routes, route: REGULATIONS, actions: ALL });
    const row = await screen.findByRole('row', { name: /01\/2027\/QC-HL/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Sửa' }));
    const dialog = await screen.findByRole('dialog');
    const issuedOn = within(dialog).getByRole('textbox', { name: 'Ngày ban hành' });
    const appliesFrom = within(dialog).getByRole('textbox', { name: 'Áp dụng từ' });
    await retypeDay(issuedOn, '31/06/2027');
    await retypeDay(appliesFrom, '31/0');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    await expectDayRefused(issuedOn, 'Ngày ban hành', '31/06/2027');
    await expectDayRefused(appliesFrom, 'Áp dụng từ', '31/0');
    expect(within(dialog).getAllByRole('alert')).toHaveLength(2);
    expect(bodies).toEqual([]);
  });
});
