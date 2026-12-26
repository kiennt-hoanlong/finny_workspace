# Hiệu năng query: những chỗ hay sai

## Thứ tự chẩn đoán

1. **Query có đang chờ không?** Bị chặn thì sửa thứ chặn nó trước, đừng tối ưu SQL:
   ```sql
   SELECT pid, state, wait_event_type, wait_event, now() - query_start AS running_for,
          pg_blocking_pids(pid) AS blocked_by, left(query, 200) AS query
   FROM pg_stat_activity
   WHERE datname = current_database() AND state <> 'idle'
   ORDER BY running_for DESC;
   ```
2. **Lấy đúng SQL Prisma sinh ra.** Bật log query tạm thời (`log: [{ emit: 'event', level: 'query' }]` và
   in qua logger của Nest, có `duration`). Không log `params` lên môi trường thật: có thể chứa PII hoặc token.
   Không commit đoạn bật log này.
3. **`EXPLAIN (ANALYZE, BUFFERS)`** trên stack test có dữ liệu đủ lớn. Plan trên bảng 10 dòng không nói gì
   về bảng 10 triệu dòng.
4. **So `rows=` (ước lượng) với `actual rows=`.** Lệch hơn 10 lần thì sửa thống kê (`ANALYZE`,
   `CREATE STATISTICS` cho các cột phụ thuộc nhau) trước khi thêm index. Thống kê cũ:
   `SELECT relname, n_mod_since_analyze, last_autoanalyze FROM pg_stat_user_tables ORDER BY 2 DESC;`
5. Mới đến lúc thêm index hoặc viết lại query.

## Đọc plan

- **Thời gian của một node là cho một vòng lặp.** Nhân với `loops`: `0.1ms × 10.000 loops = 1 giây`.
- **Seq Scan không phải lúc nào cũng sai.** Bảng nhỏ hoặc query lấy phần lớn bảng thì Seq Scan là đúng.
- **`Sort Method: external merge Disk`** nghĩa là sort tràn ra đĩa vì thiếu `work_mem`.
- PG17 có Memoize, incremental sort, CTE tự inline (trừ khi viết `MATERIALIZED`). Đừng khuyên viết lại CTE
  theo kiểu "CTE là rào chắn tối ưu" của bản cũ.

## Prisma

- **N+1 do code, không do `include`**: Prisma nạp quan hệ bằng một query `IN (...)` riêng. N+1 thật là vòng lặp
  `for` gọi `findUnique` từng phần tử: gom thành một `findMany({ where: { id: { in: ids } } })`.
- **`select` chỉ những cột cần** (quy tắc của repo). Ngoài bảo mật, nó giảm dữ liệu truyền và mở đường cho
  index-only scan.
- **`count()` trên bảng lớn tốn kém** (quét toàn bộ dòng thoả điều kiện). Phân trang bằng cursor
  (`cursor` + `take`, sắp theo cột có index) thay cho `skip` lớn: `OFFSET 100000` vẫn phải đọc 100.000 dòng.
- Query Prisma không diễn đạt được thì dùng `$queryRaw` tagged template, kèm schema zod hoặc kiểu cho kết quả.

## Bộ nhớ và cấu hình (container 512MB)

- **`work_mem` tính cho từng thao tác sort/hash, từng worker**, không phải cho mỗi kết nối. Một query có thể dùng
  nhiều lần `work_mem`; node hash dùng tới `work_mem × hash_mem_multiplier` (mặc định 2). Với 512MB RAM, đừng
  tăng `work_mem` toàn cục; nếu một query cần thì `SET LOCAL work_mem = '64MB'` trong transaction của nó.
- **`effective_cache_size` là gợi ý cho planner**, không giữ chỗ RAM.
- Đổi tham số server là sửa `infra/docker-compose.yml` (`command: postgres -c shared_buffers=...`) và tính lại
  tổng bộ nhớ: `shared_buffers` + số kết nối × bộ nhớ mỗi backend phải dưới giới hạn container.
- **JIT có thể làm chậm query OLTP ngắn**: chi phí biên dịch lớn hơn thời gian chạy. Thấy `JIT:` trong plan của
  query nhanh thì cân nhắc tăng `jit_above_cost` hoặc tắt cho session.
- **Prepared statement với dữ liệu lệch**: Prisma dùng prepared statement; generic plan có thể chậm với một số giá
  trị. Thử `SET plan_cache_mode = force_custom_plan` để xác nhận.

## Vacuum và bloat

- Autovacuum là bình thường và cần thiết; đừng tắt nó.
- **`VACUUM FULL` không phải bảo trì định kỳ**: nó khoá toàn bộ bảng và ghi lại bảng. Chỉ dùng khi đã đo được
  bloat lớn và có cửa sổ bảo trì.
- Một transaction để mở lâu (`idle in transaction`) chặn vacuum dọn dòng chết trên mọi bảng. Xem
  [connection-management](connection-management.md).
- Bảng `UPDATE` nhiều (như `sessions`) sinh nhiều dòng chết: kiểm tra
  `SELECT relname, n_dead_tup, last_autovacuum FROM pg_stat_user_tables ORDER BY n_dead_tup DESC;`

## Không có sẵn

`pg_stat_statements` chưa được bật (là extension, cần `shared_preload_libraries` và restart). Đừng đưa query
dùng nó như thể có sẵn. Nếu cần thống kê query dài hạn, đề xuất với người dùng như một thay đổi hạ tầng riêng.

## Không được nói

- `VACUUM FULL` là bảo trì định kỳ.
- Tăng `work_mem` toàn cục mà không tính số kết nối và giới hạn 512MB.
- Thêm index trước khi kiểm tra ước lượng dòng và chờ lock.
- `effective_cache_size` giữ chỗ RAM.
