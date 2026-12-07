import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { GridToolbar } from './grid-toolbar';

const LABELS = {
  search: 'Tìm chứng từ',
  refresh: 'Làm mới',
  filter: 'Lọc',
  columns: 'Cột',
  export: 'Xuất',
  settings: 'Cài đặt',
  add: 'Thêm',
};

describe('GridToolbar', () => {
  it('reports what is typed in the search box', async () => {
    const onSearchChange = vi.fn();
    render(<GridToolbar labels={LABELS} onSearchChange={onSearchChange} />);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Tìm chứng từ' }), 'PC');
    expect(onSearchChange).toHaveBeenLastCalledWith('PC');
  });

  it('runs each action and shows only the actions it is given', async () => {
    const onRefresh = vi.fn();
    const onAdd = vi.fn();
    render(<GridToolbar labels={LABELS} onAdd={onAdd} onRefresh={onRefresh} />);
    await userEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    await userEvent.click(screen.getByRole('button', { name: 'Thêm' }));
    expect([
      onRefresh.mock.calls.length,
      onAdd.mock.calls.length,
      screen.queryByRole('button', { name: 'Lọc' }),
    ]).toEqual([1, 1, null]);
  });

  it('names each icon action once, by its tooltip, without repeating it as a description', () => {
    render(<GridToolbar labels={LABELS} onRefresh={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Làm mới' })).not.toHaveAccessibleDescription();
  });
});
