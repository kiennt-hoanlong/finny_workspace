# Replication và CDC

Finny hiện chạy **một instance Postgres, không có replica, không có CDC**. Sao lưu bằng `pg_dump`
(`infra/backup-postgres.sh`, xem `docs/operations.md`). Chỉ đọc file này khi người dùng định dựng replica,
đẩy thay đổi sang hệ thống khác, hay chuyển database sang máy mới với downtime thấp.

## Trước khi dựng

- Replica đọc (physical streaming) và logical replication là hai thứ khác nhau. Replica đọc sao chép cả cluster;
  logical replication sao chép từng bảng, giữa các phiên bản khác nhau được.
- Cả hai cần sửa cấu hình server (`wal_level`, `max_wal_senders`, `max_replication_slots`) và restart Postgres:
  là thay đổi hạ tầng trong `infra/docker-compose.yml`, cần người dùng quyết định.
- Container 512MB và đĩa của VM có hạn: replication slot bị bỏ rơi giữ WAL vô hạn và làm đầy đĩa.
  Đặt `max_slot_wal_keep_size` để giới hạn.

## Logical replication: những chỗ hay sai

- **DDL không được sao chép**, ở mọi phiên bản. Áp migration lên bên nhận trước. Với Prisma, migration tự chạy khi
  backend khởi động nên phải tính thứ tự này vào quy trình deploy.
- **Sequence không được sao chép.** Finny dùng id dạng text uuid nên ít bị ảnh hưởng, nhưng sequence nào có thì phải
  đặt lại khi chuyển đổi.
- **Bảng không có primary key thì `UPDATE`/`DELETE` không sao chép được** (báo lỗi `does not have a replica
  identity`). Thêm khoá chính hoặc `REPLICA IDENTITY FULL`.
- **Slot bị bỏ rơi giữ WAL mãi.** Theo dõi:
  ```sql
  SELECT slot_name, active,
         pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS wal_retained
  FROM pg_replication_slots
  ORDER BY pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn) DESC;
  ```
- `max_wal_senders` và `max_replication_slots` là hai giới hạn riêng, hết cái nào cũng hỏng.
- `copy_data = true` khi `REFRESH PUBLICATION` có thể chép lại toàn bộ bảng mới thêm.
- `CREATE SUBSCRIPTION` có tạo slot không chạy được trong transaction block.
- Bảng partition: đặt `publish_via_partition_root = true` nếu bên nhận cần tên bảng cha.
- Không có replication hai chiều có sẵn; cần công cụ ngoài và xử lý xung đột.

## PG17

- Có publication theo danh sách cột (`FOR TABLE t (a, b)`) và lọc dòng (`WHERE`).
- Có `ALTER SUBSCRIPTION ... SKIP` và tuỳ chọn `disable_on_error` để xử lý apply worker bị kẹt.
- Publish từ standby được.
- Slot logical giữ được qua failover: tạo slot với `failover = true`, bật `sync_replication_slots` trên standby và
  liệt kê slot vật lý của standby trong `synchronized_standby_slots` trên primary.

## Không được nói

- Logical replication giữ đồng bộ sequence.
- DDL tự động được sao chép.
- Đổi `wal_level` không cần restart.
- Replication hai chiều có sẵn.
