import { findRepeatedFiles } from './repeated-files';

const file = (name: string, content: string): File => new File([content], name);

describe('findRepeatedFiles', () => {
  it('pairs a file with the first one that holds the same content, whatever the names', async () => {
    const first = file('IMG_0012.jpg', 'same');
    const other = file('IMG_0013.jpg', 'else');
    const second = file('IMG_0015.jpg', 'same');
    const third = file('IMG_0016.jpg', 'same');

    const repeated = await findRepeatedFiles([first, other, second, third]);

    expect([...repeated]).toEqual([
      [second, first],
      [third, first],
    ]);
  });

  it('finds none among files of other sizes, nor among none', async () => {
    expect((await findRepeatedFiles([file('a.pdf', 'a'), file('b.pdf', 'ab')])).size).toBe(0);
    expect((await findRepeatedFiles([])).size).toBe(0);
  });
});
