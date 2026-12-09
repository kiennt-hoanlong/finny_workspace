import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { PrinterIcon, RefreshIcon } from '../../icons';
import { ICON_BUTTON_SIZES, ICON_BUTTON_VARIANTS, IconButton } from './icon-button';

describe('IconButton', () => {
  it('is named by its aria-label and fires onClick', async () => {
    const onClick = vi.fn();
    render(
      <IconButton aria-label="Làm mới" onClick={onClick}>
        <RefreshIcon />
      </IconButton>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Làm mới' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('gives each Figma variant and size its own look', () => {
    const classes = ICON_BUTTON_VARIANTS.flatMap((variant) =>
      ICON_BUTTON_SIZES.map((size) => {
        const { container } = render(
          <IconButton aria-label="x" size={size} variant={variant}>
            <RefreshIcon />
          </IconButton>,
        );
        return container.querySelector('button')?.className;
      }),
    );
    expect([classes.length, new Set(classes).size]).toEqual([6, 6]);
  });

  it('is named by its tooltip, shown on hover, without repeating the name as a description', async () => {
    render(
      <IconButton tooltip="In chứng từ">
        <PrinterIcon />
      </IconButton>,
    );
    const button = screen.getByRole('button', { name: 'In chứng từ' });
    await userEvent.hover(button);
    expect(screen.getByRole('tooltip')).toHaveTextContent('In chứng từ');
    expect(button).not.toHaveAccessibleDescription();
  });

  it('keeps its aria-label as the name and lets the tooltip describe it when both are set', () => {
    render(
      <IconButton aria-label="In" tooltip="In chứng từ đang chọn">
        <PrinterIcon />
      </IconButton>,
    );
    expect(screen.getByRole('button', { name: 'In' })).toHaveAccessibleDescription(
      'In chứng từ đang chọn',
    );
  });

  it('falls back to its tooltip as the name when aria-label is empty', () => {
    render(
      <IconButton aria-label="" tooltip="In chứng từ">
        <PrinterIcon />
      </IconButton>,
    );
    expect(screen.getByRole('button', { name: 'In chứng từ' })).toBeInTheDocument();
  });
});
