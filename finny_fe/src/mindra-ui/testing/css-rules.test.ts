import { getCssDeclarations, readCss } from './css-rules';

const CSS = `
/* a comment { color: red; } */
.a,
.b:hover {
  color: red;
  transition:
    color 0.15s,
    background 0.15s;
}
@media (min-width: 1px) {
  .b:hover { color: blue; }
}
`;

describe('getCssDeclarations', () => {
  it('merges every rule that lists the selector, in source order', () => {
    expect(getCssDeclarations(CSS, '.b:hover')).toEqual({
      color: 'blue',
      transition: 'color 0.15s, background 0.15s',
    });
  });

  it('returns nothing for a selector no rule lists', () => {
    expect(getCssDeclarations(CSS, '.b')).toEqual({});
  });
});

describe('base.css', () => {
  // Inter lowers a star that stands next to a digit: "*********5666" would show uneven stars.
  it('keeps the stars of a masked number level, in text and in the boxes that inherit the font', () => {
    const css = readCss('styles/base.css');

    expect(getCssDeclarations(css, 'html')).toMatchObject({
      'font-variant-ligatures': 'no-contextual',
    });
    expect(getCssDeclarations(css, 'input')).toMatchObject({ font: 'inherit' });
  });
});
