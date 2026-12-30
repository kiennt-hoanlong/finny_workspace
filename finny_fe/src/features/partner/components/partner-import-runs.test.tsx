import { EPartnerImportSource, EPartnerImportStatus } from '@finny/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  partnerImportAccountNoteRowFixture,
  partnerImportAssignedRowFixture,
  partnerImportFailedFixture,
  partnerImportFixture,
  partnerImportRowPageFixture,
  renderWithProviders,
} from '@/test-utils';

import { PartnerImportAccountNoteList } from './partner-import-account-note-list';
import { PartnerImportAssignedList } from './partner-import-assigned-list';
import { PartnerImportFailedCallout } from './partner-import-failed-callout';
import { PartnerImportResultFilter } from './partner-import-result-filter';
import { PartnerImportRowList } from './partner-import-row-list';
import { PartnerImportRunList } from './partner-import-run-list';
import { PartnerImportRunStatus } from './partner-import-run-status';
import { PartnerImportRunSummary } from './partner-import-run-summary';

import type { IPartnerImport } from '@finny/shared';

/** The import of the acceptance example (FIN-03, examples-and-nfr.md section 5). */
const excelRun = partnerImportFixture;

const syncRun: IPartnerImport = {
  ...excelRun,
  id: 'pi-3',
  source: EPartnerImportSource.Sync,
  fileName: null,
  externalSystem: 'Lark',
  createdAt: '2027-01-12T03:30:00.000Z',
  createdBy: null,
  totalRows: 3,
  importedCount: 2,
  errorCount: 0,
  skippedCount: 0,
  pendingCount: 1,
};

const failedRun = partnerImportFailedFixture;

/** The import of the example with two of its five rows read (design 4.6, step 24). */
const processingRun: IPartnerImport = {
  ...excelRun,
  status: EPartnerImportStatus.Processing,
  importedCount: 1,
  errorCount: 1,
  skippedCount: 0,
  pendingCount: 0,
};

const reviewRows = partnerImportRowPageFixture.items;

const renderRuns = (runs: IPartnerImport[], selectedId = '', isDownloadingErrors = false) => {
  const actions = { onSelect: vi.fn(), onDownloadErrors: vi.fn() };
  renderWithProviders(
    <PartnerImportRunList
      isDownloadingErrors={isDownloadingErrors}
      runs={runs}
      selectedId={selectedId}
      {...actions}
    />,
  );
  return actions;
};

