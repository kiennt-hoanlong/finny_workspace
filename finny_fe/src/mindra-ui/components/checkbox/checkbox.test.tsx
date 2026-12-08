import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Checkbox } from './checkbox';

describe('Checkbox', () => {
  it('toggles when its label is clicked', async () => {
    render(
      <>
        <Checkbox id="posted" />
        <label htmlFor="posted">Đã ghi sổ</label>
      </>,
    );
    await userEvent.click(screen.getByText('Đã ghi sổ'));
    expect(screen.getByRole('checkbox', { name: 'Đã ghi sổ' })).toBeChecked();
  });

  it('toggles with the Space key', async () => {
    render(<Checkbox aria-label="Chọn dòng" />);
    screen.getByRole('checkbox', { name: 'Chọn dòng' }).focus();
    await userEvent.keyboard(' ');
    expect(screen.getByRole('checkbox', { name: 'Chọn dòng' })).toBeChecked();
  });

  it('shows the indeterminate state to assistive technology', () => {
    render(<Checkbox indeterminate aria-label="Chọn tất cả" />);
    expect(screen.getByRole('checkbox', { name: 'Chọn tất cả' })).toBePartiallyChecked();
  });

  it('still hands the input to the caller ref (react-hook-form)', () => {
    const ref = { current: null as HTMLInputElement | null };
    render(<Checkbox ref={ref} aria-label="Chọn" />);
    expect(ref.current).toBe(screen.getByRole('checkbox', { name: 'Chọn' }));
  });
});
