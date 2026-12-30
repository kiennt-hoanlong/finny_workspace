import { render, screen } from '@testing-library/react';

import { useFocusAfterRowLeft } from './use-focus-after-row-left';

const A = { id: 'a' };
const B = { id: 'b' };

interface IListProps {
  id?: string;
  rows?: { id: string }[];
}

const List = ({ id, rows }: IListProps) => {
  const listRef = useFocusAfterRowLeft(id, rows);
  return (
    <>
      <input aria-label="elsewhere" />
      {rows ? (
        <div ref={listRef} aria-label="rows" role="group" tabIndex={-1}>
          {rows.map((row) => (
            <button key={row.id} type="button">
              {row.id}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
};

/** The list with the focus on its row `a`, as that row is dealt with. */
const renderList = () => {
  const { rerender } = render(<List rows={[A, B]} />);
  const button = screen.getByRole('button', { name: 'a' });
  button.focus();
  return { button, show: (props: IListProps) => rerender(<List {...props} />) };
};
const getList = () => screen.getByRole('group', { name: 'rows' });

describe('useFocusAfterRowLeft', () => {
  it('gives the focus to the list as the row dealt with leaves it, not before', () => {
    const { button, show } = renderList();

    show({ id: 'a', rows: [A, B] });
    expect(button).toHaveFocus();

    show({ id: 'a', rows: [B] });
    expect(getList()).toHaveFocus();
  });

  it('waits for the list when none is shown at once', () => {
    const { show } = renderList();

    show({ id: 'a' });
    expect(document.body).toHaveFocus();

    show({ id: 'a', rows: [B] });
    expect(getList()).toHaveFocus();
  });

  it('leaves the focus with whoever has it by then', () => {
    const { show } = renderList();
    const elsewhere = screen.getByRole('textbox', { name: 'elsewhere' });
    elsewhere.focus();

    show({ id: 'a', rows: [B] });

    expect(elsewhere).toHaveFocus();
  });

  it('leaves the focus alone while no row was dealt with, whatever the list loses', () => {
    const { rerender } = render(<List rows={[A, B]} />);
    expect(document.body).toHaveFocus();

    rerender(<List rows={[B]} />);
    expect(document.body).toHaveFocus();
  });
});
