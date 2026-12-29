import { renderHook } from '@testing-library/react';

import { useFocusAfterSend } from './use-focus-after-send';

const addButton = (): HTMLButtonElement => {
  const button = document.createElement('button');
  document.body.append(button);
  return button;
};

/** The button sends its request, and the browser takes the focus off it as it is disabled. */
const send = (button: HTMLButtonElement) => {
  button.focus();
  const hook = renderHook((props: { isPending: boolean }) => useFocusAfterSend(props.isPending), {
    initialProps: { isPending: false },
  });
  hook.rerender({ isPending: true });
  button.blur();
  return hook;
};

afterEach(() => document.body.replaceChildren());

describe('useFocusAfterSend', () => {
  it('gives the focus back to the button that sent the request', () => {
    const button = addButton();
    const focus = vi.spyOn(button, 'focus');
    const hook = send(button);
    expect(document.body).toHaveFocus();

    hook.rerender({ isPending: false });

    expect(button).toHaveFocus();
    // The page stays where it is: it may just have scrolled to what was refused.
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
  });

  it('leaves a focus the user has moved meanwhile', () => {
    const hook = send(addButton());
    const other = addButton();
    other.focus();

    hook.rerender({ isPending: false });

    expect(other).toHaveFocus();
  });

  it('does nothing when the button is gone with its dialog', () => {
    const button = addButton();
    const hook = send(button);
    button.remove();

    hook.rerender({ isPending: false });

    expect(document.body).toHaveFocus();
  });
});
