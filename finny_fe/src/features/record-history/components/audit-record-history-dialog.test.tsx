import { useState } from 'react';

import { EAuditObjectType, ERecordHistoryChange } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  composeHistoryEntry,
  composeHistoryPage,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { AuditRecordHistoryDialog } from './audit-record-history-dialog';

import type { IRecordHistoryEntry } from '@finny/shared';

import type { IAuditHistoryTarget } from '../types';

const A: IAuditHistoryTarget = { objectType: EAuditObjectType.Department, objectId: 'dep-a' };
const B: IAuditHistoryTarget = { objectType: EAuditObjectType.User, objectId: 'user-b' };

const composeChanges = (count: number, name: string): IRecordHistoryEntry[] =>
  Array.from({ length: count }, (_, index) =>
    composeHistoryEntry({
      change: ERecordHistoryChange.Updated,
      after: `${name} ${String(count - index)}`,
    }),
  );

interface IServed {
  label?: string | null;
  isDeleted?: boolean;
  changes: IRecordHistoryEntry[];
}

/** The route answers by the id of the record asked; what it was asked is kept. */
const serve = (byId: Record<string, IServed | number>, wait = 0): string[] => {
  const asked: string[] = [];
  server.use(
    http.get('*/api/backend/audit-record-history', async ({ request }) => {
      const url = new URL(request.url);
      asked.push(url.search);
      const objectId = url.searchParams.get('objectId') ?? '';
      const served = byId[objectId];
      if (wait > 0) await delay(wait);
      if (served === undefined || typeof served === 'number') {
        return new HttpResponse(null, { status: served ?? 500 });
      }
      return HttpResponse.json({
        objectType: url.searchParams.get('objectType'),
        objectId,
        objectLabel: served.label ?? null,
        isDeleted: served.isDeleted ?? false,
        ...composeHistoryPage(served.changes, Number(url.searchParams.get('page') ?? 1)),
      });
    }),
  );
  return asked;
};

/** A screen of lines, each with its "Xem lịch sử bản ghi", as the access log will hold the frame. */
const Screen = () => {
  const [target, setTarget] = useState<IAuditHistoryTarget | null>(null);
  return (
    <>
      <button onClick={() => setTarget(A)} type="button">
        lịch sử A
      </button>
      <button onClick={() => setTarget(B)} type="button">
        lịch sử B
      </button>
      <p>danh sách nhật ký</p>
      <AuditRecordHistoryDialog
        formatEntry={({ change, after }) => ({ change, before: '', after: String(after) })}
        label="tên trên dòng"
        onClose={() => setTarget(null)}
        target={target}
      />
    </>
  );
};

const open = async (name: 'A' | 'B') =>
  userEvent.click(screen.getByRole('button', { name: `lịch sử ${name}`, hidden: true }));
const frame = () => screen.getByRole('dialog');

