import { render } from '@testing-library/react';

import { hasUnsavedChanges, useUnsavedChanges } from './use-unsaved-changes';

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
});
