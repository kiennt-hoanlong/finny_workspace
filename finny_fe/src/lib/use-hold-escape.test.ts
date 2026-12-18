import { renderHook } from '@testing-library/react';

import { useHoldEscape } from './use-hold-escape';

/** Presses a key on the document; `true` when something held it back. */
const press = (key: string): boolean => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  document.dispatchEvent(event);
  return event.defaultPrevented;
};

describe('useHoldEscape', () => {
  it('holds Escape back while held, and only Escape', () => {
    renderHook(() => useHoldEscape(true));

    expect(press('Escape')).toBe(true);
    expect(press('Enter')).toBe(false);
  });

  it('lets Escape through when not held, and once released', () => {
    const hook = renderHook((props: { isHeld: boolean }) => useHoldEscape(props.isHeld), {
      initialProps: { isHeld: false },
    });
    expect(press('Escape')).toBe(false);

    hook.rerender({ isHeld: true });
    expect(press('Escape')).toBe(true);

    hook.rerender({ isHeld: false });
    expect(press('Escape')).toBe(false);

    hook.rerender({ isHeld: true });
    hook.unmount();
    expect(press('Escape')).toBe(false);
  });
});
