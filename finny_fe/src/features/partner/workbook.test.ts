import { EPartnerKind } from '@finny/shared';
import { waitFor } from '@testing-library/react';

import { createI18n } from '@/i18n';

import { buildPartnerExportSheets } from './partner-export-workbook';
import { saveWorkbook, textCell } from './workbook';

const t = createI18n('vi').getFixedT('vi', 'partner');

/** The export of a person with no number, no address and no group: every kind of empty cell. */
const sheets = buildPartnerExportSheets(
  [
    {
      code: 'DT00130',
      name: 'Nguyễn Văn An',
      kind: EPartnerKind.Individual,
      taxCode: null,
      address: null,
      phone: null,
      email: null,
      isCustomer: false,
      isSupplier: true,
      groups: [],
    },
  ],
  t,
);

describe('textCell', () => {
  it('keeps digits as text, and formats an empty cell as text whether it is left out or null', () => {
    const empty = { value: undefined, type: String, format: '@' };

    expect(textCell('0101234567')).toEqual({ value: '0101234567', type: String, format: '@' });
    // A blank row of the import template, a cell an import row lacks, a value an export row lacks.
    expect(textCell()).toEqual(empty);
    expect(textCell(undefined)).toEqual(empty);
    expect(textCell(null)).toEqual(empty);
  });
});

describe('saveWorkbook, with the real writer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('hands the browser the file under its name, then lets the link go', async () => {
    const toUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:partners');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    await saveWorkbook(sheets, 'DanhBaDoiTac-MISA-2027-02-05.xlsx');

    expect(toUrl).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalledTimes(1);
    const [link] = click.mock.contexts;
    expect(link).toHaveAttribute('href', 'blob:partners');
    expect(link).toHaveAttribute('download', 'DanhBaDoiTac-MISA-2027-02-05.xlsx');
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:partners'));
    expect(link).not.toBeInTheDocument();
  });

  it('rejects when the browser cannot make the file', async () => {
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
      throw new Error('No space left on the device');
    });

    await expect(saveWorkbook(sheets, 'DanhBaDoiTac-MISA-2027-02-05.xlsx')).rejects.toThrow(
      'No space left on the device',
    );
  });
});