describe('AuditRecordHistoryDialog (FIN-21 UC-02 step 6, UC-03)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('H12, E19: opens the history of the record of the line, both days empty, with "Đóng"', async () => {
    const asked = serve({ 'dep-a': { label: 'KT Kế toán', changes: composeChanges(3, 'A') } });
    renderWithProviders(<Screen />, { locale: 'vi' });

    await open('A');

    expect(await within(frame()).findByRole('table')).toBeInTheDocument();
    expect(
      within(frame()).getByRole('heading', { name: 'Lịch sử thay đổi: KT Kế toán' }),
    ).toBeInTheDocument();
    expect(within(frame()).getByRole('textbox', { name: 'Từ ngày' })).toHaveValue('');
    expect(within(frame()).getByRole('textbox', { name: 'Đến ngày' })).toHaveValue('');
    expect(within(frame()).getAllByRole('row')).toHaveLength(4);
    expect(within(frame()).getByRole('button', { name: 'Đóng' })).toBeInTheDocument();
    expect(asked).toEqual([`?objectType=DEPARTMENT&objectId=dep-a&page=1&limit=20`]);
    // The screen under the frame is still there.
    expect(screen.getByText('danh sách nhật ký')).toBeInTheDocument();
  });

  it('H13, E19: "Đóng" closes the frame, and opening it again reads again from the start', async () => {
    const asked = serve({ 'dep-a': { changes: composeChanges(21, 'A') } });
    renderWithProviders(<Screen />, { locale: 'vi' });
    await open('A');
    await userEvent.click(await within(frame()).findByRole('button', { name: 'Xem thêm' }));
    await waitFor(() => expect(within(frame()).getAllByRole('row')).toHaveLength(22));

    await userEvent.click(within(frame()).getByRole('button', { name: 'Đóng' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await open('A');
    await waitFor(() => expect(within(frame()).getAllByRole('row')).toHaveLength(21));
    expect(asked.at(-1)).toBe('?objectType=DEPARTMENT&objectId=dep-a&page=1&limit=20');
  });

  it('H15, E18: a deleted record says so over its milestones, whatever the days', async () => {
    serve({
      'dep-a': {
        isDeleted: true,
        changes: [composeHistoryEntry({ change: ERecordHistoryChange.Deleted, before: 'KT' })],
      },
    });
    renderWithProviders(<Screen />, { locale: 'vi' });

    await open('A');

    expect(
      await within(frame()).findByText(
        'Bản ghi đã bị xóa nên không còn trang chi tiết. Lịch sử chỉ mở được từ nhật ký truy cập',
      ),
    ).toBeInTheDocument();
    expect(within(frame()).getByRole('cell', { name: 'Xóa' })).toBeInTheDocument();
    // Until the answer names the record, the frame is titled by the name on the line.
    expect(
      within(frame()).getByRole('heading', { name: 'Lịch sử thay đổi: tên trên dòng' }),
    ).toBeInTheDocument();
  });

  it('E21, E23: another record replaces the first, with none of its milestones and its own days', async () => {
    serve(
      {
        'dep-a': { changes: composeChanges(2, 'A') },
        'user-b': { changes: composeChanges(2, 'B') },
      },
      50,
    );
    renderWithProviders(<Screen />, { locale: 'vi' });
    await open('A');
    await open('B');

    expect(await within(frame()).findByRole('cell', { name: 'B 2' })).toBeInTheDocument();
    expect(within(frame()).queryByRole('cell', { name: /^A / })).not.toBeInTheDocument();
    expect(within(frame()).getByRole('textbox', { name: 'Từ ngày' })).toHaveValue('');
  });

  it('R19: a read that fails is told in the frame with "Tải lại", which reads again', async () => {
    const answers: Record<string, IServed | number> = { 'dep-a': 500 };
    const asked = serve(answers);
    renderWithProviders(<Screen />, { locale: 'vi' });
    await open('A');

    await userEvent.click(await within(frame()).findByRole('button', { name: 'Tải lại' }));
    expect(asked).toHaveLength(2);
    expect(screen.getByText('danh sách nhật ký')).toBeInTheDocument();

    answers['dep-a'] = { changes: composeChanges(1, 'A') };
    await userEvent.click(await within(frame()).findByRole('button', { name: 'Tải lại' }));
    expect(await within(frame()).findByRole('cell', { name: 'A 1' })).toBeInTheDocument();
  });

  it('R01, R14: says E1 for days without a milestone and E2 for a record without any', async () => {
    serve({ 'dep-a': { changes: [] } });
    renderWithProviders(<Screen />, { locale: 'vi' });
    await open('A');

    expect(await within(frame()).findByText('Chưa có thay đổi nào')).toBeInTheDocument();
    await userEvent.type(
      within(frame()).getByRole('textbox', { name: 'Từ ngày' }),
      '05/01/2027{Enter}',
    );
    expect(await within(frame()).findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
  });

  it('E27: the frame reads in English too', async () => {
    serve({ 'dep-a': { isDeleted: true, label: 'KT', changes: composeChanges(1, 'A') } });
    renderWithProviders(<Screen />, { locale: 'en' });
    await open('A');

    expect(
      await within(frame()).findByRole('heading', { name: 'Change history: KT' }),
    ).toBeInTheDocument();
    expect(within(frame()).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(within(frame()).getByText(/The record was deleted/)).toBeInTheDocument();
  });
});
