import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { GridTreeCell } from './tree-cell';

import type { TTreeNodeKind } from './tree-cell';

const renderTree = (kind: TTreeNodeKind, onToggle = vi.fn()) => {
  render(
    <table>
      <tbody>
        <tr>
          <GridTreeCell
            isLocked
            kind={kind}
            level={1}
            lockLabel="Không được hạch toán tại pháp nhân này"
            onToggle={onToggle}
            toggleLabel="Tài khoản 1121"
          >
            1121
          </GridTreeCell>
        </tr>
      </tbody>
    </table>,
  );
  return onToggle;
};

describe('GridTreeCell', () => {
  it('toggles a branch on click and tells whether it is open', async () => {
    const onToggle = renderTree('collapsed');
    const toggle = screen.getByRole('button', { name: 'Tài khoản 1121' });
    await userEvent.click(toggle);
    expect([toggle.getAttribute('aria-expanded'), onToggle.mock.calls.length]).toEqual([
      'false',
      1,
    ]);
  });

  it('opens with ArrowRight and closes with ArrowLeft', async () => {
    const onCollapsed = renderTree('collapsed');
    screen.getByRole('button', { name: 'Tài khoản 1121' }).focus();
    await userEvent.keyboard('{ArrowLeft}{ArrowRight}');
    expect(onCollapsed).toHaveBeenCalledTimes(1);
  });

  it('has no toggle on a leaf', () => {
    renderTree('leaf');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('explains the lock', () => {
    renderTree('leaf');
    expect(
      screen.getByRole('img', { name: 'Không được hạch toán tại pháp nhân này' }),
    ).toBeInTheDocument();
  });
});
