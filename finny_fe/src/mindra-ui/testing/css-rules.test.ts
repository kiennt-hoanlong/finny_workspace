import { getCssDeclarations } from './css-rules';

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
