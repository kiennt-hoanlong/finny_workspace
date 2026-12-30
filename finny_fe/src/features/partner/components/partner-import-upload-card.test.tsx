import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import writeXlsxFile from 'write-excel-file/browser';

import {
  partnerImportFixture,
  partnerImportHeader,
  renderWithProviders,
  server,
} from '@/test-utils';

import { usePartnerImportCreation } from '../use-partner-import-creation';
import { PartnerImportUploadCard } from './partner-import-upload-card';

import type { IPartnerImportCreation } from '../use-partner-import-creation';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const toXlsx = async (rows: string[][], name: string) =>
  new File([await writeXlsxFile(rows).toBlob()], name, { type: XLSX_TYPE });

/** The card as the page holds it: reading and sending the file for real, against the MSW API. */
const CardWithCreation = () => <PartnerImportUploadCard creation={usePartnerImportCreation()} />;

/** The card with `creation` stood in for, to show a state the API would take time to reach. */
const renderCard = (creation: Partial<IPartnerImportCreation> = {}) => {
  const upload = vi.fn<IPartnerImportCreation['upload']>();
  const clearProblem = vi.fn();
  renderWithProviders(
    <PartnerImportUploadCard
      creation={{ upload, isBusy: false, isFileProblem: false, clearProblem, ...creation }}
    />,
  );
  return { upload, clearProblem };
};

/** Records what `POST /partner-imports` receives. */
const recordUploads = (): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http.post('*/partner-imports', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ code: 'INTERNAL', requestId: 'req-upload' }, { status: 500 });
    }),
  );
  return bodies;
};

const getFileInput = () => screen.getByLabelText('Excel file made from the template');

