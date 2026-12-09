import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { MenuItem } from '../../components';
import { FormFooter } from './form-footer';

const LABELS = {
  cancel: 'Huỷ',
  save: 'Cất',
  saveAndNew: 'Cất và thêm',
  saveAndNewMenu: 'Chọn cách cất',
};

describe('FormFooter', () => {
  it('cancels, saves, and saves then starts a new voucher', async () => {
    const handlers = { onCancel: vi.fn(), onSave: vi.fn(), onSaveAndNew: vi.fn() };
    render(<FormFooter labels={LABELS} {...handlers} />);
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cất' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cất và thêm' }));
    expect(Object.values(handlers).map((handler) => handler.mock.calls.length)).toEqual([1, 1, 1]);
  });

  it('offers the save options menu next to "Cất và thêm" when given', async () => {
    const onSaveAndPrint = vi.fn();
    render(
      <FormFooter
        labels={LABELS}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaveAndNew={vi.fn()}
        saveAndNewMenu={<MenuItem onSelect={onSaveAndPrint}>Cất và in</MenuItem>}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Chọn cách cất' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Cất và in' }));
    expect(onSaveAndPrint).toHaveBeenCalledTimes(1);
  });

  it('blocks every action while saving', () => {
    render(
      <FormFooter
        isSaving
        labels={LABELS}
        onCancel={vi.fn()}
        onSave={vi.fn()}
        onSaveAndNew={vi.fn()}
      />,
    );
    expect(screen.getAllByRole('button').every((button) => button.hasAttribute('disabled'))).toBe(
      true,
    );
  });
});
