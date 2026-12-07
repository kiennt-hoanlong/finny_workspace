import { render } from '@testing-library/react';

import { BanknoteIcon, Icon, PlayIcon, PlusIcon } from '.';
import { ICON_LIST } from './icon-list';

import type { ComponentType } from 'react';

import type { TIconProps } from './icon';

const renderSvg = (Component: ComponentType<TIconProps>, props: TIconProps = {}) => {
  const { container } = render(<Component {...props} />);
  const svg = container.querySelector('svg');
  if (!svg) throw new Error('Icon did not render an <svg>');
  return svg;
};

describe('icons', () => {
  it('exports the 53 icons of the Figma Icons frame', () => {
    expect(ICON_LIST).toHaveLength(53);
  });

  it('hides every icon from assistive technology by default', () => {
    const visible = ICON_LIST.filter(
      ({ Component }) => renderSvg(Component).getAttribute('aria-hidden') !== 'true',
    ).map(({ name }) => name);
    expect(visible).toEqual([]);
  });

  it('draws with currentColor so icons follow the text color', () => {
    const svg = renderSvg(PlusIcon);
    expect([svg.getAttribute('stroke'), svg.getAttribute('fill')]).toEqual([
      'currentColor',
      'none',
    ]);
  });

  it('renders at 16px by default and at the requested size', () => {
    const byDefault = renderSvg(BanknoteIcon);
    const large = renderSvg(BanknoteIcon, { size: 24 });
    expect([byDefault.getAttribute('width'), large.getAttribute('width')]).toEqual(['16', '24']);
  });

  it('lets the base Icon draw custom paths', () => {
    const { container } = render(
      <Icon>
        <path d="M0 0H16" />
      </Icon>,
    );
    expect(container.querySelector('svg path')?.getAttribute('d')).toBe('M0 0H16');
  });

  it('passes other svg props through', () => {
    expect(renderSvg(PlayIcon, { className: 'custom' }).getAttribute('class')).toBe('custom');
  });
});
