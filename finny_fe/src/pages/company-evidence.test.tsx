import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';

import { I18nProvider } from '@/i18n';
import {
  companyDetailFixture,
  companyPageFixture,
  hoanLongFixture,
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
const UPLOAD = '*/api/backend/companies/attachments/upload';
const FILE_ID = '3f0b8a52-6f0e-4f0e-9d59-0d5f3a1c2b4d';
const NAME = 'Xac-nhan-sieu-nho-2028.pdf';
const INVALID =
  'Tệp căn cứ không hợp lệ. Hãy tải lên văn bản doanh nghiệp tự xác nhận, dạng PDF hoặc ảnh';

const withoutFiles: ICompanyDetail = { ...companyDetailFixture, evidences: [] };
const pdf = (name = NAME): File => new File(['%PDF-1.7'], name, { type: 'application/pdf' });

const renderApp = (route: string): void => {
  stubViewportWidth(1440);
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: hoanLongFixture,
        permissions: [VIEW],
      }),
    ),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <I18nProvider locale="vi">
        <ToastProvider>
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: [route] })} />
        </ToastProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );
};

const answerDetail = (company: ICompanyDetail): void => {
  server.use(http.get('*/api/backend/companies/:id', () => HttpResponse.json(company)));
};
const answerUpload = (answer?: () => Response): void => {
  server.use(
    http.post(
      UPLOAD,
      answer ??
        (() =>
          HttpResponse.json(
            { storedFileId: FILE_ID, fileName: NAME, byteSize: 8, duplicateOf: null },
            { status: 201 },
          )),
    ),
  );
};
const recordWrites = (method: 'post' | 'patch', path: string): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http[method](path, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(companyDetailFixture);
    }),
  );
  return bodies;
};
const press = async (name: string): Promise<void> =>
  userEvent.click(await screen.findByRole('button', { name }));

