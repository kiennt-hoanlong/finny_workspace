import {
  EApiErrorCode,
  EAuditObjectType,
  ECompanyRole,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  fin03Cells,
  hoanLongFixture,
  partnerAliasFixtures,
  partnerFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerAliasCard } from './partner-alias-card';

import type { IPartnerAlias } from '@finny/shared';

const USED = 'Cty Thiết bị An Phú';
const REMOVE_USED = `Xóa tên gọi khác ${USED}`;
const QUESTION = `${REMOVE_USED}?`;

/** Serves the names, and drops the one a deletion names. Keeps the body of each deletion. */
const serveAliases = (aliases: IPartnerAlias[] = partnerAliasFixtures): unknown[] => {
  const removals: unknown[] = [];
  let names = aliases;
  server.use(
    http.get('*/partners/:id/aliases', () => HttpResponse.json(names)),
    http.post('*/partners/:id/aliases/remove', async ({ request }) => {
      const body = (await request.json()) as { name: string };
      removals.push(body);
      names = names.filter(({ name }) => name !== body.name);
      return HttpResponse.json(partnerFixture);
    }),
  );
  return removals;
};

const renderCard = (status: EPartnerStatus = EPartnerStatus.Active) =>
  renderWithProviders(<PartnerAliasCard partner={{ id: 'pt-1', status }} />, { locale: 'vi' });

/** The card, once its names and the cells of the user are read. */
const openCard = async (status?: EPartnerStatus): Promise<HTMLElement> => {
  const { queryClient } = renderCard(status);
  await waitFor(() => expect(queryClient.isFetching()).toBe(0));
  return screen.getByRole('region', { name: 'Tên gọi khác' });
};

const readRows = (): (string | null)[][] => {
  const [, ...rows] = within(screen.getByRole('table')).getAllByRole('row');
  return rows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map(({ textContent }) => textContent),
  );
};

const askToRemove = async (): Promise<HTMLElement> => {
  await userEvent.click(await screen.findByRole('button', { name: REMOVE_USED }));
  return screen.getByRole('dialog', { name: QUESTION });
};

beforeAll(stubModalDialogs);

