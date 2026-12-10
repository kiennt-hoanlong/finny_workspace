import { focusOnMount } from './focus-on-mount';

describe('focusOnMount', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('moves the focus to the element that appeared', () => {
    const frame = document.createElement('div');
    frame.tabIndex = -1;
    document.body.append(frame);

    focusOnMount(frame);

    expect(frame).toHaveFocus();
  });

  it('does nothing when the element goes away', () => {
    expect(() => focusOnMount(null)).not.toThrow();
  });
});
