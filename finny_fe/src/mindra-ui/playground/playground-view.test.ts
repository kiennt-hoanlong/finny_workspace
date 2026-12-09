import { getPlaygroundView } from './playground-view';

const view = getPlaygroundView();

describe('playground view built from the Figma snapshot', () => {
  it('lists the 82 primitives grouped by palette', () => {
    const brand = view.primitiveGroups.find((group) => group.name === 'brand');
    expect({
      total: view.primitiveGroups.reduce((sum, group) => sum + group.tokens.length, 0),
      brand700: brand?.tokens.find((token) => token.name === 'color/brand/700'),
    }).toEqual({
      total: 82,
      brand700: { name: 'color/brand/700', cssVar: '--mindra-color-brand-700', value: '#0f6396' },
    });
  });

  it('names the palette groups after Figma, with white/black values in "white-black"', () => {
    expect(view.primitiveGroups.map((group) => group.name)).toEqual([
      'white-black',
      'brand',
      'neutral',
      'red',
      'green',
      'amber',
      'blue',
      'chart',
    ]);
  });

  it('resolves each semantic color to its Light and Dark hex values', () => {
    const find = (name: string) => view.semanticColors.find((token) => token.name === name);
    expect({
      count: view.semanticColors.length,
      primary: find('primary'),
      borderDark: find('border')?.dark,
    }).toEqual({
      count: 42,
      primary: { name: 'primary', cssVar: '--mindra-primary', light: '#0f6396', dark: '#73bbf2' },
      borderDark: '#ffffff1a',
    });
  });

  it('orders the spacing scale by size', () => {
    expect(view.spacing.slice(0, 4).map((token) => token.name)).toEqual([
      'space/0',
      'space/0-5',
      'space/1',
      'space/1-5',
    ]);
  });

  it('exposes every scale, text style and shadow', () => {
    expect({
      spacing: view.spacing.length,
      radius: view.radius.length,
      borderWidth: view.borderWidth.length,
      textStyles: view.textStyles.length,
      shadows: view.shadows.length,
    }).toEqual({ spacing: 15, radius: 6, borderWidth: 4, textStyles: 20, shadows: 5 });
  });

  it('gives each text style its mindra class name', () => {
    expect(view.textStyles.find((style) => style.name === 'heading/h1')?.className).toBe(
      'mindra-heading-h1',
    );
  });
});
