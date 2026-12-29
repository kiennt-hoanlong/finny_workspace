import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { misaEntryEditPath, misaEntryPath } from '@/features/journal';
import {
  expectRefusedPage,
  findToast,
  mindraFixture,
  misaEntryDetailFixture,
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
    server.use(
      answerEntry(404, { code: EApiErrorCode.MisaEntryNotFound, mentions: ['BT-2027-00001'] }),
    );

    await act(async () => queryClient.refetchQueries({ type: 'active' }));

    expect(description).toBeInTheDocument();
    expect(screen.queryByText('another page')).not.toBeInTheDocument();
  });
});

describe.each(PAGES)('an entry %s cannot show', (_, route, actions) => {
  it('goes back to the list, and says that the MISA version does not have it (4.18, 2a)', async () => {
    const { router } = await renderAt(
      route,
      actions,
      answerEntry(404, { code: EApiErrorCode.MisaEntryNotFound, mentions: ['BT-2027-00003'] }),
    );

    await findToast('Không tìm thấy bút toán BT-2027-00003. Hãy quay về danh sách rồi chọn lại');
    expect(router.state.location.pathname + router.state.location.search).toBe(LIST);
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
