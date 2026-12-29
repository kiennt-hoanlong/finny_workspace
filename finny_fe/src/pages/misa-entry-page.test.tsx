import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { misaEntryEditPath, misaEntryPath } from '@/features/journal';
import {
  expectRefusedPage,
  findToast,
  mindraFixture,
  misaEntryDetailFixture,
  orphanMisaEntryDetailFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';

import { routes } from '../router';
import { EditMisaEntryPage } from './edit-misa-entry-page';
import { MisaEntryPage } from './misa-entry-page';

import type { RequestHandler } from 'msw';

const MISA_URL = '*/journal-entries/:id/misa-version';
const LIST = '/ledger/journal?version=MISA&period=ap-2027-01&page=2';
const VIEW = [EPermissionAction.View];
const AMEND = [EPermissionAction.View, EPermissionAction.AmendPosted];
/** The MISA version does not have the entry (4.18, 2a). */
const GONE = { code: EApiErrorCode.MisaEntryNotFound, mentions: ['BT-2027-00003'] };

const cellsOf = (actions: EPermissionAction[]) =>
  actions.map((action) => composePermissionCode(EAuditModule.Fin13, action));

const renderAt = async (
  route: string,
  actions: EPermissionAction[],
  ...handlers: RequestHandler[]
) => {
  signInWith(cellsOf(actions), mindraFixture);
  server.use(...handlers);
  const app = renderWithProviders(
    <main>
      <Routes>
        <Route element={<MisaEntryPage />} path="ledger/entries/:entryId/misa" />
        <Route element={<EditMisaEntryPage />} path="ledger/entries/:entryId/misa/edit" />
        <Route element={<p>another page</p>} path="*" />
      </Routes>
    </main>,
    { locale: 'vi' },
  );
  await act(async () => app.router.navigate(route, { state: { misaList: LIST } }));
  return app;
};

const answerEntry = (status: number, body: object = {}) =>
  http.get(MISA_URL, () => HttpResponse.json(body, { status }));

/** Both pages read the same entry: what keeps them from showing it is told the same way. */
const PAGES: [name: string, route: string, actions: EPermissionAction[]][] = [
  ['the page of the entry', misaEntryPath('je-1'), VIEW],
  ['the edit', misaEntryEditPath('je-1'), AMEND],
];

describe('MisaEntryPage', () => {
  it('shows the entry as the MISA version has it, to whoever may view the books', async () => {
    await renderAt(misaEntryPath('je-1'), VIEW);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'BT-2027-00001 · Thuê văn phòng tháng 1',
      }),
    ).toBeInTheDocument();
    expect(document.title).toContain('BT-2027-00001');
  });

  it('refuses whoever may not view the books', async () => {
    signInWith([], mindraFixture);

    await expectRefusedPage({
      routes,
      route: misaEntryPath('je-1'),
      sentence: 'Bạn không có quyền xem sổ kế toán tại Mindra. Hãy liên hệ quản trị viên',
    });
  });
});

describe('EditMisaEntryPage', () => {
  it('opens the form once the entry and the lists are read', async () => {
    await renderAt(misaEntryEditPath('je-1'), AMEND);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Sửa bút toán BT-2027-00001 ở version MISA',
      }),
    ).toBeInTheDocument();
    expect(document.title).toContain('Sửa bút toán BT-2027-00001 ở version MISA');
  });

  it('refuses whoever may only view the books', async () => {
    let reads = 0;
    server.use(
      http.get(MISA_URL, () => {
        reads += 1;
        return HttpResponse.json(misaEntryDetailFixture);
      }),
    );
    signInWith(cellsOf(VIEW), mindraFixture);

    await expectRefusedPage({
      routes,
      route: misaEntryEditPath('je-1'),
      sentence: 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    });
    expect(reads).toBe(0);
  });

  it('keeps what was typed when reading the entry again finds it gone', async () => {
    const { queryClient } = await renderAt(misaEntryEditPath('je-1'), AMEND);
    const description = await screen.findByRole('textbox', { name: 'Diễn giải' });
    await userEvent.type(description, ' (đã sửa)');
    let reads = 0;
    server.use(
      http.get(MISA_URL, () => {
        reads += 1;
        return HttpResponse.json(GONE, { status: 404 });
      }),
    );

    await act(async () => queryClient.refetchQueries({ type: 'active' }));

    expect(reads).toBe(1);
    expect(screen.getByRole('textbox', { name: 'Diễn giải' })).toHaveValue(
      'Thuê văn phòng tháng 1 (đã sửa)',
    );
    expect(screen.queryByText('another page')).not.toBeInTheDocument();
  });
});

/** Presses "Lấy theo version gốc", answered by `failure`; the entry then reads as `answer` says. */
const chooseInVain = async (failure: { status: number; body: object }, answer: RequestHandler) => {
  const app = await renderAt(
    misaEntryPath('je-1'),
    AMEND,
    answerEntry(200, orphanMisaEntryDetailFixture),
    http.post(`${MISA_URL}/take-original`, () => {
      server.use(answer);
      return HttpResponse.json(failure.body, { status: failure.status });
    }),
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Lấy theo version gốc' }));
  return app;
};

describe.each([
  {
    name: 'refused because someone else chose first (UC 4.20, 3c)',
    failure: { status: 409, body: { code: EApiErrorCode.MisaEntryHandled } },
    sentence: 'Việc này vừa được người khác làm. Hãy tải lại trang',
  },
  {
    name: 'that got no answer in time, and may have been carried out',
    failure: { status: 504, body: {} },
    sentence:
      'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
  },
])('a choice $name', ({ failure, sentence }) => {
  it('leads to the list when the entry is out, and says no other sentence', async () => {
    const { router } = await chooseInVain(failure, answerEntry(404, GONE));

    await waitFor(() =>
      expect(router.state.location.pathname + router.state.location.search).toBe(LIST),
    );
    await findToast(sentence);
    expect(screen.queryByText(/^Không tìm thấy bút toán/)).not.toBeInTheDocument();
  });

  it('shows what became of the entry when it is still there', async () => {
    const { router } = await chooseInVain(failure, answerEntry(200, misaEntryDetailFixture));

    await findToast(sentence);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Lấy theo version gốc' })).toBeNull(),
    );
    expect(router.state.location.pathname).toBe(misaEntryPath('je-1'));
  });
});

describe.each(PAGES)('an entry %s cannot show', (_, route, actions) => {
  it('goes back to the list, and says that the MISA version does not have it (4.18, 2a)', async () => {
    const { router } = await renderAt(route, actions, answerEntry(404, GONE));

    await findToast('Không tìm thấy bút toán BT-2027-00003. Hãy quay về danh sách rồi chọn lại');
    await waitFor(() =>
      expect(router.state.location.pathname + router.state.location.search).toBe(LIST),
    );
  });

  it.each([
    ['no entry has the id', 404, EApiErrorCode.JournalEntryNotFound],
    ['the address holds no id at all', 400, EApiErrorCode.BadRequest],
  ])('says there is no such page: %s', async (_case, status, code) => {
    await renderAt(route, actions, answerEntry(status, { code }));

    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
  });

  it('offers to read it again after a failure', async () => {
    await renderAt(route, actions, answerEntry(500, { requestId: 'E20270128-0932' }));

    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    server.use(answerEntry(200, misaEntryDetailFixture));
    act(() => retry.click());

    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('BT-2027-00001'),
    );
  });
});
