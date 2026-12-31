import { useState } from 'react';

import { EAuditAction, ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { composeHistoryChange, composeHistoryEntry, renderWithProviders } from '@/test-utils';

import { RecordHistoryTable } from './record-history-table';

import type { IRecordHistoryEntry } from '@finny/shared';

import type { TFormatHistoryChange } from '../types';

const { Updated } = ERecordHistoryChange;

/** One save that changed three fields, with its comparison of four. */
const SAVE: IRecordHistoryEntry = {
  ...composeHistoryEntry({ id: '9', change: Updated }),
  changes: [
    composeHistoryChange({
      change: Updated,
      field: ERecordHistoryField.Name,
      before: 'A',
      after: 'B',
    }),
    composeHistoryChange({ change: Updated, field: ERecordHistoryField.Phone, after: '0912' }),
    composeHistoryChange({
      change: Updated,
      field: ERecordHistoryField.Email,
      before: 'x',
      after: 'y',
    }),
  ],
  comparison: [
    {
      ...composeHistoryChange({
        change: Updated,
        field: ERecordHistoryField.Name,
        before: 'A',
        after: 'B',
      }),
      isChanged: true,
      key: null,
    },
    {
      ...composeHistoryChange({
        change: Updated,
        field: ERecordHistoryField.Address,
        before: 'Hà Nội',
        after: 'Hà Nội',
      }),
      isChanged: false,
      key: null,
    },
    {
      ...composeHistoryChange({ change: Updated, before: '5', after: '7' }),
      isChanged: true,
      key: 'creditLimit',
    },
  ],
};

const formatEntry: TFormatHistoryChange = ({ change, field, before, after }) => ({
  change: field ?? change,
  before: typeof before === 'string' ? before : '',
  after: typeof after === 'string' ? after : '',
});

const renderTable = (entries: IRecordHistoryEntry[], locale: 'vi' | 'en' = 'vi') =>
  renderWithProviders(
    <RecordHistoryTable
      entries={entries}
      formatEntry={formatEntry}
      formatKey={(key) => (key === 'creditLimit' ? 'Hạn mức' : key)}
    />,
    { locale },
  );

const textOf = (row: HTMLElement): (string | null)[] =>
  within(row)
    .getAllByRole('cell')
    .map(({ textContent }) => textContent);

describe('RecordHistoryTable: one save, one milestone (FIN-21 UC-03)', () => {
  it('H04: tells the moment and the person once, then each field the save changed', () => {
    renderTable([SAVE]);

    const [, first, second, third, ...rest] = screen.getAllByRole('row');
    expect(rest).toEqual([]);
    expect(textOf(first as HTMLElement)).toEqual([
      '12/01/2027 09:00',
      'Quản trị viên',
      'NAME',
      'A',
      'B',
    ]);
    expect(textOf(second as HTMLElement)).toEqual(['', 'PHONE', '', '0912']);
    expect(textOf(third as HTMLElement)).toEqual(['', 'EMAIL', 'x', 'y']);
  });

  it('H07, E11: the moment opens the comparison under the milestone and closes it, by mouse or keys', async () => {
    renderTable([SAVE]);
    const moment = screen.getByRole('button', { name: '12/01/2027 09:00' });
    expect(moment).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByRole('table')).toHaveLength(1);

    moment.focus();
    await userEvent.keyboard('{Enter}');

    expect(moment).toHaveAttribute('aria-expanded', 'true');
    expect(moment).toHaveFocus();
    const [, comparison] = screen.getAllByRole('table');
    const rows = within(comparison as HTMLElement).getAllByRole('row');
    expect(
      within(rows[0] as HTMLElement)
        .getAllByRole('columnheader')
        .map(({ textContent }) => textContent),
    ).toEqual(['Trường', 'Giá trị trước', 'Giá trị sau']);
    // The changed rows say so in a word, not by their colour alone (E12).
    expect(rows.slice(1).map((row) => textOf(row))).toEqual([
      ['NAMEĐã đổi', 'A', 'B'],
      ['ADDRESS', 'Hà Nội', 'Hà Nội'],
      ['Hạn mứcĐã đổi', '5', '7'],
    ]);

    await userEvent.keyboard(' ');
    expect(moment).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getAllByRole('table')).toHaveLength(1);
  });

  it('E09: a milestone that holds no value has nothing to open', () => {
    renderTable([composeHistoryEntry({ change: ERecordHistoryChange.PasswordChanged })]);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '12/01/2027 09:00' })).toBeInTheDocument();
  });

  it('R06: hidden values leave the moment, the person and the action, and say MSG-CHUNG-56', () => {
    renderTable([
      composeHistoryEntry({
        change: Updated,
        action: EAuditAction.EmergencyLock,
        isValueHidden: true,
      }),
    ]);

    const [, row, ...rest] = screen.getAllByRole('row');
    expect(rest).toEqual([]);
    expect(textOf(row as HTMLElement)).toEqual([
      '12/01/2027 09:00',
      'Quản trị viên',
      'Khóa khẩn',
      'Bạn không có quyền xem số liệu của phân hệ này. Hãy nhờ người có quyền Xem ở phân hệ đó xem giúp',
    ]);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it.each([
    [ERecordHistoryChange.Deleted, { before: 'KT · Kế toán' }, ['Xóa', 'KT · Kế toán', '']],
    [ERecordHistoryChange.FileAttached, { after: 'a.pdf' }, ['Gắn tệp', '', 'a.pdf']],
    [ERecordHistoryChange.FileEdited, { after: 'a.pdf' }, ['Sửa tệp', '', 'a.pdf']],
    [ERecordHistoryChange.FileDetached, { before: 'a.pdf' }, ['Gỡ tệp', 'a.pdf', '']],
  ])('H03, H15: every kind of record words %s alike', (change, value, cells) => {
    renderTable([composeHistoryEntry({ change, ...value })]);

    const [, row] = screen.getAllByRole('row');
    expect(textOf(row as HTMLElement).slice(2)).toEqual(cells);
  });

  it('E13: a value that looks like markup shows as it was typed', async () => {
    const markup = '<script>alert(1)</script><b>đậm</b>';
    renderTable([
      {
        ...composeHistoryEntry({ change: Updated, field: ERecordHistoryField.Name, after: markup }),
        comparison: [
          {
            ...composeHistoryChange({
              change: Updated,
              field: ERecordHistoryField.Name,
              after: markup,
            }),
            isChanged: true,
            key: null,
          },
        ],
      },
    ]);

    await userEvent.click(screen.getByRole('button', { name: '12/01/2027 09:00' }));

    expect(screen.getAllByText(markup)).toHaveLength(2);
    expect(document.querySelector('script, b')).toBeNull();
  });

  it('E10: milestones opened stay open when older ones are added under them', async () => {
    const older = { ...SAVE, id: '3', occurredAt: '2027-01-02T02:00:00.000Z' };
    const Growing = () => {
      const [entries, setEntries] = useState([SAVE]);
      return (
        <>
          <button onClick={() => setEntries([SAVE, older])} type="button">
            thêm
          </button>
          <RecordHistoryTable entries={entries} formatEntry={formatEntry} />
        </>
      );
    };
    renderWithProviders(<Growing />, { locale: 'vi' });
    await userEvent.click(screen.getByRole('button', { name: '12/01/2027 09:00' }));

    await userEvent.click(screen.getByRole('button', { name: 'thêm' }));

    expect(screen.getByRole('button', { name: '12/01/2027 09:00' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: '02/01/2027 09:00' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('E27: the table, the comparison and the notice read in English too', async () => {
    renderTable(
      [SAVE, composeHistoryEntry({ id: '2', change: Updated, isValueHidden: true })],
      'en',
    );
    await userEvent.click(screen.getByRole('button', { name: '12/01/2027 09:00' }));

    expect(screen.getByRole('columnheader', { name: 'Field' })).toBeInTheDocument();
    expect(screen.getAllByText('Changed')).toHaveLength(2);
    expect(screen.getByText(/You may not see the figures of this module/)).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Edit' })).toBeInTheDocument();
  });
});
