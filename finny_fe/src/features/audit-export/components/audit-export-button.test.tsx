import { EApiErrorCode, EAuditExportStatus, IDEMPOTENCY_KEY_HEADER } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { renderWithProviders, server, signInWith } from '@/test-utils';

import { resetAuditExportRun } from '../export-run';
import { AuditExportButton } from './audit-export-button';
import { AuditExportNotices } from './audit-export-notices';

const FILTER = { from: '2027-01-06', to: '2027-01-12', module: 'FIN-13' } as const;
const EXPORT_ID = '3f0c2a6e-7a4b-4d55-9d0e-8b1f6c2a9e10';
const QUESTION = 'Số dòng sẽ xuất: 8. Xuất các dòng nhật ký đang lọc ra tệp Excel?';
const DONE = 'Đã xuất 8 dòng nhật ký ra tệp Excel';

interface IBackend {
  count?: number;
  status?: EAuditExportStatus;
  createDelayMs?: number;
}

/** Answers the four routes of the export, and keeps what each was asked. */
const answerExport = ({
  count = 8,
  status = EAuditExportStatus.Ready,
  createDelayMs = 0,
}: IBackend = {}) => {
  const asked = {
    counts: [] as string[],
    made: [] as { body: unknown; key: string | null }[],
    files: 0,
  };
  server.use(
    http.get('*/audit-logs/export/count', ({ request }) => {
      asked.counts.push(new URL(request.url).search);
      return HttpResponse.json({ count, upToSeq: count === 0 ? null : 10245 });
    }),
    http.post('*/audit-logs/exports', async ({ request }) => {
      asked.made.push({
        body: await request.json(),
        key: request.headers.get(IDEMPOTENCY_KEY_HEADER),
      });
      await delay(createDelayMs);
      return HttpResponse.json(
        { id: EXPORT_ID, status: EAuditExportStatus.Pending, rowCount: null },
        { status: 202 },
      );
    }),
    http.get(`*/audit-logs/exports/${EXPORT_ID}`, () =>
      HttpResponse.json({
        id: EXPORT_ID,
        status,
        rowCount: status === EAuditExportStatus.Ready ? count : null,
      }),
    ),
    http.get(`*/audit-logs/exports/${EXPORT_ID}/file`, () => {
      asked.files += 1;
      return new HttpResponse('xlsx', {
        headers: {
          'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'content-disposition': `attachment; filename="export.xlsx"; filename*=UTF-8''Audit%20log.xlsx`,
        },
      });
    }),
  );
  return asked;
};

/** Keeps the name of each file saved to the downloads of the browser. */
const recordSavedFiles = () => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:file-1' }));
  const saved: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
    this: HTMLAnchorElement,
  ) {
    saved.push(this.download);
  });
  return saved;
};

const renderButton = (
  permissions: Parameters<typeof signInWith>[0] = ['FIN-21.view', 'FIN-21.export'],
) => {
  signInWith(permissions);
  return renderWithProviders(
    <>
      <AuditExportNotices />
      <main>
        <AuditExportButton filter={FILTER} />
      </main>
    </>,
    { locale: 'vi', route: '/admin/audit-logs' },
  );
};

const pressExport = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole('button', { name: 'Xuất Excel' }));
  return screen.findByRole('dialog');
};

