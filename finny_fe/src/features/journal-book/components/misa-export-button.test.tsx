import { EApiErrorCode } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  generalJournalPageFixture,
  mindraFixture,
  misaExportCheckAccountsFixture,
  misaExportCheckCatchUpFixture,
  misaExportCheckNoEntriesFixture,
  misaExportCheckNothingNewFixture,
  misaExportFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { MisaExportButton } from './misa-export-button';

import type { IMisaExportCheck, IMisaExportInput } from '@finny/shared';

const DONE = 'Đã xuất sang MISA. Kỳ 01/2027: 12 dòng bút toán, tệp so-nhat-ky-chung-01-2027.xlsx';

/** Answers the check with `check`, and keeps what each request asked for. */
const recordRequests = (check?: IMisaExportCheck) => {
  const checked: IMisaExportInput[] = [];
  const made: IMisaExportInput[] = [];
  server.use(
    http.post('*/misa-exports/check', async ({ request }) => {
      checked.push((await request.json()) as IMisaExportInput);
      return check ? HttpResponse.json(check) : undefined;
    }),
    http.post('*/misa-exports', async ({ request }) => {
      made.push((await request.json()) as IMisaExportInput);
      return undefined;
    }),
  );
  return { checked, made };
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

const renderButton = () => {
  signInWith([], mindraFixture);
  return renderWithProviders(<MisaExportButton />, { locale: 'vi', route: '/ledger/journal' });
};

/** Opens the dialog and presses "Xuất" on the period of the journal. */
const exportPeriod = async (user: ReturnType<typeof userEvent.setup>, onlyNew = false) => {
  await user.click(await screen.findByRole('button', { name: 'Xuất sang MISA' }));
  const dialog = screen.getByRole('dialog', { name: 'Xuất sang MISA' });
  if (onlyNew) {
    await user.click(
      within(dialog).getByRole('checkbox', { name: 'Chỉ bút toán chưa có trong lượt xuất nào' }),
    );
  }
  await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));
};