describe('evidence files of "Được kiêm nhiệm" (FIN-01 UC 4.6, QT-36c)', () => {
  beforeAll(stubModalDialogs);

  describe('"Thiếu tệp"', () => {
    it('labels the companies marked without a file, and filters the list by it (Bảng 3.8)', async () => {
      const filters: (string | null)[] = [];
      server.use(
        http.get('*/api/backend/companies', ({ request }) => {
          filters.push(new URL(request.url).searchParams.get('evidenceMissing'));
          return HttpResponse.json(companyPageFixture);
        }),
      );
      renderApp('/system/companies');

      const [, hoanLong, mindra] = within(await screen.findByRole('table')).getAllByRole('row');
      expect(hoanLong).toHaveTextContent('1 ngườiThiếu tệp');
      expect(mindra).not.toHaveTextContent('Thiếu tệp');
      await userEvent.click(screen.getByRole('combobox', { name: 'Tệp căn cứ' }));
      await userEvent.click(await screen.findByRole('option', { name: 'Thiếu tệp' }));
      await waitFor(() => expect(filters).toEqual([null, 'true']));
    });

    it('says so on the page of the company, and only for a marked one', async () => {
      answerDetail(withoutFiles);
      renderApp(MDR_PATH);

      expect(await screen.findByRole('region', { name: 'Tệp căn cứ' })).toHaveTextContent(
        'Chưa có tệp căn cứThiếu tệpHãy bấm Tải tệp căn cứ',
      );
    });

    it('shows no label nor button for a company without the mark', async () => {
      answerDetail({
        ...withoutFiles,
        isDualRoleAllowed: false,
        actions: { ...withoutFiles.actions, canUploadEvidence: false },
      });
      renderApp(MDR_PATH);

      expect(await screen.findByRole('region', { name: 'Tệp căn cứ' })).toHaveTextContent(
        /^Tệp căn cứChưa có tệp căn cứ$/,
      );
      expect(screen.queryByRole('button', { name: 'Tải tệp căn cứ' })).not.toBeInTheDocument();
    });
  });

  describe('"Tải tệp căn cứ" (step 3)', () => {
    const openDialog = async (): Promise<HTMLElement> => {
      answerDetail(withoutFiles);
      renderApp(MDR_PATH);
      await press('Tải tệp căn cứ');
      return screen.getByRole('dialog', { name: 'Tải tệp căn cứ' });
    };
    const pick = (file: File): void => {
      fireEvent.change(screen.getByLabelText('Tệp căn cứ', { selector: 'input' }), {
        target: { files: [file] },
      });
    };

    it('uploads the file, saves it, then shows it in use with the toast of Bảng 3.6', async () => {
      answerUpload();
      const bodies = recordWrites('post', '*/api/backend/companies/:id/evidences');
      await openDialog();
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
      pick(pdf());
      await press('Lưu');

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(bodies).toEqual([{ evidenceFileId: FILE_ID }]);
      expect(screen.getByRole('status')).toHaveTextContent(`Đã tải tệp căn cứ ${NAME} cho MDR`);
      expect(screen.getByRole('region', { name: 'Tệp căn cứ' })).toHaveTextContent('Đang dùng');
    });

    it('does not take a file of another type or over 20 MB, and names it (S1f)', async () => {
      await openDialog();
      pick(pdf('xac-nhan.docx'));
      expect(await screen.findByRole('alert')).toHaveTextContent(INVALID);
      const large = pdf();
      Object.defineProperty(large, 'size', { value: 20 * 1024 * 1024 + 1 });
      pick(large);

      expect(await screen.findByRole('alert')).toHaveTextContent(
        `Tệp ${NAME} lớn hơn 20 MB. Hãy giảm dung lượng hoặc chọn tệp khác`,
      );
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    });

    it.each([
      [EApiErrorCode.UploadFileInvalid, 400, 'Tệp không hợp lệ hoặc có mã độc. Hãy chọn tệp khác'],
      [EApiErrorCode.UploadFileNotStored, 503, 'Tải tệp không thành công. Hãy thử lại'],
    ])('says why the upload was refused, %s, and saves nothing', async (code, status, text) => {
      answerUpload(() => HttpResponse.json({ code }, { status }));
      const bodies = recordWrites('post', '*/api/backend/companies/:id/evidences');
      await openDialog();
      pick(pdf());
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      expect(bodies).toEqual([]);
      // Another file is not the one refused.
      await press(`Bỏ tệp ${NAME}`);
      pick(pdf('khac.pdf'));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('offers "Tải lại" when the upload loses the connection (MSG-CHUNG-35)', async () => {
      answerUpload(() => HttpResponse.error());
      await openDialog();
      pick(pdf());
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
      );
      await press('Tải lại');
      expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    });
  });

  describe('"Thêm pháp nhân" and "Sửa pháp nhân"', () => {
    const fillNew = async (): Promise<void> => {
      renderApp('/system/companies');
      await press('Thêm pháp nhân');
      await userEvent.type(screen.getByLabelText('Mã pháp nhân'), 'MDB');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra Bắc');
      await userEvent.click(screen.getByRole('combobox', { name: 'Công ty mẹ' }));
      await userEvent.click(await screen.findByRole('option', { name: 'HL · Hoàn Long' }));
      await userEvent.click(screen.getByLabelText('Được kiêm nhiệm'));
    };
    const chooseFile = async (label: string): Promise<void> =>
      userEvent.upload(screen.getByLabelText(label, { selector: 'input' }), pdf());

    it('adds a marked company without a file (S1f)', async () => {
      const bodies = recordWrites('post', '*/api/backend/companies');
      await fillNew();
      await press('Lưu');

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ isDualRoleAllowed: true });
      expect(bodies[0]).not.toHaveProperty('evidenceFileId');
      expect(bodies[0]).not.toHaveProperty('evidenceFile');
    });

    it('adds a marked company with its file', async () => {
      answerUpload();
      const bodies = recordWrites('post', '*/api/backend/companies');
      await fillNew();
      await chooseFile('Tệp căn cứ');
      await press('Lưu');

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ isDualRoleAllowed: true, evidenceFileId: FILE_ID });
    });

    it('keeps the dialog and what was typed when the file is refused', async () => {
      answerUpload(() =>
        HttpResponse.json({ code: EApiErrorCode.UploadFileInvalid }, { status: 400 }),
      );
      const bodies = recordWrites('post', '*/api/backend/companies');
      await fillNew();
      await chooseFile('Tệp căn cứ');
      await press('Lưu');

      expect(await screen.findByRole('alert')).toHaveTextContent('Tệp không hợp lệ');
      expect(screen.getByLabelText('Tên')).toHaveValue('Công ty Mindra Bắc');
      expect(bodies).toEqual([]);
    });

    it('sends a new file with an edit, and none once the mark is taken off', async () => {
      answerUpload();
      const bodies = recordWrites('patch', '*/api/backend/companies/:id');
      renderApp(MDR_PATH);
      await press('Sửa');
      await screen.findByLabelText('Địa chỉ');
      await chooseFile('Tệp căn cứ mới');
      await press('Lưu');
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ evidenceFileId: FILE_ID });

      await press('Sửa');
      await screen.findByLabelText('Địa chỉ');
      await chooseFile('Tệp căn cứ mới');
      await userEvent.click(screen.getByLabelText('Được kiêm nhiệm'));
      await press('Lưu');
      await waitFor(() => expect(bodies).toHaveLength(2));
      expect(bodies[1]).not.toHaveProperty('evidenceFileId');
    });
  });
});