describe('PartnerImportUploadCard', () => {
  it('names the limits of a file and what happens to codes already in the directory', () => {
    renderCard();

    expect(screen.getByRole('region', { name: 'Upload a file' })).toHaveTextContent(
      'Up to 5.000 rows or 5 MB',
    );
    expect(
      screen.getByText(/A row whose code is already in the directory is skipped/),
    ).toBeVisible();
  });

  it('asks for a file before uploading', async () => {
    const { upload } = renderCard();

    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No file chosen. Choose an Excel file made from the template',
    );
    expect(upload).not.toHaveBeenCalled();
  });

  it('sends the rows of the template, then empties the card', async () => {
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx(
      [
        partnerImportHeader('Tên đối tác *', 'Loại đối tác *', 'Mã số thuế'),
        ['Công ty CP In Hoa Sen', 'Tổ chức', '0312345678'],
      ],
      'DanhBaDoiTac.xlsx',
    );
    const bodies: unknown[] = [];
    server.use(
      http.post('*/partner-imports', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(partnerImportFixture, { status: 201 });
      }),
    );

    await userEvent.upload(getFileInput(), file);
    expect(screen.getByText('DanhBaDoiTac.xlsx')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    await waitFor(() => expect(screen.queryByText('DanhBaDoiTac.xlsx')).not.toBeInTheDocument());
    expect(bodies).toEqual([
      {
        fileName: 'DanhBaDoiTac.xlsx',
        rows: [
          {
            rowNumber: 1,
            cells: { name: 'Công ty CP In Hoa Sen', kind: 'Tổ chức', taxCode: '0312345678' },
          },
        ],
      },
    ]);
  });

  it('keeps a file that is not the template, with the reason (2a)', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx([['Mã', 'Tên']], 'DanhBa-thang-1.xlsx');

    await userEvent.upload(getFileInput(), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The file does not match the template. Download the template and try again',
    );
    expect(screen.getByText('DanhBa-thang-1.xlsx')).toBeVisible();
    expect(getFileInput()).toHaveAttribute('aria-invalid', 'true');
    expect(bodies).toEqual([]);
  });

  it('refuses a file of another kind by its name, dropped or picked past the filter (2a)', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />, { locale: 'vi' });
    const input = screen.getByLabelText('Tệp Excel theo mẫu');
    const file = new File(['Mã đối tác,Tên đối tác'], 'DanhBa.csv', { type: 'text/csv' });

    // The dialog of the browser offers .xlsx files first, and still lets others be picked.
    await userEvent.setup({ applyAccept: false }).upload(input, file);
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^Tệp DanhBa\.csv không đúng loại\. Hãy chọn tệp Excel \.xlsx$/,
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('DanhBa.csv')).toBeVisible();
    expect(bodies).toEqual([]);
  });

  it('refuses a file renamed to .xlsx, which is not a workbook (2a)', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />, { locale: 'vi' });
    const input = screen.getByLabelText('Tệp Excel theo mẫu');

    await userEvent.upload(input, new File(['Ghi chú'], 'DanhBa.xlsx', { type: XLSX_TYPE }));
    await userEvent.click(screen.getByRole('button', { name: 'Tải lên' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /^Tệp không hợp lệ hoặc có mã độc\. Hãy chọn tệp khác$/,
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(bodies).toEqual([]);
  });

  it('removes the chosen file, and with it the reason it was refused', async () => {
    renderWithProviders(<CardWithCreation />);
    await userEvent.upload(getFileInput(), await toXlsx([['Mã', 'Tên']], 'DanhBa.xlsx'));
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));
    await screen.findByRole('alert');

    await userEvent.click(screen.getByRole('button', { name: 'Remove DanhBa.xlsx' }));

    expect(screen.queryByText('DanhBa.xlsx')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('waits while the rows are on their way, and shows why the API refused them', () => {
    renderCard({ isBusy: true, problemText: 'The server could not be reached' });

    expect(screen.getByRole('button', { name: 'Uploading…' })).toBeDisabled();
    expect(screen.getByRole('alert')).toHaveTextContent('The server could not be reached');
  });

  it('drops the reason the last file was refused once another file is chosen', async () => {
    const { clearProblem } = renderCard({ problemText: 'The server could not be reached' });

    await userEvent.upload(getFileInput(), await toXlsx([['Mã', 'Tên']], 'DanhBa-moi.xlsx'));

    expect(clearProblem).toHaveBeenCalled();
  });

  it('says why the API refused the file, until another one is chosen', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx(
      [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
      'A.xlsx',
    );

    await userEvent.upload(getFileInput(), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The system ran into an error, reference code req-upload. Please try again or send this ' +
        'code to an administrator',
    );
    // The file is not at fault.
    expect(getFileInput()).not.toHaveAttribute('aria-invalid', 'true');
    expect(bodies).toHaveLength(1);
    await userEvent.upload(getFileInput(), await toXlsx([['Mã', 'Tên']], 'B.xlsx'));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it.each([
    [
      'the proxy, without a code',
      () =>
        new HttpResponse('<html><body>413 Request Entity Too Large</body></html>', {
          status: 413,
          headers: { 'Content-Type': 'text/html' },
        }),
    ],
    [
      'the API',
      () => HttpResponse.json({ code: EApiErrorCode.PartnerImportTooLarge }, { status: 413 }),
    ],
  ])(
    'says the file holds too much data when %s refuses it as too large (2b)',
    async (_, answer) => {
      server.use(http.post('*/partner-imports', answer));
      renderWithProviders(<CardWithCreation />);
      const file = await toXlsx(
        [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
        'A.xlsx',
      );

      await userEvent.upload(getFileInput(), file);
      await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The file holds too much data to send at once. Split it into smaller files',
      );
      expect(getFileInput()).toHaveAttribute('aria-invalid', 'true');
    },
  );

  it('says the user may not import when the API refuses them, the file not at fault', async () => {
    server.use(
      http.post('*/partner-imports', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx(
      [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
      'A.xlsx',
    );

    await userEvent.upload(getFileInput(), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );
    expect(getFileInput()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('A.xlsx')).toBeVisible();
  });

  it('names the cell Excel changed, and sends nothing', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />);
    const written = await writeXlsxFile([
      partnerImportHeader('Tên đối tác', 'Loại đối tác', 'Mã số thuế').map((value) => ({
        value,
        type: String,
      })),
      [
        { value: 'Minh An', type: String },
        { value: 'Tổ chức', type: String },
        { value: 101234567, type: Number },
      ],
    ]).toBlob();

    await userEvent.upload(getFileInput(), new File([written], 'DanhBa.xlsx', { type: XLSX_TYPE }));
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Cell C2 (Tax code) holds a number or a date, so Excel may have changed the value, such as by dropping leading zeros. Format the column as Text and type the value again',
    );
    expect(bodies).toEqual([]);
  });

  it('drops a file the browser no longer reads, as once it was saved again, to be chosen anew', async () => {
    const bodies = recordUploads();
    renderWithProviders(<CardWithCreation />);
    const file = await toXlsx(
      [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
      'A.xlsx',
    );
    // What Chrome does once the file chosen was changed on disk.
    Object.defineProperty(file, 'arrayBuffer', {
      value: () =>
        Promise.reject(new DOMException('The file could not be read', 'NotReadableError')),
    });

    await userEvent.upload(getFileInput(), file);
    await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The file changed or moved after it was chosen. Choose it again',
    );
    expect(screen.queryByText('A.xlsx')).not.toBeInTheDocument();
    expect(bodies).toEqual([]);
  });

  it('keeps the file unmarked when the reader cannot be loaded, as when the network drops', async () => {
    const bodies = recordUploads();
    // What the browser does when the reader's chunk cannot be fetched, as after a deploy.
    vi.doMock('read-excel-file/universal', () => {
      throw new TypeError('Failed to fetch dynamically imported module');
    });
    try {
      renderWithProviders(<CardWithCreation />);
      const file = await toXlsx(
        [partnerImportHeader('Tên đối tác', 'Loại đối tác'), ['Minh An', 'Tổ chức']],
        'A.xlsx',
      );

      await userEvent.upload(getFileInput(), file);
      await userEvent.click(screen.getByRole('button', { name: 'Upload' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The file could not be read. Try again',
      );
      expect(getFileInput()).not.toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByText('A.xlsx')).toBeVisible();
      expect(bodies).toEqual([]);
    } finally {
      vi.doUnmock('read-excel-file/universal');
    }
  });
});
