import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { getCssDeclarations, readCss } from '../../testing';
import { Button } from './button';
import { BUTTON_SIZES, BUTTON_VARIANTS, buttonVariants } from './button-variants';

const css = readCss('components/button/button.module.css');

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

describe('Button states (Figma Ready for dev)', () => {
  const getBackground = (selector: string) => getCssDeclarations(css, selector).background;
  const mix = (token: string, percent: number) =>
    `color-mix(in oklch, var(--mindra-${token}) ${percent}%, transparent)`;

  it('dims Default and Destructive to 80% while pressed', () => {
    expect([getBackground('.default:active'), getBackground('.destructive:active')]).toEqual([
      mix('primary', 80),
      mix('destructive', 80),
    ]);
  });

  it('dims Secondary to 80% on hover and 70% while pressed', () => {
    expect([getBackground('.secondary:hover'), getBackground('.secondary:active')]).toEqual([
      mix('secondary', 80),
      mix('secondary', 70),
    ]);
  });

  it('fills Outline and Ghost with accent while pressed', () => {
    expect([getBackground('.outline:active'), getBackground('.ghost:active')]).toEqual([
      'var(--mindra-accent)',
      'var(--mindra-accent)',
    ]);
  });

  it('leaves the Link label unchanged on hover and press', () => {
    expect([
      getCssDeclarations(css, '.link:hover'),
      getCssDeclarations(css, '.link:active'),
    ]).toEqual([{}, {}]);
  });
});