describe('AuditExportButton (FIN-21 UC-04)', () => {
  beforeEach(() => {
    resetAuditExportRun();
  });

  it('is not shown to someone without the Export cell of FIN-21 (A1)', async () => {
    renderButton(['FIN-21.view']);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Xuất Excel' })).not.toBeInTheDocument();
    });
  });

  it('asks before exporting, naming how many lines, and makes nothing on "Không" (steps 2, 3)', async () => {
    const asked = answerExport();
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);

    expect(within(dialog).getByText(QUESTION)).toBeInTheDocument();
    expect(asked.counts).toEqual(['?from=2027-01-06&to=2027-01-12&module=FIN-13']);
    await user.click(within(dialog).getByRole('button', { name: 'Không' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(asked.made).toHaveLength(0);
  });

  it('writes the count with dots between the thousands', async () => {
    answerExport({ count: 1_000_000 });
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);

    expect(within(dialog).getByText(/Số dòng sẽ xuất: 1\.000\.000\./)).toBeInTheDocument();
  });

  it('makes the export, saves its file and says how many lines (steps 3 to 5)', async () => {
    const asked = answerExport();
    const saved = recordSavedFiles();
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);
    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(saved).toEqual(['Audit log.xlsx']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(asked.made).toHaveLength(1);
    expect(asked.made[0]?.body).toEqual({ filter: FILTER, upToSeq: 10245 });
    expect(asked.made[0]?.key).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('dims the button and says "Đang xử lý…" until there is an outcome, and exports once', async () => {
    const asked = answerExport({ createDelayMs: 300 });
    recordSavedFiles();
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);
    const confirm = within(dialog).getByRole('button', { name: 'Xuất' });
    await user.dblClick(confirm);

    const busy = await within(dialog).findByRole('button', { name: 'Đang xử lý…' });
    expect(busy).toBeDisabled();
    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(asked.made).toHaveLength(1);
    expect(asked.files).toBe(1);
  });

  it('goes on when the dialog is closed while it runs: the button of the screen waits, the file comes', async () => {
    answerExport({ createDelayMs: 300 });
    const saved = recordSavedFiles();
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);
    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));
    await user.click(within(dialog).getByRole('button', { name: 'Không' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Đang xử lý…' })).toBeDisabled();
    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(saved).toHaveLength(1);
    expect(await screen.findByRole('button', { name: 'Xuất Excel' })).toBeEnabled();
  });

  it('says there is nothing to export, without the dialog (E1)', async () => {
    const asked = answerExport({ count: 0 });
    const user = userEvent.setup();
    renderButton();

    await user.click(await screen.findByRole('button', { name: 'Xuất Excel' }));

    expect(
      await screen.findByText('Không có dòng nhật ký nào để xuất. Hãy đổi điều kiện lọc'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(asked.made).toHaveLength(0);
  });

  it('says to narrow the filters past a million lines, without the dialog (E3)', async () => {
    const asked = answerExport({ count: 1_000_001 });
    const user = userEvent.setup();
    renderButton();

    await user.click(await screen.findByRole('button', { name: 'Xuất Excel' }));

    expect(
      await screen.findByText('Có hơn 1.000.000 dòng. Hãy thu hẹp bộ lọc rồi xuất lại'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(asked.made).toHaveLength(0);
  });

  it('says the export failed, keeps the dialog and lets "Xuất" be pressed again (E2)', async () => {
    answerExport({ status: EAuditExportStatus.Failed });
    const saved = recordSavedFiles();
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);
    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));

    expect(
      await screen.findByText('Xuất nhật ký không thành công. Hãy thử lại'),
    ).toBeInTheDocument();
    expect(await within(dialog).findByRole('button', { name: 'Xuất' })).toBeEnabled();
    expect(saved).toHaveLength(0);
  });

  it('tells a refusal of the server by its code, not as a failed file (E3 sent straight)', async () => {
    answerExport();
    server.use(
      http.post('*/audit-logs/exports', () =>
        HttpResponse.json({ code: EApiErrorCode.AuditExportTooLarge }, { status: 422 }),
      ),
    );
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);
    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));

    expect(
      await screen.findByText('Có hơn 1.000.000 dòng. Hãy thu hẹp bộ lọc rồi xuất lại'),
    ).toBeInTheDocument();
  });

  it('says the connection was lost when the count cannot be read, and reads again on "Tải lại"', async () => {
    const asked = answerExport();
    server.use(http.get('*/audit-logs/export/count', () => HttpResponse.error(), { once: true }));
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);

    expect(
      within(dialog).getByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Tải lại' }));
    expect(
      await within(await screen.findByRole('dialog')).findByText(QUESTION),
    ).toBeInTheDocument();
    expect(asked.made).toHaveLength(0);
  });

  it('counts once when the button is pressed twice', async () => {
    const asked = answerExport();
    const user = userEvent.setup();
    renderButton();

    await user.dblClick(await screen.findByRole('button', { name: 'Xuất Excel' }));
    await screen.findByRole('dialog');

    expect(asked.counts).toHaveLength(1);
  });

  it('goes on with the same export, under the same key, when "Xuất" is pressed again after a lost connection', async () => {
    const asked = answerExport();
    server.use(
      http.get(`*/audit-logs/exports/${EXPORT_ID}`, () => HttpResponse.error(), { once: true }),
    );
    const saved = recordSavedFiles();
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);
    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));
    // The sentence of a press that saves nothing typed: no "Dữ liệu chưa được lưu".
    expect(
      await screen.findByText('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
    ).toBeInTheDocument();
    await user.click(await within(dialog).findByRole('button', { name: 'Xuất' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(asked.made).toHaveLength(1);
    expect(saved).toHaveLength(1);
  });

  it('asks for a new export when the one it had is gone', async () => {
    const asked = answerExport();
    server.use(
      http.get(
        `*/audit-logs/exports/${EXPORT_ID}`,
        () => HttpResponse.json({ code: EApiErrorCode.NotFound }, { status: 404 }),
        { once: true },
      ),
    );
    recordSavedFiles();
    const user = userEvent.setup();
    renderButton();

    const dialog = await pressExport(user);
    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));
    await user.click(await within(dialog).findByRole('button', { name: 'Xuất' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(asked.made).toHaveLength(2);
    expect(asked.made[0]?.key).not.toBe(asked.made[1]?.key);
  });
});
