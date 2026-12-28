import { act, renderHook } from '@testing-library/react';

import { useFormLeave } from './use-form-leave';
import { dismissCloseQuestions, hasUnsavedChanges } from './use-unsaved-changes';

const renderLeave = (isDirty: boolean) => {
  const onClose = vi.fn();
  const hook = renderHook((props: { isDirty: boolean }) => useFormLeave({ ...props, onClose }), {
    initialProps: { isDirty },
  });
  return { ...hook, onClose };
};

describe('useFormLeave', () => {
  it('closes at once while nothing was typed (US-01 E34)', () => {
    const { result, onClose } = renderLeave(false);

    act(() => result.current.requestClose());

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(result.current.question.isOpen).toBe(false);
  });

  it('asks once something was typed; "Ở lại" keeps the form, "Vẫn rời đi" closes it (US-01 H45)', () => {
    const { result, onClose } = renderLeave(true);

    act(() => result.current.requestClose());
    expect(result.current.question.isOpen).toBe(true);
    act(() => result.current.question.onStay());
    expect(result.current.question.isOpen).toBe(false);
    expect(onClose).not.toHaveBeenCalled();

    act(() => result.current.requestClose());
    act(() => result.current.question.onLeave());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(result.current.question.isOpen).toBe(false);
  });

  it('is known as unsaved to what asks before it leaves the page, until it is released', () => {
    const { result, rerender } = renderLeave(false);
    expect(hasUnsavedChanges()).toBe(false);

    rerender({ isDirty: true });
    expect(hasUnsavedChanges()).toBe(true);

    act(() => result.current.release());
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('is asked about no more once "Vẫn rời đi" was chosen, though closing it opens a page', () => {
    const { result, onClose } = renderLeave(true);
    onClose.mockImplementation(() => expect(hasUnsavedChanges()).toBe(false));
    act(() => result.current.requestClose());

    act(() => result.current.question.onLeave());

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('drops its question when another one takes over', () => {
    const { result, onClose } = renderLeave(true);
    act(() => result.current.requestClose());

    act(dismissCloseQuestions);

    expect(result.current.question.isOpen).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('drops its question for good once the form is saved and stays on the page', () => {
    const { result, rerender } = renderLeave(true);
    act(() => result.current.requestClose());

    rerender({ isDirty: false });
    expect(result.current.question.isOpen).toBe(false);

    rerender({ isDirty: true });
    expect(result.current.question.isOpen).toBe(false);
  });
});