describe('PartnerImportRunList', () => {
  it('lists each import with its source, uploader, status and counts', () => {
    renderRuns([syncRun, excelRun]);
    const [, sync, excel] = within(screen.getByRole('table')).getAllByRole('row');

    expect(sync).toHaveTextContent('SyncLark · 12/01/2027 10:30SystemCompleted32001');
    expect(excel).toHaveTextContent(
      'ExcelDanhBaDoiTac-MISA.xlsx · 05/01/2027 09:00Kế toán trưởngCompleted52111',
    );
    expect(screen.getByRole('table').closest('[inert]')).toBeNull();
  });

  it('marks the import shown under the list, and shows another when it is picked', async () => {
    const { onSelect } = renderRuns([syncRun, excelRun], excelRun.id);
    const table = within(screen.getByRole('table'));

    expect(table.getByRole('button', { name: /^DanhBaDoiTac-MISA\.xlsx/ })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(table.getByRole('button', { name: /^Lark/ }));
    expect(onSelect).toHaveBeenCalledWith(syncRun.id);
  });

  it('puts the imports of the page left out of reach while the next page is read', () => {
    renderWithProviders(
      <PartnerImportRunList
        isStale
        isDownloadingErrors={false}
        onDownloadErrors={vi.fn()}
        onSelect={vi.fn()}
        runs={[excelRun]}
        selectedId=""
      />,
    );
    const list = screen.getByRole('region', { name: 'Imports' });

    expect(within(list).getByRole('table').closest('[inert]')).not.toBeNull();
    expect(within(list).getByRole('heading', { name: 'Imports' }).closest('[inert]')).toBeNull();
  });

  it('offers the error file of an upload with rows in error, nothing for a sync run', async () => {
    const { onDownloadErrors } = renderRuns([syncRun, excelRun]);

    expect(screen.getAllByRole('button', { name: /^Download/ })).toHaveLength(1);
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Download error file of import DanhBaDoiTac-MISA.xlsx',
      }),
    );
    expect(onDownloadErrors).toHaveBeenCalledWith(excelRun);
  });

  it('offers no error file for a sync run in error, nor for an import still running', () => {
    renderRuns([
      { ...syncRun, errorCount: 2 },
      { ...excelRun, status: EPartnerImportStatus.Processing },
    ]);

    expect(screen.queryByRole('button', { name: /^Download/ })).not.toBeInTheDocument();
  });

  it('turns the error file off while a file is being made', () => {
    renderRuns([excelRun], '', true);

    expect(
      screen.getByRole('button', { name: 'Download error file of import DanhBaDoiTac-MISA.xlsx' }),
    ).toBeDisabled();
  });

  it('offers the error file of a failed upload, whose rows were not all read', () => {
    renderRuns([failedRun]);

    expect(
      screen.getByRole('button', {
        name: 'Download error file of import DanhBa-bo-sung-2028.xlsx',
      }),
    ).toBeVisible();
  });

  it('sums an import up on one line on a phone', () => {
    renderRuns([excelRun]);

    expect(screen.getByRole('list')).toHaveTextContent(
      'Excel · DanhBaDoiTac-MISA.xlsx · 05/01/2027 09:00' +
        'Kế toán trưởng · 5 rows: 2 imported, 1 error, 1 skipped, 1 awaiting choice' +
        'Completed',
    );
  });

  it('counts no result of an import still running, only its rows (design 4.6, step 24)', () => {
    renderRuns([processingRun]);

    expect(within(screen.getByRole('table')).getAllByRole('row')[1]).toHaveTextContent(
      'ExcelDanhBaDoiTac-MISA.xlsx · 05/01/2027 09:00Kế toán trưởngProcessing5————',
    );
    expect(screen.getByRole('list')).toHaveTextContent(/Kế toán trưởng · 5 rowsProcessing$/);
  });

  it('says how to start when nothing was imported yet', () => {
    renderRuns([]);

    expect(screen.getByText('No imports yet')).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('PartnerImportRunSummary', () => {
  it('shows the counts of the import picked', () => {
    renderWithProviders(<PartnerImportRunSummary run={excelRun} />);

    expect(screen.getByRole('heading', { name: 'Import DanhBaDoiTac-MISA.xlsx' })).toBeVisible();
    const terms = screen.getAllByRole('term').map((term) => term.textContent);
    const values = screen.getAllByRole('definition').map((value) => value.textContent);
    expect(terms).toEqual(['Total rows', 'Imported', 'Errors', 'Skipped', 'Awaiting choice']);
    expect(values).toEqual(['5', '2', '1', '1', '1']);
  });

  it('says where a failed import stopped, out of the last row sent', () => {
    renderWithProviders(<PartnerImportRunSummary run={failedRun} />);

    expect(screen.getByText('Failed')).toBeVisible();
    // 8 rows were sent; empty rows between them put the last one at row 10.
    expect(screen.getByText('Stopped at row 3 of 10')).toBeVisible();
  });

  it('shows how many rows were read in place of the counts while the import runs (design 4.6, step 24)', () => {
    renderWithProviders(<PartnerImportRunSummary run={processingRun} />);

    expect(screen.getByText('Processing')).toBeVisible();
    expect(
      screen.getByText('The system is reading the rows. The result appears when it is done'),
    ).toBeVisible();
    const progress = screen.getByRole('progressbar', { name: 'Rows read' });
    expect(progress).toHaveAttribute('value', '2');
    expect(progress).toHaveAttribute('max', '5');
    expect(screen.queryAllByRole('term')).toEqual([]);
    expect(screen.getByRole('region', { name: 'Import DanhBaDoiTac-MISA.xlsx' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('leaves what a screen reader hears of it to the region that outlasts it', () => {
    renderWithProviders(<PartnerImportRunSummary run={excelRun} />);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('PartnerImportRunStatus', () => {
  it('reads out only the status while the import runs, as its counts move', () => {
    renderWithProviders(
      <PartnerImportRunStatus run={{ ...excelRun, status: EPartnerImportStatus.Processing }} />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(
      /^Import DanhBaDoiTac-MISA\.xlsx: Processing$/,
    );
  });

  it('reads out the counts once the import has finished', () => {
    renderWithProviders(<PartnerImportRunStatus run={excelRun} />);

    expect(screen.getByRole('status')).toHaveTextContent(
      'Import DanhBaDoiTac-MISA.xlsx: Completed. Total rows 5, imported 2, errors 1, skipped 1, awaiting choice 1',
    );
  });

  it('says nothing while no import is shown', () => {
    renderWithProviders(<PartnerImportRunStatus />);

    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});

describe('PartnerImportRowList', () => {
  it('gives each row that was not written its result, reason and the partner it looks like', () => {
    renderWithProviders(<PartnerImportRowList rows={reviewRows} />);
    const [, error, skipped, pending] = within(screen.getByRole('table')).getAllByRole('row');

    expect(error).toHaveTextContent('3DT00128ErrorPartner name is missing. Enter it');
    expect(skipped).toHaveTextContent('4DT00125Minh AnSkippedThe partner code already exists');
    expect(pending).toHaveTextContent(
      '5DT00131Cty Minh AnAwaiting choiceHandle it in the Awaiting choice tab' +
        'DT00125 Công ty TNHH Vật tư Minh An',
    );
    expect(screen.getByRole('table').closest('[inert]')).toBeNull();
  });

  it('puts the rows left out of reach while those asked for are read, not the error file', () => {
    renderWithProviders(
      <PartnerImportRowList isStale onDownloadErrors={vi.fn()} rows={reviewRows} />,
    );

    expect(screen.getByRole('table').closest('[inert]')).not.toBeNull();
    expect(
      screen.getByRole('button', { name: 'Download error file' }).closest('[inert]'),
    ).toBeNull();
  });

  it('downloads the error file from its header', async () => {
    const onDownloadErrors = vi.fn();
    renderWithProviders(
      <PartnerImportRowList onDownloadErrors={onDownloadErrors} rows={reviewRows} />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Download error file' }));

    expect(onDownloadErrors).toHaveBeenCalledOnce();
  });

  it('turns the error file off while a file is being made', () => {
    renderWithProviders(
      <PartnerImportRowList isDownloadingErrors onDownloadErrors={vi.fn()} rows={reviewRows} />,
    );

    expect(screen.getByRole('button', { name: 'Download error file' })).toBeDisabled();
  });

  it('says when no row needs a look', () => {
    renderWithProviders(<PartnerImportRowList rows={[]} />);

    expect(screen.getByText('No rows to review')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('PartnerImportResultFilter', () => {
  it('lists the rows not written, or one result of them', async () => {
    const onChange = vi.fn();
    renderWithProviders(<PartnerImportResultFilter onChange={onChange} value="all" />);
    const filter = screen.getByRole('combobox', { name: 'Result' });

    expect(filter).toHaveTextContent('Result: Error, Skipped, Awaiting choice');
    await userEvent.click(filter);
    await userEvent.click(screen.getByRole('option', { name: 'Result: Skipped' }));

    expect(onChange).toHaveBeenCalledWith('SKIPPED');
  });
});

describe('PartnerImportAssignedList', () => {
  it('gives the code the system assigned to each row without one', () => {
    renderWithProviders(<PartnerImportAssignedList rows={[partnerImportAssignedRowFixture]} />);

    expect(screen.getByRole('listitem')).toHaveTextContent(
      'Row 1: Công ty CP In Hoa Sen, new code DT00126',
    );
  });
});

describe('PartnerImportAccountNoteList', () => {
  it('names each row, its partner and what was wrong with its account (UC 4.6 step 5)', () => {
    renderWithProviders(
      <PartnerImportAccountNoteList rows={[partnerImportAccountNoteRowFixture]} />,
      { locale: 'vi' },
    );

    const list = within(
      screen.getByRole('region', { name: 'Dòng chưa thêm được tài khoản ngân hàng' }),
    );
    expect(list.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual([
      'Dòng 6: NCC-09 Công ty TNHH Thiết bị An Phú. Chưa thêm tài khoản: ngân hàng không có trong danh mục. Hãy thêm tài khoản ở trang chi tiết đối tác',
    ]);
  });
});

describe('PartnerImportFailedCallout', () => {
  it('says which import failed, where, and what was kept (3a)', () => {
    renderWithProviders(<PartnerImportFailedCallout run={failedRun} />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Import DanhBa-bo-sung-2028.xlsx failed at row 3. Upload the file again' +
        'The rows before row 3 keep their results. Download the error file to see which rows were not imported.',
    );
  });
});
