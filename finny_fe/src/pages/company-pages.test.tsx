import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  companyDetailFixture,
  hoanLongFixture,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { routes } from '../router';

import type { ICompanyDetail } from '@finny/shared';

const VIEW = composePermissionCode(EAuditModule.Fin01, EPermissionAction.View);
const MDR_PATH = `/system/companies/${companyDetailFixture.id}`;
const NO_ACTIONS = {
  canEdit: false,
  canUploadEvidence: false,
  canDeactivate: false,
  canReactivate: false,
};
const S1F =
  'Chưa có tệp căn cứ hợp lệ cho Được kiêm nhiệm. Hãy tải lên văn bản doanh nghiệp tự xác nhận, dạng PDF hoặc ảnh, tối đa 20 MB';

/** The whole app at `route`, on a desktop, for an administrator working at Hoàn Long. */
const renderApp = (route: string, permissions = [VIEW]) => {
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany: hoanLongFixture, permissions }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

const answerDetail = (company: ICompanyDetail): void => {
  server.use(http.get('*/api/backend/companies/:id', () => HttpResponse.json(company)));
};

/** Records the bodies sent to `method path` and answers with `answer`. */
const recordWrites = (
  method: 'post' | 'patch',
  path: string,
  answer: () => Response = () => HttpResponse.json(companyDetailFixture),
): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http[method](path, async ({ request }) => {
      bodies.push(await request.json());
      return answer();
    }),
  );
  return bodies;
};

const refuseFields = (fieldErrors: unknown[]) => () =>
  HttpResponse.json({ code: EApiErrorCode.FieldsRejected, fieldErrors }, { status: 400 });

const press = async (name: string): Promise<void> =>
  userEvent.click(await screen.findByRole('button', { name }));

