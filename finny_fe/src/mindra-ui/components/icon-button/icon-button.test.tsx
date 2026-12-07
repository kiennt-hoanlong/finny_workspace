import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { RefreshIcon } from '../../icons';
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
});
