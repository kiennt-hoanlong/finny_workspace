import { textCell, typedTextCell } from './workbook';

describe('typedTextCell (FIN-02 QT-89 p)', () => {
  it.each(['=SUM(A1)', '+84', '-5', '@name'])('puts an apostrophe before %s', (text) => {
    expect(typedTextCell(text)).toEqual(textCell(`'${text}`));
  });

  it('leaves any other text as it is', () => {
    expect(typedTextCell('Phải thu = 1')).toEqual(textCell('Phải thu = 1'));
  });
});