const choose = async (field: string, option: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

describe('company pages', () => {
  beforeAll(stubModalDialogs);

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('the list', () => {
    it('shows the columns of frame 736:265657, in the order of the codes (H01, B10)', async () => {
      renderApp('/system/companies');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Pháp nhân' }),
      ).toBeInTheDocument();
      const table = await screen.findByRole('table');
      const [header, hoanLong, mindra] = within(table).getAllByRole('row');
      expect(header).toHaveTextContent(
        'MãTênMã số thuếCông ty mẹTỷ lệ sở hữu (%)Được kiêm nhiệmTrạng thái',
      );
      // The root company has no ratio: empty.
      expect(hoanLong).toHaveTextContent(/^HLCông ty Hoàn Long0101234567CóĐang hoạt động$/);
      // Not marked: empty. Inactive: the design draws no label yet (plan B6).
      expect(mindra).toHaveTextContent(/^MDRCông ty TNHH Mindra0109876543HL92,00$/);
      expect(within(table).getByRole('link', { name: 'Công ty TNHH Mindra' })).toHaveAttribute(
        'href',
        MDR_PATH,
      );
      const tabs = screen.getByRole('navigation', { name: 'Quản trị' });
      expect(within(tabs).getByRole('link', { current: 'page' })).toHaveTextContent('Pháp nhân');
    });

    it('offers "Thêm pháp nhân" only when the backend says so (2a, R01)', async () => {
      server.use(
        http.get('*/api/backend/companies/actions', () => HttpResponse.json({ canCreate: false })),
      );
      renderApp('/system/companies');

      await screen.findByRole('table');
      expect(screen.queryByRole('button', { name: 'Thêm pháp nhân' })).not.toBeInTheDocument();
    });

    it('is closed to a user without View on FIN-01 (R02)', async () => {
      renderApp('/system/companies', []);

      expect(
        await screen.findByText('Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên'),
      ).toBeInTheDocument();
    });
  });

  describe('the company page', () => {
    it('shows the general information and the evidence files as drawn (H03)', async () => {
      renderApp(MDR_PATH);

      expect(
        await screen.findByRole('heading', { level: 1, name: 'MDR · Công ty TNHH Mindra' }),
      ).toBeInTheDocument();
      expect(screen.getByText('Đang hoạt động', { selector: 'span' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Thông tin chung' })).toBeInTheDocument();
      expect(screen.getAllByRole('tab')).toHaveLength(1);
      const info = screen.getByRole('region', { name: 'Thông tin chung' });
      expect(info).toHaveTextContent('Tỷ lệ sở hữu của công ty mẹ92,00%');
      expect(info).toHaveTextContent('Công ty mẹHL · Hoàn Long');
      expect(info).toHaveTextContent('Chế độ kế toánThông tư 99');
      expect(info).toHaveTextContent('Kế toán trưởngNguyễn Minh Khoa');
      expect(info).toHaveTextContent('Được kiêm nhiệmCó');
      const files = screen.getByRole('region', { name: 'Tệp căn cứ' });
      expect(files).toHaveTextContent(
        'Tệp mới ở trên. Tải nhầm thì tải tệp đúng lên, không gỡ tệp',
      );
      const [, newest, oldest] = within(files).getAllByRole('row');
      expect(newest).toHaveTextContent(
        'Xac-nhan-sieu-nho-2027-ban-ky.pdf10/01/2027Trần Đức ToànĐang dùng',
      );
      expect(oldest).toHaveTextContent(/^Xac-nhan-sieu-nho-2027.pdf04\/01\/2027Trần Đức Toàn$/);
    });

    it('shows the buttons the backend allows, never one the design has no dialog for (H03, B3, B4)', async () => {
      renderApp(MDR_PATH);

      await screen.findByRole('heading', { level: 1 });
      const buttons = screen
        .getAllByRole('button')
        .map((button) => button.textContent)
        .filter((text) => ['Sửa', 'Ngừng hoạt động', 'Tải tệp căn cứ', 'Mở'].includes(text));
      expect(buttons).toEqual(['Sửa', 'Ngừng hoạt động']);
    });

    it('shows no write button when the backend allows none (R01, R13, R20)', async () => {
      answerDetail({ ...companyDetailFixture, actions: NO_ACTIONS });
      renderApp(MDR_PATH);

      await screen.findByRole('heading', { level: 1 });
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Ngừng hoạt động' })).not.toBeInTheDocument();
    });

    it('says the company does not exist for an unknown id', async () => {
      server.use(
        http.get('*/api/backend/companies/:id', () =>
          HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 }),
        ),
      );
      renderApp('/system/companies/unknown');

      expect(
        await screen.findByRole('heading', { name: 'Không tìm thấy trang' }),
      ).toBeInTheDocument();
    });
  });

  describe('"Thêm pháp nhân"', () => {
    const openDialog = async (): Promise<HTMLElement> => {
      renderApp('/system/companies');
      await press('Thêm pháp nhân');
      return screen.getByRole('dialog', { name: 'Thêm pháp nhân' });
    };

    it('has the fields the design draws, VND read-only (H04)', async () => {
      const dialog = await openDialog();

      expect(dialog).toHaveTextContent(
        'Đồng tiền hạch toán VND, chế độ kế toán Thông tư 99 điền sẵn, không đổi được.',
      );
      expect(screen.getByLabelText('Đồng tiền hạch toán')).toHaveValue('VND');
      expect(screen.getByLabelText('Đồng tiền hạch toán')).toHaveAttribute('readonly');
      expect(screen.queryByLabelText('Địa chỉ')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Kế toán trưởng')).not.toBeInTheDocument();
      expect(screen.queryByText('Tệp căn cứ')).not.toBeInTheDocument();
    });

    it('adds the company with a dot in the ratio, then closes (H04)', async () => {
      const bodies = recordWrites('post', '*/api/backend/companies');
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã pháp nhân'), 'MDB');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra Bắc');
      await userEvent.type(screen.getByLabelText('Tên viết tắt'), 'Mindra Bắc');
      await userEvent.type(screen.getByLabelText('Mã số thuế'), '0109876543-001');
      await choose('Công ty mẹ', 'HL · Hoàn Long');
      await userEvent.type(screen.getByLabelText('Tỷ lệ sở hữu của công ty mẹ (%)'), '92,00');
      await press('Lưu');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(bodies).toEqual([
        {
          code: 'MDB',
          name: 'Công ty Mindra Bắc',
          shortName: 'Mindra Bắc',
          taxCode: '0109876543-001',
          parentId: hoanLongFixture.id,
          ownershipRatio: '92.00',
          isDualRoleAllowed: false,
        },
      ]);
    });

    it('marks the missing fields and a wrong tax code before sending (4a, 4d, R03, R09)', async () => {
      const bodies = recordWrites('post', '*/api/backend/companies');
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã số thuế'), '010987654');
      await press('Lưu');

      const alerts = (await screen.findAllByRole('alert')).map((alert) => alert.textContent);
      expect(alerts).toEqual([
        'Chưa nhập Mã pháp nhân. Hãy nhập đủ các trường bắt buộc',
        'Chưa nhập Tên. Hãy nhập đủ các trường bắt buộc',
        'Mã số thuế không hợp lệ. Hãy nhập 10 chữ số, hoặc 13 chữ số dạng 0109876543-001',
      ]);
      expect(screen.getByLabelText('Tên')).toHaveAttribute('aria-invalid', 'true');
      expect(bodies).toEqual([]);
    });

    it('asks for an evidence file once marked "Được kiêm nhiệm" (S1f, R14)', async () => {
      const bodies = recordWrites('post', '*/api/backend/companies');
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã pháp nhân'), 'MDB');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra Bắc');
      await userEvent.click(screen.getByLabelText('Được kiêm nhiệm'));

      expect(screen.getByText('Kéo tệp vào đây hoặc bấm để chọn')).toBeInTheDocument();
      await press('Lưu');
      expect(await screen.findByRole('alert')).toHaveTextContent(S1F);
      expect(bodies).toEqual([]);
    });

    it('says the code is taken under the code (4b, R04)', async () => {
      recordWrites(
        'post',
        '*/api/backend/companies',
        refuseFields([{ field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: [] }]),
      );
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã pháp nhân'), 'MDR');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra');
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Mã pháp nhân đã được dùng. Hãy chọn mã khác',
      );
      expect(screen.getByRole('dialog', { name: 'Thêm pháp nhân' })).toBeInTheDocument();
    });

    it('stays open and says nothing for a refusal the design has no sentence for (B1)', async () => {
      const bodies = recordWrites(
        'post',
        '*/api/backend/companies',
        refuseFields([
          { field: 'taxCode', code: EApiErrorCode.CompanyTaxCodeTaken, mentions: ['MDR'] },
          { field: 'parentId', code: EApiErrorCode.CompanyParentRequired, mentions: [] },
        ]),
      );
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã pháp nhân'), 'MDB');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra Bắc');
      await press('Lưu');

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(screen.getByRole('dialog', { name: 'Thêm pháp nhân' })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  describe('"Sửa pháp nhân"', () => {
    const openDialog = async (): Promise<HTMLElement> => {
      renderApp(MDR_PATH);
      await press('Sửa');
      return screen.findByRole('dialog', { name: 'Sửa pháp nhân MDR' });
    };

    it("is filled with the company, the code, the company's currency and the regime read-only (H09, S1a)", async () => {
      const dialog = await openDialog();

      expect(within(dialog).getByText('Công ty TNHH Mindra')).toBeInTheDocument();
      expect(await screen.findByLabelText('Mã pháp nhân')).toHaveAttribute('readonly');
      expect(screen.getByLabelText('Chế độ kế toán')).toHaveValue('Thông tư 99');
      expect(screen.getByLabelText('Tỷ lệ sở hữu của công ty mẹ (%)')).toHaveValue('92,00');
      const currency = screen.getByRole('textbox', { name: 'Đồng tiền hạch toán' });
      expect(currency).toHaveValue(companyDetailFixture.currency);
      expect(currency).toHaveAttribute('readonly');
      expect(currency).not.toBeRequired();
      expect(screen.queryByRole('combobox', { name: 'Đồng tiền hạch toán' })).toBeNull();
      expect(screen.getByRole('combobox', { name: 'Công ty mẹ' })).toHaveTextContent(
        'HL · Hoàn Long',
      );
      expect(screen.getByRole('combobox', { name: 'Kế toán trưởng' })).toHaveTextContent(
        'Nguyễn Minh Khoa',
      );
      expect(screen.getByLabelText('Được kiêm nhiệm')).toBeChecked();
      expect(dialog).toHaveTextContent(
        'Xac-nhan-sieu-nho-2027-ban-ky.pdfTệp căn cứ đang dùng · PDF, 312 KB · tệp mới tải ở trang chi tiết pháp nhân',
      );
    });

    it('saves every field with the version it was opened with, then closes (H09, H10)', async () => {
      const bodies = recordWrites('patch', '*/api/backend/companies/:id');
      await openDialog();
      const address = await screen.findByLabelText('Địa chỉ');
      await userEvent.clear(address);
      await userEvent.type(address, '1 Láng Hạ');
      await choose('Người đại diện theo pháp luật', 'Hiệp');
      await press('Lưu');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(bodies).toEqual([
        {
          name: 'Công ty TNHH Mindra',
          shortName: 'Mindra',
          taxCode: '0109876543',
          address: '1 Láng Hạ',
          parentId: hoanLongFixture.id,
          ownershipRatio: '92.00',
          chiefAccountantId: 'u-kt',
          legalRepresentativeId: 'u-hiep',
          isDualRoleAllowed: true,
          updatedAt: companyDetailFixture.updatedAt,
        },
      ]);
      expect(bodies[0]).not.toHaveProperty('currency');
    });

    it('says who lacks the chief accountant role under the field (S1b, R10)', async () => {
      recordWrites(
        'patch',
        '*/api/backend/companies/:id',
        refuseFields([
          {
            field: 'chiefAccountantId',
            code: EApiErrorCode.ChiefAccountantRoleMissing,
            mentions: ['Phạm Thị Lan'],
          },
        ]),
      );
      await openDialog();
      await screen.findByLabelText('Địa chỉ');
      await choose('Kế toán trưởng', 'Phạm Thị Lan');
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Phạm Thị Lan chưa giữ vai trò Kế toán trưởng tại pháp nhân này. Hãy gán vai trò trước khi chọn',
      );
    });

    it('shows no evidence block for a company without a file', async () => {
      answerDetail({ ...companyDetailFixture, evidences: [] });
      const dialog = await openDialog();

      await screen.findByLabelText('Địa chỉ');
      expect(dialog).not.toHaveTextContent('Tệp căn cứ đang dùng');
    });
  });

  describe('"Ngừng hoạt động"', () => {
    it('states the sessions that end, as drawn, then deactivates (H15)', async () => {
      const bodies = recordWrites('post', '*/api/backend/companies/:id/deactivate');
      renderApp(MDR_PATH);
      await press('Ngừng hoạt động');

      const dialog = screen.getByRole('dialog', { name: 'Ngừng hoạt động pháp nhân MDR?' });
      await waitFor(() =>
        expect(dialog).toHaveTextContent(
          '3 phiên đang làm việc ở Mindra sẽ kết thúc. Mọi việc ghi dữ liệu của Mindra bị chặn, trừ bốn việc vẫn được làm khi ngừng hoạt động.',
        ),
      );
      expect(dialog).toHaveTextContent('Muốn dùng lại, bấm Hoạt động lại ở trang này.');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng hoạt động' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(bodies).toEqual([{}]);
    });

    it('stays open for a refusal the design has no sentence for (N1a, B1)', async () => {
      recordWrites('post', '*/api/backend/companies/:id/deactivate', () =>
        HttpResponse.json({ code: EApiErrorCode.CompanyIsWorkingCompany }, { status: 409 }),
      );
      renderApp(MDR_PATH);
      await press('Ngừng hoạt động');
      const dialog = screen.getByRole('dialog', { name: 'Ngừng hoạt động pháp nhân MDR?' });
      await waitFor(() => expect(dialog).toHaveTextContent('3 phiên'));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng hoạt động' }));

      await waitFor(() =>
        expect(within(dialog).getByRole('button', { name: 'Ngừng hoạt động' })).toBeEnabled(),
      );
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});
