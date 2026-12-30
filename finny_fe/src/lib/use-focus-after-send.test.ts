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

  it('gives it back in a browser that takes it off as soon as the button is disabled', () => {
    const button = addButton();
    const hook = renderHook((props: { isPending: boolean }) => useFocusAfterSend(props.isPending), {
      initialProps: { isPending: false },
    });
    button.focus();
    button.blur();
    // As Chrome does while React disables the button: jsdom leaves the focus on it.
    button.disabled = true;
    button.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    hook.rerender({ isPending: true });
    expect(document.body).toHaveFocus();

    button.disabled = false;
    hook.rerender({ isPending: false });

    expect(button).toHaveFocus();
  });

  it('gives it to no button left before the request was sent', () => {
    const button = addButton();
    const hook = renderHook((props: { isPending: boolean }) => useFocusAfterSend(props.isPending), {
      initialProps: { isPending: false },
    });
    button.focus();
    button.blur();

    hook.rerender({ isPending: true });
    hook.rerender({ isPending: false });

    expect(document.body).toHaveFocus();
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
