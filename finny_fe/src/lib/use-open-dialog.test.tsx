import { act, renderHook } from '@testing-library/react';

import { useOpenDialog } from './use-open-dialog';

const setUp = () => {
  const hook = renderHook(() => useOpenDialog<string>());
  const open = (name: string): void => act(() => hook.result.current.open(name));
  /** `finish` as a dialog of this moment holds it, however long its write takes. */
  const send = () => {
    const { finish } = hook.result.current;
    return (): boolean => {
      let isFinished = false;
      act(() => {
        isFinished = finish();
      });
      return isFinished;
    };
  };
  return { ...hook, open, send, close: () => act(() => hook.result.current.close()) };
};

describe('useOpenDialog', () => {
  it('closes the dialog whose write is answered', () => {
    const { result, open, send } = setUp();
    open('edit A');
    const answer = send();
    expect(answer()).toBe(true);
    expect(result.current.dialog).toBeNull();
  });

  it('US-03 E133 lets a write of a dialog that was left end as usual while nothing is open', () => {
    const { open, send, close } = setUp();
    open('edit A');
    const answer = send();
    close();
    expect(answer()).toBe(true);
  });

  it('US-08 E74 leaves alone the dialog opened since, even one that looks the same', () => {
    const { result, open, send, close } = setUp();
    open('edit');
    const answer = send();
    close();
    open('edit');
    expect(answer()).toBe(false);
    expect(result.current.dialog).toBe('edit');
  });

  it('US-03 E135 leaves a third dialog alone, whichever of two late writes is answered first', () => {
    const { result, open, send, close } = setUp();
    const answers = ['edit A', 'edit B'].map((name) => {
      open(name);
      const answer = send();
      close();
      return answer;
    });
    open('add');
    expect(answers.toReversed().map((answer) => answer())).toEqual([false, false]);
    expect(result.current.dialog).toBe('add');
  });

  it('lets nothing go on once the page is gone', () => {
    const { result, open, close, unmount } = setUp();
    open('edit A');
    const { finish, isClear } = result.current;
    close();
    unmount();
    expect(finish()).toBe(false);
    expect(isClear()).toBe(false);
  });

  it('counts a dialog of another part of the page', () => {
    const project = setUp();
    const subItems = setUp();
    project.open('edit');
    const answer = project.send();
    project.close();
    subItems.open('add');
    expect(answer()).toBe(false);
    expect(project.result.current.isClear()).toBe(false);
    subItems.unmount();
    expect(project.result.current.isClear()).toBe(true);
  });

  it('US-03 E134 tells a write that no dialog sent whether one is open', () => {
    const { result, open } = setUp();
    expect(result.current.isClear()).toBe(true);
    open('add');
    expect(result.current.isClear()).toBe(false);
  });
});
