import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Select, SelectOption } from './select';

const renderSelect = () =>
  render(
    <Select aria-label="Trạng thái" defaultValue="draft">
      <SelectOption value="draft">Nháp</SelectOption>
      <SelectOption value="active">Đang bán</SelectOption>
    </Select>,
  );

describe('Select', () => {
  it('lets the user pick an option', async () => {
    renderSelect();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Trạng thái' }), 'active');
    expect(screen.getByRole('combobox', { name: 'Trạng thái' })).toHaveValue('active');
  });

  it('draws the chevron as decoration only', () => {
    const { container } = renderSelect();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
