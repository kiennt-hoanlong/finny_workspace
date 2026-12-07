import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Input } from './input';

describe('Input', () => {
  it('lets the user type', async () => {
    render(<Input aria-label="Tên" />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Tên' }), 'Văn phòng phẩm');
    expect(screen.getByRole('textbox', { name: 'Tên' })).toHaveValue('Văn phòng phẩm');
  });

  it('exposes the error state to assistive technology', () => {
    render(<Input aria-invalid="true" aria-label="Tên" />);
    expect(screen.getByRole('textbox', { name: 'Tên' })).toBeInvalid();
  });

  it('cannot be edited while disabled', () => {
    render(<Input disabled aria-label="Tên" />);
    expect(screen.getByRole('textbox', { name: 'Tên' })).toBeDisabled();
  });

  it('keeps the caller class next to its own', () => {
    render(<Input aria-label="Tên" className="extra" />);
    expect(screen.getByRole('textbox', { name: 'Tên' }).classList).toHaveLength(2);
  });
});
