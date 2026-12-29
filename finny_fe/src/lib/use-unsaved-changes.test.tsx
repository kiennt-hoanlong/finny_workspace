import { act, render, renderHook } from '@testing-library/react';

import {
  dismissCloseQuestions,
  hasUnsavedChanges,
  releaseUnsavedChanges,
  useCloseQuestion,
  useHasUnsavedChanges,
  useReleaseOfUnsavedChanges,
  useUnsavedChanges,
} from './use-unsaved-changes';

const SampleForm = ({ isDirty }: { isDirty: boolean }) => {
  useUnsavedChanges(isDirty);
  return null;
};

describe('useUnsavedChanges', () => {
  it('reports unsaved input while a mounted form is dirty', () => {
    const { rerender, unmount } = render(<SampleForm isDirty={false} />);
    expect(hasUnsavedChanges()).toBe(false);
    rerender(<SampleForm isDirty />);
    expect(hasUnsavedChanges()).toBe(true);
    rerender(<SampleForm isDirty={false} />);
    expect(hasUnsavedChanges()).toBe(false);
    rerender(<SampleForm isDirty />);
    unmount();
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('counts every form on its own', () => {
    const first = render(<SampleForm isDirty />);
    const second = render(<SampleForm isDirty />);
    first.unmount();
    expect(hasUnsavedChanges()).toBe(true);
    second.unmount();
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('gives a form the way to take itself out at once, and only itself', () => {
    const form = renderHook(() => useUnsavedChanges(true));
    const other = render(<SampleForm isDirty />);

    act(() => form.result.current());
    expect(hasUnsavedChanges()).toBe(true);

    other.unmount();
    expect(hasUnsavedChanges()).toBe(false);
  });
});

describe('useHasUnsavedChanges', () => {
  it('follows the forms of the page', () => {
    const { result } = renderHook(() => useHasUnsavedChanges());
    expect(result.current).toBe(false);

    const form = render(<SampleForm isDirty />);
    expect(result.current).toBe(true);

    form.unmount();
    expect(result.current).toBe(false);
  });

  it('tells of a release of all the forms, not of one that is saved', () => {
    const onRelease = vi.fn();
    renderHook(() => useReleaseOfUnsavedChanges(onRelease));
    render(<SampleForm isDirty />).unmount();
    expect(onRelease).not.toHaveBeenCalled();

    act(releaseUnsavedChanges);

    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it('hears that every form was released, though they are still on the page', () => {
    const { result } = renderHook(() => useHasUnsavedChanges());
    render(<SampleForm isDirty />);
    render(<SampleForm isDirty />);

    act(releaseUnsavedChanges);

    expect(result.current).toBe(false);
  });
});

describe('dismissCloseQuestions', () => {
  it('tells every question, until it is gone', () => {
    const dismiss = vi.fn();
    const question = renderHook(() => useCloseQuestion(dismiss));

    dismissCloseQuestions();
    question.unmount();
    dismissCloseQuestions();

    expect(dismiss).toHaveBeenCalledTimes(1);
  });
});
