import { useState } from 'react';

import {
  Badge,
  DataGrid,
  getPageRange,
  GridActionsCell,
  GridBody,
  GridCell,
  GridCheckboxCell,
  GridCheckboxHeaderCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
  GridToolbar,
  MenuItem,
  MenuSeparator,
  Pagination,
  RecordCard,
  sumBy,
  useRowSelection,
} from '../../components';
import {
  CheckCircleIcon,
  CopyIcon,
  FileTextIcon,
  HistoryIcon,
  PencilIcon,
  TrashIcon,
} from '../../icons';
import { formatVnNumber, normalizeSearchText } from '../../utils';
import { VOUCHERS } from '../sample-data';
import { DemoLog, useDemoLog } from './demo-log';
import styles from './sections.module.css';

const TOOLBAR_LABELS = {
  search: 'Tìm chứng từ',
  refresh: 'Làm mới',
  filter: 'Lọc',
  columns: 'Cột',
  export: 'Xuất',
  settings: 'Cài đặt',
  add: 'Thêm',
};

const PAGINATION_LABELS = {
  first: 'Trang đầu',
  previous: 'Trang trước',
  next: 'Trang sau',
  last: 'Trang cuối',
  pageSize: 'Số dòng/trang',
};

const noop = () => undefined;

/** Voucher list (Figma "Danh sách phiếu chi"): toolbar, selectable rows, total, pagination. */
export const ListGridDemo = () => {
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState(20);
  const needle = normalizeSearchText(search);
  const rows = VOUCHERS.filter((voucher) =>
    normalizeSearchText(`${voucher.number} ${voucher.description}`).includes(needle),
  );
  const selection = useRowSelection(rows.map((voucher) => voucher.id));
  const range = getPageRange(1, pageSize, rows.length);
  const [entry, log] = useDemoLog();

  return (
    <div className={styles.demoGrid}>
      <div className={styles.gridFrame}>
        <GridToolbar
          labels={TOOLBAR_LABELS}
          onAdd={noop}
          onColumns={noop}
          onExport={noop}
          onFilter={noop}
          onRefresh={noop}
          onSearchChange={setSearch}
          onSettings={noop}
          searchValue={search}
        />
        <DataGrid aria-label="Danh sách phiếu chi">
          <GridHead>
            <GridRow>
              <GridCheckboxHeaderCell
                checked={selection.allState === 'all'}
                indeterminate={selection.allState === 'some'}
                label="Chọn tất cả"
                onChange={selection.toggleAll}
              />
              <GridHeaderCell>Số chứng từ</GridHeaderCell>
              <GridHeaderCell>Ngày</GridHeaderCell>
              <GridHeaderCell>Diễn giải</GridHeaderCell>
              <GridHeaderCell type="number">Số tiền</GridHeaderCell>
              <GridHeaderCell>Trạng thái</GridHeaderCell>
              <GridHeaderCell />
            </GridRow>
          </GridHead>
          <GridBody>
            {rows.map((voucher) => (
              <GridRow key={voucher.id} isSelected={selection.isSelected(voucher.id)}>
                <GridCheckboxCell
                  checked={selection.isSelected(voucher.id)}
                  label={`Chọn ${voucher.number}`}
                  onChange={() => selection.toggle(voucher.id)}
                />
                <GridCell type="link">
                  <a href={`#${voucher.id}`}>{voucher.number}</a>
                </GridCell>
                <GridCell>{voucher.date}</GridCell>
                <GridCell>{voucher.description}</GridCell>
                <GridCell type="number">{formatVnNumber(voucher.amount, 0)}</GridCell>
                <GridCell type="status">
                  <Badge variant={voucher.isPosted ? 'success' : 'secondary'}>
                    {voucher.isPosted ? 'Đã ghi sổ' : 'Chưa ghi sổ'}
                  </Badge>
                </GridCell>
                <GridActionsCell label="Xem" menuLabel={`Xem ${voucher.number}`}>
                  <MenuItem icon={<FileTextIcon />} onSelect={() => log(`Xem ${voucher.number}`)}>
                    Xem
                  </MenuItem>
                  <MenuItem
                    disabled={voucher.isPosted}
                    icon={<PencilIcon />}
                    onSelect={() => log(`Sửa ${voucher.number}`)}
                  >
                    Sửa
                  </MenuItem>
                  <MenuItem icon={<CopyIcon />} onSelect={() => log(`Nhân bản ${voucher.number}`)}>
                    Nhân bản
                  </MenuItem>
                  <MenuItem
                    disabled={voucher.isPosted}
                    icon={<CheckCircleIcon />}
                    onSelect={() => log(`Ghi sổ ${voucher.number}`)}
                  >
                    Ghi sổ
                  </MenuItem>
                  <MenuItem
                    icon={<HistoryIcon />}
                    onSelect={() => log(`Lịch sử ${voucher.number}`)}
                  >
                    Lịch sử
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem
                    icon={<TrashIcon />}
                    onSelect={() => log(`Xoá ${voucher.number}`)}
                    variant="destructive"
                  >
                    Xoá
                  </MenuItem>
                </GridActionsCell>
              </GridRow>
            ))}
          </GridBody>
          <GridFoot>
            <GridRow>
              <GridCell colSpan={4} type="total">
                Tổng cộng
              </GridCell>
              <GridCell type="total">
                {formatVnNumber(
                  sumBy(rows, (voucher) => voucher.amount),
                  0,
                )}
              </GridCell>
              <GridCell colSpan={2} type="total" />
            </GridRow>
          </GridFoot>
        </DataGrid>
        <Pagination
          labels={PAGINATION_LABELS}
          onPageChange={noop}
          page={1}
          pageCount={1}
          pageSize={pageSize}
          pageSizeOptions={[20, 50, 100, 200]}
          rangeText={`${range.from} – ${range.to}`}
          totalText={`Tổng số: ${rows.length}`}
          onPageSizeChange={(size) => {
            setPageSize(size);
            log(`pageSize = ${size}`);
          }}
        />
        <DemoLog entry={entry} label="Log danh sách phiếu chi" />
      </div>
      <h4 className="mindra-text-xs-semibold">Record Card (Mobile)</h4>
      <div className={styles.recordCards}>
        {rows.map((voucher) => (
          <RecordCard
            key={voucher.id}
            amount={formatVnNumber(voucher.amount, 0)}
            description={voucher.description}
            meta={`${voucher.date} · ${voucher.partner}`}
            title={voucher.number}
            status={
              <Badge variant={voucher.isPosted ? 'success' : 'secondary'}>
                {voucher.isPosted ? 'Đã ghi sổ' : 'Chưa ghi sổ'}
              </Badge>
            }
          />
        ))}
      </div>
    </div>
  );
};
