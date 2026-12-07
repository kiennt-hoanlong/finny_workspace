import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Button } from './button';
import { BUTTON_SIZES, BUTTON_VARIANTS, buttonVariants } from './button-variants';

describe('Button', () => {
  it('is a plain button by default so it never submits a form by accident', () => {
    render(<Button>Lưu</Button>);
    expect(screen.getByRole('button', { name: 'Lưu' })).toHaveAttribute('type', 'button');
  });

  it('submits when asked to', () => {
    render(<Button type="submit">Lưu</Button>);
    expect(screen.getByRole('button', { name: 'Lưu' })).toHaveAttribute('type', 'submit');
  });

  it('calls onClick when pressed', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Lưu</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('ignores clicks while disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Lưu
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('gives every Figma variant and size its own look', () => {
    const classes = BUTTON_VARIANTS.flatMap((variant) =>
      BUTTON_SIZES.map((size) => buttonVariants({ variant, size })),
    );
    expect([classes.length, new Set(classes).size]).toEqual([18, 18]);
  });

  it('lets a link look exactly like the matching button', () => {
    render(
      <>
        <Button size="sm" variant="outline">
          Nút
        </Button>
        <a className={buttonVariants({ size: 'sm', variant: 'outline' })} href="/">
          Liên kết
        </a>
      </>,
    );
    expect(screen.getByRole('link', { name: 'Liên kết' }).className).toBe(
      screen.getByRole('button', { name: 'Nút' }).className,
    );
  });
});
