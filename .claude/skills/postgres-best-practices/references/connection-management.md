# Kết nối, pool và timeout

Finny không có PgBouncer. Pool nằm trong Prisma, mỗi process backend một pool. Postgres là một container
512MB, `max_connections` để mặc định (100). Tham số của pool đặt trong query string của `DATABASE_URL`.

## Tham số Prisma

| Tham số | Mặc định | Ý nghĩa | Lỗi khi vượt |
| --- | --- | --- | --- |
| `connection_limit` | `số CPU vật lý × 2 + 1` của máy chạy backend | Số kết nối tối đa của một process | Request xếp hàng chờ |
| `pool_timeout` | 10 giây | Thời gian chờ lấy kết nối từ pool | `P2024` |
| `connect_timeout` | 5 giây | Thời gian chờ mở kết nối TCP | `P1001` |
| `socket_timeout` | không có | Thời gian chờ dữ liệu trên socket | |
| `$transaction(fn, { maxWait, timeout })` | 2 giây / 5 giây | Chờ bắt đầu transaction tương tác / thời gian tối đa của nó | `P2028` |

- **Tải thật lên Postgres = `connection_limit` × số process backend** (cộng các job, `prisma studio`, psql).
  Tổng phải dưới `max_connections` trừ phần dự phòng cho superuser.
- **`connection_limit` phụ thuộc máy chạy backend**, không phải máy Postgres: chuyển backend lên máy nhiều CPU
  hơn là số kết nối tự tăng. Khi chạy nhiều instance, đặt `connection_limit` rõ ràng.
- **`P2024` thường không phải do pool nhỏ** mà do kết nối bị giữ lâu: transaction tương tác làm việc chậm bên trong
  (gọi mạng, hash mật khẩu, gửi mail). Repo đã cấm việc đó trong `prisma.serializable`; áp dụng cho mọi
  `$transaction`.

## Timeout phía server

Postgres hiện không đặt `statement_timeout` hay `idle_in_transaction_session_timeout`. Một query treo hoặc
một transaction bỏ dở giữ kết nối và lock cho tới khi process chết.

- **`idle_in_transaction_session_timeout`** (vd. `1min`) cắt transaction bị bỏ dở. An toàn để đặt ở mức database.
- **`statement_timeout`** cắt query chạy quá lâu. Cẩn thận: migration dùng chung role `finny`, đặt ở mức role/database
  có thể cắt ngang migration dài. Cân nhắc đặt riêng cho kết nối của ứng dụng, hoặc `SET LOCAL statement_timeout`
  trong transaction cần giới hạn.
- Đây là thay đổi hạ tầng: đề xuất cho người dùng, đi qua migration (`ALTER DATABASE ... SET ...`) hoặc
  `infra/docker-compose.yml`, không tự chạy trên prod.
- `statement_timeout` và `connect_timeout` không thay thế được nhau: một cái cắt query chậm, một cái giới hạn
  lúc mở kết nối.

## Chẩn đoán

| Triệu chứng | Chạy | Tìm gì |
| --- | --- | --- |
| `too many clients already` | `SELECT application_name, usename, state, count(*) FROM pg_stat_activity GROUP BY 1,2,3 ORDER BY 4 DESC;` | Ai giữ nhiều kết nối, bao nhiêu đang `idle` |
| Request chậm, `P2024` | `SELECT pid, now() - xact_start AS age, wait_event_type, left(query, 200) FROM pg_stat_activity WHERE state = 'idle in transaction';` | Transaction mở lâu |
| Vacuum không dọn được | như trên, và `SELECT max(now() - xact_start) FROM pg_stat_activity;` | Transaction cũ nhất |

`pg_terminate_backend(pid)` chỉ dùng khi xử lý sự cố, và phải hỏi người dùng trước.

## Mã lỗi Prisma hay gặp

| Mã | Nghĩa |
| --- | --- |
| `P1001` | Không kết nối được tới server |
| `P1017` | Server đóng kết nối |
| `P2024` | Hết `pool_timeout` khi chờ kết nối từ pool |
| `P2028` | Lỗi transaction tương tác (thường là quá `timeout`) |
| `P2034` | Xung đột serialization/deadlock; `prisma.serializable` tự chạy lại |

Không tự gửi lại lệnh ghi khi gặp timeout (quy tắc của repo): lệnh có thể đã chạy xong ở phía database.

## Nếu sau này thêm PgBouncer

- Chế độ `transaction` làm hỏng mọi trạng thái theo session: prepared statement, `SET` không có `LOCAL`, temp table,
  advisory lock theo session.
- Prisma cần `pgbouncer=true` trong URL (tắt cache prepared statement) và `directUrl` trỏ thẳng Postgres cho migration.
- Đặt `server_reset_query` để trạng thái session không rò sang client khác.

## Không được nói

- `SET max_connections` có tác dụng (cần sửa cấu hình và restart).
- Tăng `max_connections` là cách sửa đầu tiên, chưa tính bộ nhớ (mỗi backend vài MB tới hàng chục MB, container chỉ 512MB).
- Bỏ qua các session `idle in transaction` khi chẩn đoán bloat hay vacuum bị chặn.
