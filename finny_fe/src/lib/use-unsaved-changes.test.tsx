import { act, render, renderHook } from '@testing-library/react';

import {
  dismissCloseQuestions,
  hasUnsavedChanges,
  releaseUnsavedChanges,
  useCloseQuestion,
  useHasUnsavedChanges,
  useLeaveWords,
  useReleaseOfUnsavedChanges,
  useUnsavedChanges,
} from './use-unsaved-changes';

import type { ILeaveWords } from './use-unsaved-changes';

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

describe('useLeaveWords (TC-08 H53)', () => {
  const composeWords = (count: number): ILeaveWords => ({
    question: 'Leave?',
    consequence: `${count} cells`,
    stayLabel: 'Stay',
    leaveLabel: 'Leave',
    isDestructive: true,
  });

  it('answers with the words of the form that has its own, beside forms without', () => {
    const { result } = renderHook(() => useLeaveWords());
    const plain = render(<SampleForm isDirty />);
    expect(result.current).toBeNull();

    const worded = renderHook(() => useUnsavedChanges(true, composeWords(1)));
    expect(result.current).toEqual(composeWords(1));

    act(() => worded.result.current());
    expect(result.current).toBeNull();
    plain.unmount();
    worded.unmount();
  });

  it('follows the words while the form stays known as unsaved', () => {
    const { result } = renderHook(() => useLeaveWords());
    const seen: boolean[] = [];
    const follower = renderHook(() => {
      seen.push(useHasUnsavedChanges());
    });
    const form = renderHook(({ count }) => useUnsavedChanges(count > 0, composeWords(count)), {
      initialProps: { count: 1 },
    });
    seen.length = 0;

    form.rerender({ count: 2 });
    expect(result.current?.consequence).toBe('2 cells');
    expect(seen).not.toContain(false);

    form.rerender({ count: 0 });
    expect(result.current).toBeNull();
    follower.unmount();
    form.unmount();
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