describe('MisaExportButton', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('is not there for someone the backend does not let export (11f)', async () => {
    const read = vi.fn();
    server.use(
      http.get('*/general-journal', () => {
        read();
        const meta = { ...generalJournalPageFixture.meta, canExportMisa: false };
        return HttpResponse.json({ ...generalJournalPageFixture, meta });
      }),
    );
    renderButton();

    await waitFor(() => expect(read).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Xuất sang MISA' })).not.toBeInTheDocument();
  });

  it('exports the period of the journal, saves its file and says so (Figma 1475:257771, 1475:258393)', async () => {
    const user = userEvent.setup();
    const { checked, made } = recordRequests();
    const saved = recordSavedFiles();
    renderButton();

    await user.click(await screen.findByRole('button', { name: 'Xuất sang MISA' }));
    const dialog = screen.getByRole('dialog', { name: 'Xuất sang MISA' });
    expect(dialog).toHaveAccessibleDescription(
      'Xuất các bút toán đã ghi sổ của kỳ ra tệp Excel để nhập vào MISA.',
    );
    expect(within(dialog).getByRole('combobox', { name: 'Kỳ' })).toHaveTextContent('01/2027');
    expect(
      within(dialog).getByRole('checkbox', { name: 'Chỉ bút toán chưa có trong lượt xuất nào' }),
    ).not.toBeChecked();
    expect(
      within(dialog).getByText(
        'Hãy xuất danh bạ đối tác mới trong kỳ (FIN-03) và nhập vào MISA trước khi nhập tệp này',
      ),
    ).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Xuất' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(checked).toEqual([{ periodId: 'ap-2027-01', onlyNew: false }]);
    expect(made).toEqual([{ periodId: 'ap-2027-01', onlyNew: false }]);
    expect(saved).toEqual([misaExportFixture.fileName]);
  });

  it('says under the period that it has no posted entry, and makes nothing (11a)', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests(misaExportCheckNoEntriesFixture);
    renderButton();

    await exportPeriod(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Kỳ 01/2027 chưa có bút toán đã ghi sổ để xuất. Hãy chọn kỳ khác',
    );
    expect(screen.getByRole('combobox', { name: 'Kỳ' })).toHaveAttribute('aria-invalid', 'true');
    expect(made).toEqual([]);
  });

  it('names each account whose MISA rule is not settled, one a line (11c, Figma 1475:260231)', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests(misaExportCheckAccountsFixture);
    renderButton();

    await exportPeriod(user);

    const dialog = await screen.findByRole('dialog', { name: 'Chưa xuất được sang MISA' });
    expect(
      within(dialog).getByText(
        'Tài khoản 3386 chưa xác nhận tài khoản MISA tương ứng. Hãy xác nhận ở Bảng tra tài khoản MISA cũ rồi xuất lại.',
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Tài khoản 221 chưa có quy tắc ngầm định còn hiệu lực ở ngày 15/01/2027. Hãy thêm quy tắc rồi xuất lại',
      ),
    ).toBeInTheDocument();
    expect(made).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Đóng' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('says nothing is left when only new entries are asked for (11d, Figma 1475:258993)', async () => {
    const user = userEvent.setup();
    const { checked, made } = recordRequests(misaExportCheckNothingNewFixture);
    renderButton();

    await exportPeriod(user, true);

    const dialog = await screen.findByRole('dialog', { name: 'Không có gì để xuất' });
    expect(dialog).toHaveAccessibleDescription(
      'Kỳ 01/2027 không còn bút toán chưa xuất. Mọi bút toán của kỳ đã xuất sang MISA trước đó. Hãy bỏ đánh dấu để xuất lại cả kỳ.',
    );
    expect(checked).toEqual([{ periodId: 'ap-2027-01', onlyNew: true }]);
    expect(made).toEqual([]);
  });

  it('asks before exporting a catch-up period, and exports on "Vẫn xuất" (11e, Figma 1475:260840)', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests(misaExportCheckCatchUpFixture);
    recordSavedFiles();
    renderButton();

    await exportPeriod(user);

    const dialog = await screen.findByRole('dialog', { name: 'Kỳ nhập bù' });
    expect(dialog).toHaveAccessibleDescription(
      'Kỳ 01/2027 là kỳ nhập bù, đã có trên MISA. Xuất lại có thể ghi trùng số trên MISA. Bạn vẫn muốn xuất?',
    );
    expect(made).toEqual([]);

    await user.click(within(dialog).getByRole('button', { name: 'Vẫn xuất' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(made).toHaveLength(1);
  });

  it('stays open until the export is made: closed before, its file would be lost', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('*/misa-exports', async () => {
        await delay(200);
        return undefined;
      }),
    );
    const saved = recordSavedFiles();
    renderButton();

    await exportPeriod(user);

    const dialog = screen.getByRole('dialog', { name: 'Xuất sang MISA' });
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();
    await user.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: 'Xuất sang MISA' })).toBeInTheDocument();

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(saved).toEqual([misaExportFixture.fileName]);
  });

  it('asks to press again when someone changed the books meanwhile', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('*/misa-exports', () =>
        HttpResponse.json(
          { code: EApiErrorCode.MisaExportStale, message: 'stale' },
          { status: 409 },
        ),
      ),
    );
    renderButton();

    await exportPeriod(user);

    const dialog = screen.getByRole('dialog', { name: 'Xuất sang MISA' });
    expect(
      await within(dialog).findByText('Sổ vừa có thay đổi trong lúc xuất. Hãy bấm xuất lại.'),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Xuất' })).toBeEnabled();
  });

  it('fetches only the file again when it did not arrive after the export', async () => {
    const user = userEvent.setup();
    const { made } = recordRequests();
    let fileRequests = 0;
    server.use(
      http.get('*/misa-exports/:id/file', () => {
        fileRequests += 1;
        return fileRequests === 1 ? HttpResponse.json({}, { status: 503 }) : undefined;
      }),
    );
    const saved = recordSavedFiles();
    renderButton();

    await exportPeriod(user);

    expect(
      await screen.findByText('Đã xuất kỳ 01/2027 nhưng tệp chưa tải về máy. Hãy bấm Tải lại tệp.'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tải lại tệp' }));

    expect(await screen.findByText(DONE)).toBeInTheDocument();
    expect(made).toHaveLength(1);
    expect(saved).toEqual([misaExportFixture.fileName]);
  });
});
