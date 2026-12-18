import { saveBlob, showBlob } from './file-download';

describe('file download', () => {
  const blob = new Blob(['%PDF-1.7'], { type: 'application/pdf' });

  beforeEach(() => {
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:file-1', revokeObjectURL: vi.fn() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('saves the file under its name', () => {
    const clicked: string[][] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick(
      this: HTMLAnchorElement,
    ) {
      clicked.push([this.href, this.download]);
    });
    saveBlob(blob, 'Xac-nhan.pdf');

    expect(clicked).toEqual([['blob:file-1', 'Xac-nhan.pdf']]);
  });

  it('shows the file in the tab the click opened', () => {
    const assign = vi.fn();
    showBlob(blob, 'Xac-nhan.pdf', { location: { assign } });

    expect(assign).toHaveBeenCalledWith('blob:file-1');
  });

  it('saves the file when no tab could be opened', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    showBlob(blob, 'Xac-nhan.pdf', null);

    expect(click).toHaveBeenCalledOnce();
  });
});