beforeEach(() => {
  stubViewportWidth(1440);
  signInWith(fin03Cells(EPermissionAction.Update));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PartnerAliasCard (UC 4.3 step 5, design 4.3)', () => {
  it('says how the partner came by each name, newest first', async () => {
    serveAliases();
    const card = await openCard();

    expect(within(card).getByText('Gõ tên gọi khác ở ô tìm vẫn ra đối tác này')).toBeVisible();
    expect(
      within(card)
        .getAllByRole('columnheader')
        .map((header) => header.textContent || header.getAttribute('aria-label')),
    ).toEqual(['Tên', 'Nguồn sinh', 'Người', 'Thời điểm', 'Thao tác']);
    expect(readRows()).toEqual([
      ['Cty Minh An', 'Gộp', 'Kế toán trưởng', '12/01/2027 10:00', ''],
      [USED, 'Dùng đối tác này', 'Kế toán viên', '08/01/2027 14:15', ''],
      ['Công ty Vật tư Minh An', 'Đổi tên', 'Kế toán trưởng', '06/01/2027 08:05', ''],
    ]);
  });

  it('offers "Xóa" on a name "Dùng đối tác này" added, and on no other (QT-26 c)', async () => {
    serveAliases();
    const card = await openCard();

    expect(
      within(card)
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label')),
    ).toEqual([REMOVE_USED]);
  });

  it('has no column for "Xóa" when no name can go', async () => {
    serveAliases(partnerAliasFixtures.filter(({ name }) => name !== USED));
    const card = await openCard();

    expect(within(card).getAllByRole('columnheader')).toHaveLength(4);
    expect(readRows()[0]).toEqual(['Cty Minh An', 'Gộp', 'Kế toán trưởng', '12/01/2027 10:00']);
  });

  it.each([
    ['a user who may only view', fin03Cells(), undefined, EPartnerStatus.Active],
    [
      'a working company that is inactive',
      fin03Cells(EPermissionAction.Update),
      { ...hoanLongFixture, isActive: false },
      EPartnerStatus.Active,
    ],
    [
      'a merged partner (1a)',
      fin03Cells(EPermissionAction.Update),
      undefined,
      EPartnerStatus.Merged,
    ],
  ])('offers no "Xóa" to %s', async (_case, permissions, company, status) => {
    signInWith(permissions, company);
    serveAliases();
    const card = await openCard(status);

    expect(within(card).getByText(USED)).toBeVisible();
    expect(within(card).queryByRole('button')).not.toBeInTheDocument();
    expect(within(card).getAllByRole('columnheader')).toHaveLength(4);
  });

  it('says so when the partner has no other name', async () => {
    serveAliases([]);
    const card = await openCard();

    expect(within(card).getByText('Chưa có tên gọi khác')).toBeVisible();
    expect(within(card).queryByRole('table')).not.toBeInTheDocument();
  });

  it('gives each name two lines on a phone, and "Xóa" in words', async () => {
    stubViewportWidth(375);
    serveAliases();
    const card = await openCard();

    expect(
      within(card)
        .getAllByRole('listitem')
        .map((item) =>
          within(item)
            .getAllByRole('paragraph')
            .map(({ textContent }) => textContent),
        ),
    ).toEqual([
      ['Cty Minh An', 'Gộp · Kế toán trưởng · 12/01/2027 10:00'],
      [USED, 'Dùng đối tác này · Kế toán viên · 08/01/2027 14:15'],
      ['Công ty Vật tư Minh An', 'Đổi tên · Kế toán trưởng · 06/01/2027 08:05'],
    ]);
    const [remove, ...others] = within(card).getAllByRole('button');
    expect(remove).toHaveAccessibleName(REMOVE_USED);
    expect(remove).toHaveTextContent(/^Xóa$/);
    expect(others).toEqual([]);
  });

  it('says why the names could not be read, and reads them again', async () => {
    serveAliases();
    server.use(http.get('*/partners/:id/aliases', () => HttpResponse.error(), { once: true }));
    const card = await openCard();

    expect(within(card).getByRole('alert')).toHaveTextContent(
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    );
    await userEvent.click(within(card).getByRole('button', { name: 'Tải lại' }));

    expect(await within(card).findByText(USED)).toBeVisible();
    expect(within(card).queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('"Xóa" of another name (UC 4.3 5a)', () => {
  it('asks, then deletes the name and says so; the title of the card takes the focus', async () => {
    const removals = serveAliases();
    await openCard();

    const dialog = await askToRemove();
    expect(within(dialog).getByText('Từ nay gõ tên này sẽ không ra đối tác này nữa')).toBeVisible();
    expect(removals).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText(`Đã xóa tên gọi khác ${USED}`)).toBeVisible();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(removals).toEqual([{ name: USED }]);
    expect(readRows().map(([name]) => name)).toEqual(['Cty Minh An', 'Công ty Vật tư Minh An']);
    expect(screen.getByRole('heading', { name: 'Tên gọi khác' })).toHaveFocus();
  });

  it('keeps the name on "Không"', async () => {
    const removals = serveAliases();
    await openCard();

    const dialog = await askToRemove();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(removals).toEqual([]);
    expect(screen.getByText(USED)).toBeVisible();
  });

  it('waits for the answer once sent: "Không" and Escape no longer leave it', async () => {
    serveAliases();
    server.use(http.post('*/partners/:id/aliases/remove', async () => delay('infinite')));
    await openCard();

    const dialog = await askToRemove();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(await within(dialog).findByRole('button', { name: 'Đang xóa…' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Không' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(dialog).toBeInTheDocument();
  });

  it.each([
    [
      'someone else deleted it (MSG-CHUNG-10)',
      EApiErrorCode.RecordRemoved,
      [
        EAuditObjectType.PartnerAlias,
        USED,
        '',
        'Trần Thị Bình',
        ECompanyRole.Accountant,
        '2027-01-12T03:05:00.000Z',
      ],
      `Tên gọi khác ${USED} đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. ` +
        'Hãy tải lại trang',
    ],
    [
      'a merge made it a name to keep',
      EApiErrorCode.PartnerAliasKept,
      [],
      'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
    ],
    [
      'the partner was merged (MSG-CHUNG-05)',
      EApiErrorCode.PartnerMerged,
      ['DT00131', 'DT00125'],
      'Đối tác DT00131 đang ở trạng thái Đã gộp nên không sửa được. ' +
        'Hãy làm việc này ở đối tác giữ lại DT00125',
    ],
  ])('says so when %s, and reads the names again', async (_case, code, mentions, text) => {
    serveAliases();
    server.use(
      http.post('*/partners/:id/aliases/remove', () => {
        // What the page shows once it has read them again.
        serveAliases(partnerAliasFixtures.slice(0, 1));
        return HttpResponse.json({ code, mentions }, { status: 409 });
      }),
    );
    await openCard();

    const dialog = await askToRemove();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('Chưa xóa được tên gọi khác');
    expect(alert).toHaveTextContent(text);
    // The same press could only be refused again.
    expect(within(dialog).getByRole('button', { name: 'Xóa' })).toBeDisabled();
    await waitFor(() => expect(readRows().map(([name]) => name)).toEqual(['Cty Minh An']));
    // The button that opened the question went with the row.
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));
    expect(screen.getByRole('heading', { name: 'Tên gọi khác' })).toHaveFocus();
  });

  it('can be sent again once the connection is back', async () => {
    const removals = serveAliases();
    server.use(
      http.post('*/partners/:id/aliases/remove', () => HttpResponse.error(), { once: true }),
    );
    await openCard();

    const dialog = await askToRemove();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xóa' }));

    expect(await screen.findByText(`Đã xóa tên gọi khác ${USED}`)).toBeVisible();
    expect(removals).toEqual([{ name: USED }]);
  });
});
