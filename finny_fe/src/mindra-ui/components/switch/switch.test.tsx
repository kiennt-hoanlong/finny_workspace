import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Switch } from './switch';

describe('Switch', () => {
  it('is announced as a switch and turns on with Space', async () => {
    render(<Switch aria-label="Tự động ghi sổ" />);
    const control = screen.getByRole('switch', { name: 'Tự động ghi sổ' });
    control.focus();
    await userEvent.keyboard(' ');
    expect(control).toBeChecked();
  });

  it('turns off again on click', async () => {
    render(<Switch defaultChecked aria-label="Tự động ghi sổ" />);
    await userEvent.click(screen.getByRole('switch', { name: 'Tự động ghi sổ' }));
    expect(screen.getByRole('switch', { name: 'Tự động ghi sổ' })).not.toBeChecked();
  });
});
