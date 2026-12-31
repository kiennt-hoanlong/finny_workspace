import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ECompanyStatus,
  EPermissionAction,
  ERecordHistoryChange,
  ERecordHistoryField,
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
  companyPageFixture,
  composeHistoryEntry,
  composeHistoryPage,
  expectDayRefused,
  focusAsOpened,
  hoanLongFixture,
  mindraFixture,
  retypeDay,
  server,
  sessionUserFixture,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';
import { ToastProvider } from '@mindra-ui';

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
/** The whole app at `route`, on a desktop, for an administrator working at Hoàn Long. */
const renderApp = (route: string, permissions = [VIEW], activeCompany = hoanLongFixture) => {
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany, permissions }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
  return router;
};

/** The search and the filters live in the address of the window, which the router here is not. */
const openListAt = (query: string): void => {
  window.history.replaceState(null, '', `/system/companies${query}`);
  onTestFinished(() => window.history.replaceState(null, '', '/'));
  renderApp('/system/companies');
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
    vi.restoreAllMocks();
  });

  describe('the list', () => {
    it('shows the columns of frame 822:11343, in the order of the codes (H01, B10)', async () => {
      renderApp('/system/companies');

      expect(
        await screen.findByRole('heading', { level: 1, name: 'Pháp nhân' }),
      ).toBeInTheDocument();
      const table = await screen.findByRole('table');
      const [header, hoanLong, mindra] = within(table).getAllByRole('row');
      expect(header).toHaveTextContent(
        'MãTênMã số thuếCông ty mẹTỷ lệ sở hữu (%)Được kiêm nhiệmTrạng thái',
      );
      // The root company has no ratio: empty. Marked: how many people hold dual roles.
      expect(hoanLong).toHaveTextContent(
        /^HLCông ty Hoàn Long01012345671 ngườiThiếu tệpĐang hoạt động$/,
      );
      // Not marked: empty.
      expect(mindra).toHaveTextContent(/^MDRCông ty TNHH Mindra0109876543HL92,00Ngừng hoạt động$/);
      expect(screen.getByRole('region', { name: 'Pháp nhân' })).toHaveTextContent(
        '2 pháp nhân · sắp theo mã',
      );
      expect(within(table).getByRole('link', { name: 'Công ty TNHH Mindra' })).toHaveAttribute(
        'href',
        MDR_PATH,
      );
      const tabs = screen.getByRole('navigation', { name: 'Quản trị' });
      expect(within(tabs).getByRole('link', { current: 'page' })).toHaveTextContent('Pháp nhân');
    });

    it('asks the backend for the status chosen in "Trạng thái" (step 1, Bảng 3.8)', async () => {
      const statuses: (string | null)[] = [];
      server.use(
        http.get('*/api/backend/companies', ({ request }) => {
          statuses.push(new URL(request.url).searchParams.get('status'));
          return HttpResponse.json(companyPageFixture);
        }),
      );
      renderApp('/system/companies');
      await screen.findByRole('table');
      await choose('Trạng thái', 'Ngừng hoạt động');

      await waitFor(() => expect(statuses).toEqual([null, ECompanyStatus.Inactive]));
    });

    it('asks the backend for what is typed, together with the status, and keeps it in the address (H38)', async () => {
      const searches: (string | null)[][] = [];
      server.use(
        http.get('*/api/backend/companies', ({ request }) => {
          const { searchParams } = new URL(request.url);
          searches.push([searchParams.get('q'), searchParams.get('status')]);
          return HttpResponse.json(companyPageFixture);
        }),
      );
      openListAt('?status=ACTIVE');
      await screen.findByRole('table');
      const box = screen.getByRole('searchbox', { name: 'Tìm theo mã, tên, mã số thuế' });
      await userEvent.type(box, ' mindra ');

      await waitFor(() => expect(searches.at(-1)).toEqual(['mindra', ECompanyStatus.Active]));
      expect(window.location.search).toContain('mindra');
      await userEvent.clear(box);
      await waitFor(() => expect(searches.at(-1)).toEqual([null, ECompanyStatus.Active]));
    });

    it('says so in place of the table when no company matches (H39)', async () => {
      server.use(
        http.get('*/api/backend/companies', () =>
          HttpResponse.json({ items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
        ),
      );
      openListAt('?q=zzz');

      expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.getByRole('searchbox')).toHaveValue('zzz');
    });

    it.each([
      [true, /^Chưa có dữ liệuThêm pháp nhân$/],
      [false, /^Chưa có dữ liệu$/],
    ])(
      'says a list not searched has no data yet, with the button for who may add: %s (H123, TASK-1570)',
      async (canCreate, text) => {
        openListAt('');
        server.use(
          http.get('*/api/backend/companies/actions', () => HttpResponse.json({ canCreate })),
          http.get('*/api/backend/companies', () =>
            HttpResponse.json({ items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
          ),
        );

        const sentence = await screen.findByText('Chưa có dữ liệu');
        await waitFor(() => expect(sentence.parentElement).toHaveTextContent(text));
      },
    );

    it('cuts a search longer than the box takes, typed in the address (R42)', async () => {
      const lengths: (number | undefined)[] = [];
      server.use(
        http.get('*/api/backend/companies', ({ request }) => {
          lengths.push(new URL(request.url).searchParams.get('q')?.length);
          return HttpResponse.json(companyPageFixture);
        }),
      );
      openListAt(`?q=${'x'.repeat(300)}`);
      await screen.findByRole('table');

      expect(lengths).toEqual([255]);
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
      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        'Thông tin chung',
        'Lịch sử thay đổi',
      ]);
      const info = screen.getByRole('region', { name: 'Thông tin chung' });
      expect(info).toHaveTextContent('Tỷ lệ sở hữu của công ty mẹ92,00%');
      expect(info).toHaveTextContent('Công ty mẹHL · Hoàn Long');
      expect(info).toHaveTextContent('Chế độ kế toánThông tư 99');
      expect(info).toHaveTextContent('Kế toán trưởngNguyễn Minh Khoa');
      expect(info).toHaveTextContent('Được kiêm nhiệmCó · 2 người đang kiêm nhiệm');
      expect(screen.queryByText(/chưa có kế toán trưởng/)).not.toBeInTheDocument();
      const files = screen.getByRole('region', { name: 'Tệp căn cứ' });
      expect(files).toHaveTextContent(
        'Tệp mới ở trên. Tải nhầm thì tải tệp đúng lên, không gỡ tệp',
      );
      const [, newest, oldest] = within(files).getAllByRole('row');
      expect(newest).toHaveTextContent(
        'Xac-nhan-sieu-nho-2027-ban-ky.pdf10/01/2027Trần Đức ToànĐang dùngMở',
      );
      expect(oldest).toHaveTextContent(/^Xac-nhan-sieu-nho-2027.pdf04\/01\/2027Trần Đức ToànMở$/);
    });

    it('shows the buttons the backend allows, and "Mở" on every file (H03, B3, B4)', async () => {
      renderApp(MDR_PATH);

      await screen.findByRole('heading', { level: 1 });
      const buttons = screen
        .getAllByRole('button')
        .map((button) => button.textContent)
        .filter((text) => ['Sửa', 'Ngừng hoạt động', 'Tải tệp căn cứ', 'Mở'].includes(text));
      expect(buttons).toEqual(['Sửa', 'Tải tệp căn cứ', 'Ngừng hoạt động', 'Mở', 'Mở']);
    });

    it('saves an evidence file from the menu of "Mở" (step 4, QT-36c f, B4)', async () => {
      const paths: string[] = [];
      server.use(
        http.get('*/api/backend/companies/:id/evidences/:evidenceId/file', ({ request }) => {
          paths.push(new URL(request.url).pathname);
          return new HttpResponse('%PDF-1.7', { headers: { 'content-type': 'application/pdf' } });
        }),
      );
      vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:file-1' }));
      const saved: string[] = [];
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
        this: HTMLAnchorElement,
      ) {
        saved.push(this.download);
      });
      renderApp(MDR_PATH);

      const files = await screen.findByRole('region', { name: 'Tệp căn cứ' });
      const [, newest] = within(files).getAllByRole('row');
      await userEvent.click(within(newest as HTMLElement).getByRole('button', { name: 'Mở' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Tải xuống' }));

      await waitFor(() => expect(saved).toEqual(['Xac-nhan-sieu-nho-2027-ban-ky.pdf']));
      expect(paths).toEqual([
        `/api/backend/companies/${companyDetailFixture.id}/evidences/ev-2/file`,
      ]);
    });

    it('shows no write button when the backend allows none, and says who may (R01, R13, R20)', async () => {
      answerDetail({ ...companyDetailFixture, actions: NO_ACTIONS });
      renderApp(MDR_PATH);

      await screen.findByRole('heading', { level: 1 });
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Ngừng hoạt động' })).not.toBeInTheDocument();
      expect(
        screen.getByText('Chỉ quản trị viên tại Hoàn Long thêm, sửa, ngừng hoạt động pháp nhân.'),
      ).toBeInTheDocument();
    });

    it('asks for a chief accountant while the company has none (step 6, H06, QT-38)', async () => {
      answerDetail({ ...companyDetailFixture, chiefAccountant: null, evidences: [] });
      renderApp(MDR_PATH);

      expect(
        await screen.findByText(
          'Pháp nhân chưa có kế toán trưởng. Hãy chọn kế toán trưởng trước khi ghi sổ bút toán đầu tiên',
        ),
      ).toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Thông tin chung' })).toHaveTextContent(
        'Kế toán trưởngChưa chọn',
      );
    });

    it('shows the root company without a parent or a ratio (Figma 822:12743)', async () => {
      answerDetail({
        ...companyDetailFixture,
        isRoot: true,
        parent: null,
        ownershipRatio: null,
        isDualRoleAllowed: false,
        dualRoleHolderCount: 0,
      });
      renderApp(MDR_PATH);

      const info = await screen.findByRole('region', { name: 'Thông tin chung' });
      expect(info).toHaveTextContent('Công ty mẹKhông có (công ty mẹ của nhóm)');
      expect(info).not.toHaveTextContent('Tỷ lệ sở hữu');
      expect(info).toHaveTextContent('Được kiêm nhiệmKhông');
    });

    it('lists the changes of the company in its history tab (step 9, B5)', async () => {
      const queries: string[] = [];
      server.use(
        http.get('*/api/backend/companies/:id/history', ({ request }) => {
          queries.push(new URL(request.url).search);
          return HttpResponse.json(
            composeHistoryPage([
              composeHistoryEntry({
                actorName: 'Trần Đức Toàn',
                change: ERecordHistoryChange.Updated,
                field: ERecordHistoryField.OwnershipRatio,
                before: '90.00',
                after: '92.00',
              }),
              composeHistoryEntry({
                actorName: 'Trần Đức Toàn',
                change: ERecordHistoryChange.Updated,
                field: ERecordHistoryField.ChiefAccountant,
                after: 'Nguyễn Minh Khoa',
              }),
              composeHistoryEntry({
                actorName: 'Trần Đức Toàn',
                change: ERecordHistoryChange.EvidenceUploaded,
                before: 'Xac-nhan-2027.pdf',
                after: 'Xac-nhan-2027-ban-ky.pdf',
              }),
              composeHistoryEntry({
                actorName: 'Trần Đức Toàn',
                change: ERecordHistoryChange.Created,
                after: 'MDR · Mindra',
              }),
            ]),
          );
        }),
      );
      renderApp(MDR_PATH);
      await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));

      const history = await screen.findByRole('region', { name: 'Lịch sử thay đổi · MDR' });
      const [, ratio, chief, evidence, created] = await within(history).findAllByRole('row');
      expect(history).toHaveTextContent('Mới nhất ở trên · 4 mốc trong khoảng ngày đã chọn');
      expect(ratio).toHaveTextContent('Trần Đức ToànĐổi tỷ lệ sở hữu90,00%92,00%');
      expect(chief).toHaveTextContent('Đổi kế toán trưởng(chưa có)Nguyễn Minh Khoa');
      expect(evidence).toHaveTextContent('Tải tệp căn cứXac-nhan-2027.pdfXac-nhan-2027-ban-ky.pdf');
      expect(created).toHaveTextContent(/Trần Đức ToànThêm pháp nhânMDR · Mindra$/);
      expect(queries).toEqual(['?page=1&limit=20']);
      expect(screen.getByRole('textbox', { name: 'Từ ngày' })).toBeInTheDocument();
    });

    it('US-07 E31 narrows the history by no day that does not exist', async () => {
      const queries: string[] = [];
      server.use(
        http.get('*/api/backend/companies/:id/history', ({ request }) => {
          queries.push(new URL(request.url).search);
          return HttpResponse.json({
            items: [],
            meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
          });
        }),
      );
      renderApp(MDR_PATH);
      await userEvent.click(await screen.findByRole('tab', { name: 'Lịch sử thay đổi' }));
      await screen.findByRole('region', { name: 'Lịch sử thay đổi · MDR' });
      const to = screen.getByRole('textbox', { name: 'Đến ngày' });
      await retypeDay(to, '31/06/2027');

      await expectDayRefused(to, 'Đến ngày', '31/06/2027');
      expect(queries).toEqual(['?page=1&limit=20']);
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
    let router: ReturnType<typeof renderApp>;
    const openDialog = async (): Promise<HTMLElement> => {
      router = renderApp('/system/companies');
      await press('Thêm pháp nhân');
      return screen.getByRole('dialog', { name: 'Thêm pháp nhân' });
    };

    it('has the fields of Figma 822:11754, VND and Circular 99 read-only (H04)', async () => {
      const dialog = await openDialog();

      expect(dialog).toHaveTextContent(
        'Đồng tiền hạch toán VND, chế độ kế toán Thông tư 99 điền sẵn, không đổi được.',
      );
      expect(screen.getByLabelText('Đồng tiền hạch toán')).toHaveValue('VND');
      expect(screen.getByLabelText('Đồng tiền hạch toán')).toHaveAttribute('readonly');
      expect(screen.getByLabelText('Chế độ kế toán')).toHaveValue('Thông tư 99');
      expect(screen.getByLabelText('Địa chỉ')).toBeInTheDocument();
      const chief = screen.getByRole('combobox', { name: 'Kế toán trưởng' });
      expect(chief).toBeDisabled();
      expect(chief).toHaveTextContent('Chọn sau, trước khi ghi sổ bút toán đầu tiên');
      expect(
        screen.getByRole('combobox', { name: 'Người đại diện theo pháp luật' }),
      ).toBeInTheDocument();
      expect(within(dialog).queryByText('Tệp căn cứ')).not.toBeInTheDocument();
    });

    it('adds the company with a dot in the ratio, then opens it with a toast (H04, step 5)', async () => {
      const bodies = recordWrites('post', '*/api/backend/companies');
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã pháp nhân'), 'MDB');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra Bắc');
      await userEvent.type(screen.getByLabelText('Tên viết tắt'), 'Mindra Bắc');
      await userEvent.type(screen.getByLabelText('Mã số thuế'), '0109876543-001');
      await choose('Công ty mẹ', 'HL · Hoàn Long');
      await userEvent.type(screen.getByLabelText('Tỷ lệ sở hữu của công ty mẹ (%)'), '92,00');
      await userEvent.type(screen.getByLabelText('Địa chỉ'), '12 Trần Phú');
      await choose('Người đại diện theo pháp luật', 'Lê Quốc Bảo');
      await press('Lưu');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(bodies).toEqual([
        {
          code: 'MDB',
          name: 'Công ty Mindra Bắc',
          shortName: 'Mindra Bắc',
          taxCode: '0109876543-001',
          address: '12 Trần Phú',
          parentId: hoanLongFixture.id,
          ownershipRatio: '92.00',
          legalRepresentativeId: 'u-gd',
          isDualRoleAllowed: false,
        },
      ]);
      expect(await screen.findByRole('status')).toHaveTextContent(
        'Đã thêm pháp nhân MDR. Bạn được gán vai trò Quản trị tại pháp nhân này',
      );
      expect(router.state.location.pathname).toBe(MDR_PATH);
    });

    it('marks the missing fields and a wrong tax code before sending (4a, 4d, R03, R09)', async () => {
      const bodies = recordWrites('post', '*/api/backend/companies');
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã số thuế'), '010987654');
      await press('Lưu');

      const alerts = (await screen.findAllByRole('alert')).map((alert) => alert.textContent);
      expect(alerts).toEqual([
        'Chưa nhập Mã pháp nhân. Hãy nhập Mã pháp nhân',
        'Chưa nhập Tên. Hãy nhập Tên',
        'Mã số thuế không đúng định dạng. Hãy nhập 10 chữ số, hoặc 13 chữ số dạng 0123456789-001',
        'Chưa chọn công ty mẹ. Hãy chọn một pháp nhân đang hoạt động',
      ]);
      expect(screen.getByLabelText('Tên')).toHaveAttribute('aria-invalid', 'true');
      expect(bodies).toEqual([]);
    });

    it('says the code is taken under the code (4b, R04)', async () => {
      recordWrites(
        'post',
        '*/api/backend/companies',
        refuseFields([{ field: 'code', code: EApiErrorCode.CompanyCodeTaken, mentions: ['MDR'] }]),
      );
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã pháp nhân'), 'MDR');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra');
      await choose('Công ty mẹ', 'HL · Hoàn Long');
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Mã pháp nhân MDR đã có. Hãy nhập mã pháp nhân khác',
      );
      expect(screen.getByRole('dialog', { name: 'Thêm pháp nhân' })).toBeInTheDocument();
    });

    it('says the sentences of UC 4.6 under the fields Figma has none for (4b, 4c)', async () => {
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
      await choose('Công ty mẹ', 'HL · Hoàn Long');
      await press('Lưu');

      const alerts = (await screen.findAllByRole('alert')).map((alert) => alert.textContent);
      expect(alerts).toEqual([
        'Mã số thuế đã được khai báo cho pháp nhân MDR. Hãy kiểm tra lại',
        'Chưa chọn công ty mẹ. Hãy chọn một pháp nhân đang hoạt động',
      ]);
      expect(bodies).toHaveLength(1);
      expect(screen.getByRole('dialog', { name: 'Thêm pháp nhân' })).toBeInTheDocument();
    });

    it('says above the fields why a save failed that no field explains', async () => {
      recordWrites('post', '*/api/backend/companies', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      );
      await openDialog();
      await userEvent.type(screen.getByLabelText('Mã pháp nhân'), 'MDB');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra Bắc');
      await choose('Công ty mẹ', 'HL · Hoàn Long');
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      );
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

      expect(dialog).toHaveTextContent(
        'Công ty TNHH Mindra · mã pháp nhân, đồng tiền hạch toán, chế độ kế toán chỉ xem',
      );
      expect(await screen.findByLabelText('Mã pháp nhân')).toHaveAttribute('readonly');
      expect(screen.getByLabelText('Chế độ kế toán')).toHaveValue('Thông tư 99');
      expect(screen.getByLabelText('Tỷ lệ sở hữu của công ty mẹ (%)')).toHaveValue('92,00');
      const currency = screen.getByRole('textbox', { name: 'Đồng tiền hạch toán' });
      expect(currency).toHaveValue(companyDetailFixture.currency);
      expect(currency).toHaveAttribute('readonly');
      expect(currency).toBeRequired();
      expect(screen.queryByRole('combobox', { name: 'Đồng tiền hạch toán' })).toBeNull();
      expect(screen.getByRole('combobox', { name: 'Công ty mẹ' })).toHaveTextContent(
        'HL · Hoàn Long',
      );
      expect(screen.getByRole('combobox', { name: 'Kế toán trưởng' })).toHaveTextContent(
        'Nguyễn Minh Khoa',
      );
      expect(screen.getByLabelText('Được kiêm nhiệm')).toBeChecked();
      expect(dialog).toHaveTextContent(
        'Tệp căn cứXac-nhan-sieu-nho-2027-ban-ky.pdfĐang dùng · tải tệp mới thì tệp cũ vẫn được giữ',
      );
    });

    it('saves every field with the version it was opened with, then closes with a toast (H09, H10)', async () => {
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
      expect(screen.getByRole('status')).toHaveTextContent('Đã lưu pháp nhân MDR');
    });

    it('takes the names out by their first choice, and saves nobody (H122)', async () => {
      const bodies = recordWrites('patch', '*/api/backend/companies/:id');
      await openDialog();
      await screen.findByLabelText('Địa chỉ');
      await choose('Kế toán trưởng', 'Chọn kế toán trưởng');
      await choose('Người đại diện theo pháp luật', 'Chọn người đại diện theo pháp luật');
      await press('Lưu');

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ chiefAccountantId: null, legalRepresentativeId: null });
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

    it('names someone with a last working day under both fields (R121, QT-43.7 b)', async () => {
      const mentions = ['Phạm Thị Lan', '2027-01-20', 'Mindra'];
      recordWrites(
        'patch',
        '*/api/backend/companies/:id',
        refuseFields([
          { field: 'chiefAccountantId', code: EApiErrorCode.PersonHasResignation, mentions },
          { field: 'legalRepresentativeId', code: EApiErrorCode.PersonHasResignation, mentions },
        ]),
      );
      await openDialog();
      await screen.findByLabelText('Địa chỉ');
      await choose('Kế toán trưởng', 'Phạm Thị Lan');
      await press('Lưu');

      const sentence =
        'Phạm Thị Lan đã có ngày nghỉ việc 20/01/2027 tại Mindra. Hãy chọn người khác';
      const alerts = await screen.findAllByRole('alert');
      expect(alerts.map((alert) => alert.textContent)).toEqual([sentence, sentence]);
    });

    it('locks the parent and the ratio of the root company (4c, B7)', async () => {
      const bodies = recordWrites('patch', '*/api/backend/companies/:id');
      answerDetail({
        ...companyDetailFixture,
        isRoot: true,
        parent: null,
        ownershipRatio: null,
      });
      await openDialog();

      const parent = await screen.findByRole('combobox', { name: 'Công ty mẹ' });
      expect(parent).toBeDisabled();
      expect(parent).toHaveTextContent('Không có (công ty mẹ của nhóm)');
      expect(screen.getByLabelText('Tỷ lệ sở hữu của công ty mẹ (%)')).toHaveAttribute('readonly');
      await press('Lưu');
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ parentId: null, ownershipRatio: null });
    });

    it('names who still holds dual roles when the mark is taken off (S1c)', async () => {
      recordWrites(
        'patch',
        '*/api/backend/companies/:id',
        refuseFields([
          {
            field: 'isDualRoleAllowed',
            code: EApiErrorCode.DualRoleHoldersRemain,
            mentions: ['Quản trị viên', 'Kế toán trưởng'],
          },
        ]),
      );
      await openDialog();
      await userEvent.click(await screen.findByLabelText('Được kiêm nhiệm'));
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Không bỏ được Được kiêm nhiệm: Quản trị viên, Kế toán trưởng đang giữ cặp vai trò được kiêm nhiệm tại pháp nhân này. Hãy gỡ bớt một vai trò trước',
      );
    });

    it('names the cash sources an accountant keeps when the mark is taken off (FIN-02 R82)', async () => {
      recordWrites(
        'patch',
        '*/api/backend/companies/:id',
        refuseFields([
          {
            field: 'isDualRoleAllowed',
            code: EApiErrorCode.DualRoleCustodianNotCashier,
            mentions: ['Tiền mặt Mindra'],
          },
        ]),
      );
      await openDialog();
      await userEvent.click(await screen.findByLabelText('Được kiêm nhiệm'));
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Nguồn tiền Tiền mặt Mindra đang do kế toán giữ quỹ. Hãy đổi người giữ quỹ sang thủ quỹ trước',
      );
    });
  });

  describe('"Ngừng hoạt động"', () => {
    it('states the sessions that end, as drawn, then deactivates (H15)', async () => {
      const bodies = recordWrites('post', '*/api/backend/companies/:id/deactivate');
      renderApp(MDR_PATH);
      await press('Ngừng hoạt động');

      const dialog = screen.getByRole('dialog', { name: 'Ngừng hoạt động pháp nhân Mindra?' });
      await waitFor(() =>
        expect(dialog).toHaveTextContent(
          '3 phiên đang làm việc ở Mindra sẽ kết thúc. Mindra sẽ chỉ xem được, trừ các việc về tài khoản người dùng',
        ),
      );
      expect(dialog).not.toHaveTextContent('kỳ kế toán');
      expect(within(dialog).getByRole('button', { name: 'Không' })).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng hoạt động' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(bodies).toEqual([{}]);
      expect(screen.getByRole('status')).toHaveTextContent('Đã ngừng hoạt động pháp nhân MDR');
    });

    it.each([
      [['2027-07'], 'Mindra còn 1 kỳ kế toán chưa khóa (07/2027).'],
      [['2026-12', '2027-01'], 'Mindra còn 2 kỳ kế toán chưa khóa (12/2026, 01/2027).'],
    ])('names the periods still open: %s (H41)', async (openPeriods, sentence) => {
      server.use(
        http.get('*/api/backend/companies/:id/deactivation-preview', () =>
          HttpResponse.json({ openSessionCount: 2, openPeriods }),
        ),
      );
      renderApp(MDR_PATH);
      await press('Ngừng hoạt động');

      expect(
        await screen.findByText(`${sentence} Hãy hỏi kế toán trưởng trước khi ngừng hoạt động`),
      ).toBeInTheDocument();
    });

    it('asks as before of a backend that does not answer the periods yet', async () => {
      server.use(
        http.get('*/api/backend/companies/:id/deactivation-preview', () =>
          HttpResponse.json({ openSessionCount: 2 }),
        ),
      );
      renderApp(MDR_PATH);
      await press('Ngừng hoạt động');

      expect(await screen.findByText(/^2 phiên đang làm việc ở Mindra/)).toBeInTheDocument();
    });

    it('says why in a toast when the company is the working one (N1a)', async () => {
      recordWrites('post', '*/api/backend/companies/:id/deactivate', () =>
        HttpResponse.json({ code: EApiErrorCode.CompanyIsWorkingCompany }, { status: 409 }),
      );
      renderApp(MDR_PATH);
      await press('Ngừng hoạt động');
      const dialog = screen.getByRole('dialog', { name: 'Ngừng hoạt động pháp nhân Mindra?' });
      await waitFor(() => expect(dialog).toHaveTextContent('3 phiên'));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng hoạt động' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Bạn đang làm việc ở pháp nhân này. Hãy chuyển sang pháp nhân khác trước khi ngừng hoạt động',
      );
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('names the subsidiaries that stop a deactivation (N1c)', async () => {
    recordWrites('post', '*/api/backend/companies/:id/deactivate', () =>
      HttpResponse.json(
        { code: EApiErrorCode.CompanyHasActiveSubsidiaries, mentions: ['Mindra'] },
        { status: 409 },
      ),
    );
    renderApp(MDR_PATH);
    await press('Ngừng hoạt động');
    const dialog = screen.getByRole('dialog', { name: 'Ngừng hoạt động pháp nhân Mindra?' });
    await waitFor(() => expect(dialog).toHaveTextContent('3 phiên'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng hoạt động' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Pháp nhân này đang là công ty mẹ của Mindra. Hãy đổi công ty mẹ của các pháp nhân đó trước',
    );
  });

  describe('"Hoạt động lại"', () => {
    const INACTIVE = {
      ...companyDetailFixture,
      status: ECompanyStatus.Inactive,
      actions: { ...NO_ACTIONS, canReactivate: true },
    };

    it('shows an inactive company as drawn, then reactivates it with a toast (H19)', async () => {
      answerDetail(INACTIVE);
      const bodies = recordWrites('post', '*/api/backend/companies/:id/reactivate');
      renderApp(MDR_PATH);

      expect(await screen.findByText('Pháp nhân đang ngừng hoạt động')).toBeInTheDocument();
      expect(screen.getByText('Ngừng hoạt động', { selector: 'span' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
      await press('Hoạt động lại');
      const dialog = screen.getByRole('dialog', { name: 'Cho pháp nhân MDR hoạt động lại?' });
      expect(dialog).toHaveTextContent(
        'Mọi việc ghi dữ liệu của MDR được mở lại và đề nghị đang chờ được nhắc tiếp',
      );
      expect(within(dialog).getByRole('button', { name: 'Không' })).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Hoạt động lại' }));

      expect(await screen.findByRole('status')).toHaveTextContent('Pháp nhân MDR đã hoạt động lại');
      expect(bodies).toEqual([{}]);
    });

    it('reads the session again when the company made active is the working one (H42)', async () => {
      answerDetail(INACTIVE);
      recordWrites('post', '*/api/backend/companies/:id/reactivate');
      const atMindra = { ...sessionUserFixture, permissions: [VIEW] };
      renderApp(MDR_PATH, [VIEW], { ...mindraFixture, isActive: false });
      await press('Hoạt động lại');
      let reads = 0;
      server.use(
        http.get('*/api/backend/auth/me', () => {
          reads += 1;
          return HttpResponse.json({ ...atMindra, activeCompany: mindraFixture });
        }),
      );
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Hoạt động lại' }),
      );

      await waitFor(() => expect(reads).toBe(1));
    });

    it.each([
      ['Hoạt động lại', '{Enter}', INACTIVE],
      ['Hoạt động lại', '{Escape}', INACTIVE],
      ['Ngừng hoạt động', '{Enter}', companyDetailFixture],
      ['Ngừng hoạt động', '{Escape}', companyDetailFixture],
    ])(
      'opens the question of "%s" on "Không": %s changes nothing (E46)',
      async (action, key, company) => {
        answerDetail(company);
        const reactivations = recordWrites('post', '*/api/backend/companies/:id/reactivate');
        const deactivations = recordWrites('post', '*/api/backend/companies/:id/deactivate');
        renderApp(MDR_PATH);
        await press(action);
        const dialog = screen.getByRole('dialog');
        expect(focusAsOpened(dialog)).toBe(within(dialog).getByRole('button', { name: 'Không' }));

        await userEvent.keyboard(key);

        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
        expect([...reactivations, ...deactivations]).toEqual([]);
      },
    );

    it('names the inactive parent that stops a reactivation (N3a)', async () => {
      answerDetail(INACTIVE);
      recordWrites('post', '*/api/backend/companies/:id/reactivate', () =>
        HttpResponse.json(
          { code: EApiErrorCode.CompanyParentInactive, mentions: ['HL'] },
          { status: 409 },
        ),
      );
      renderApp(MDR_PATH);
      await press('Hoạt động lại');
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Hoạt động lại' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Công ty mẹ HL đang ngừng hoạt động. Hãy cho công ty mẹ hoạt động lại trước',
      );
    });

    it('says why in a toast when nobody can administer the company (N3b)', async () => {
      answerDetail(INACTIVE);
      recordWrites('post', '*/api/backend/companies/:id/reactivate', () =>
        HttpResponse.json({ code: EApiErrorCode.CompanyHasNoActiveAdministrator }, { status: 409 }),
      );
      renderApp(MDR_PATH);
      await press('Hoạt động lại');
      await userEvent.click(
        within(screen.getByRole('dialog')).getByRole('button', { name: 'Hoạt động lại' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Pháp nhân chưa có quản trị viên đang hoạt động.',
      );
    });
  });
});
