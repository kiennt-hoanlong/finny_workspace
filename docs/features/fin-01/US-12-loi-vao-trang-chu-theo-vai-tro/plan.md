# Plan: Trang chủ, lối vào theo vai trò tại pháp nhân đang làm việc

Nguyên nhân của cả bốn bug: **tài liệu thay đổi**, không phải sai sót khi code. Bản chép v2.39 (10/12/2026, `docs/product/release-0/fin-01/uc-4-01-dang-nhap-va-dang-xuat.md` dòng 62, 85) chỉ ghi "mở trang chủ của pháp nhân đang làm việc" và nửa đầu 6b; nội dung theo vai trò có từ bản 4497e79 ở repo BA (viết ngày 16/12/2026, đẩy lên ngày 17/12/2026; issue BA #31). Không thêm bài học vào `lessons.md`.

Bốn PR nối tiếp, chỉ frontend, không đổi API, schema hay migration. PR 3 đến 5 tạo nhánh từ `develop` sau khi PR trước đã merge.

| # | PR | Việc | TC | File (dưới `finny_fe/src/`) |
| - | -- | ---- | -- | ---- |
| 1 | 2 · TASK-1323 | Khai báo ô: mã ô, kiểu của một ô, thứ tự chung theo menu, bảng vai trò → ô với dòng Nhân sự (Phòng ban trước Nhân viên, theo menu đang có, BA chốt ở #115) | — | `constants/home-tiles.ts` mới, `constants/index.ts` |
| 2 | 2 | Hàm thuần: lấy ô theo vai trò, bỏ ô thiếu ô Xem hoặc chưa có màn hình, bỏ trùng, xếp theo thứ tự chung | H01, E02, E04, E05, E06 | `features/home/tiles.ts` mới và test |
| 3 | 2 | Vai trò tại pháp nhân đang làm việc, đọc từ hồ sơ của tôi, đổi theo khi chuyển pháp nhân | E01, R01, R02 | `features/home/hooks.ts`, `features/home/index.ts` mới |
| 4 | 2 | Lưới ô và một ô (tiêu đề, dòng số, dòng mô tả; ba cột, một cột khi hẹp) | H01, E07 | `features/home/components/home-tile-grid.tsx`, `.module.css`, test |
| 5 | 2 | Trang chủ: giữ tiêu đề và câu 6b, thêm lưới ô, khung chờ, báo lỗi có Thử lại | H01–H03, E01, E03, E04, R01, R02 | `pages/home-page.tsx`, `pages/home-page.test.tsx` mới |
| 6 | 3 · TASK-1324 | Thêm ô Kế toán (Xem FIN-13), ô Danh mục (Xem FIN-02 hoặc FIN-03) và dòng Xem báo cáo | H04, H05, E08–E11, E19, R03 | `constants/home-tiles.ts`, `constants/navigation.ts` (chỉ tách hai mục thành hằng số, menu không đổi), `features/home/tiles.ts`, `features/home/hooks.ts`, `features/home/tiles.test.ts`, `pages/home-page.test.tsx` |
| 7 | 4 · TASK-1316 | Thêm ô Người dùng, Pháp nhân (Xem FIN-01) và dòng Quản trị. Ô Kết nối chưa khai: thêm cùng lúc với màn hình FIN-04 (#113) | H06, H07, E12, E13 | `constants/home-tiles.ts`, `constants/system-tiles.ts` (chỉ tách hai ô thành hằng số, trang Hệ thống tổng quan không đổi), `features/home/tiles.test.ts`, `pages/home-page.test.tsx` |
| 8 | 5 · TASK-1325 | Tách cách dựng hai ô Bút toán nháp, Đối soát khỏi trang Tổng hợp để hai nơi dùng chung; nguồn ô có số cho Trang chủ, chỉ hỏi số liệu khi giữ Kế toán hoặc Kế toán trưởng, có Xem FIN-13 và không giữ Quản trị ở pháp nhân nào (FIN-13 QT-59 b) | H09, E15, E17, E18, R04, R05 | `features/journal/components/waiting-work-tiles.ts` và `use-accounting-home-tiles.ts` mới, `use-overview-tiles.tsx`, `accounting-overview.tsx`, `components/index.ts`, `features/journal/config.ts`, `features/journal/hooks.ts`, `constants/home-tiles.ts` |
| 9 | 5 | Trang chủ gắn nguồn ô kế toán; kiểm thứ tự và bỏ trùng khi giữ nhiều vai trò; lưới bốn ô | H08, H10, E14, E16, R04, R05 | `pages/home-page.tsx`, `pages/home-page.test.tsx`, `features/home/tiles.test.ts` |

Không sửa: `features/auth/components/require-auth.tsx`, `features/access/*`, `app-layout.tsx`, `packages/shared/src/auth.ts`, backend, `router.test.tsx`, `no-permission-notice.tsx` (PR #162 đang sửa), tệp locale (mọi chữ dùng lại khóa đã có).

## Trang chủ sau từng PR (ma trận nạp sẵn)

| Vai trò tại pháp nhân đang làm việc | Hiện nay | Sau PR 2 | Sau PR 3 | Sau PR 4 | Sau PR 5 |
| --- | --- | --- | --- | --- | --- |
| Nhân sự | không ô | Phòng ban, Nhân viên | như trước | như trước | như trước |
| Xem báo cáo | không ô | không ô | Kế toán, Danh mục | như trước | như trước |
| Quản trị | không ô | không ô | không ô | Người dùng, Pháp nhân | như trước |
| Kế toán, Kế toán trưởng | không ô | không ô | không ô | không ô | Bút toán nháp, Đối soát |
| Nhân sự + Kế toán trưởng | không ô | Phòng ban, Nhân viên | như trước | như trước | Bút toán nháp, Đối soát, Phòng ban, Nhân viên |
| Tổng giám đốc, Giám đốc (ngoài phạm vi) | không ô | không ô | không ô | không ô | không ô |
| Thủ quỹ | câu 6b | câu 6b | câu 6b | câu 6b | câu 6b |
| Người lập phiếu, Quản lý | câu 6b nửa sau khi PR #162 merge | như trước | như trước | như trước | như trước |

Vai trò chưa tới lượt thấy Trang chủ y như hiện nay: không có ô dở, không có ô dẫn tới màn hình chưa có.

## Quyết định kỹ thuật

- **Nguồn vai trò (chủ dự án duyệt ngày 25/12/2026: cách thứ ba).** Phiên chỉ có các ô quyền, còn đặc tả chia ô theo vai trò. Ba cách:
  - *Suy từ ô quyền*: sai ngay với ma trận nạp sẵn. Kế toán trưởng có Xem FIN-01-HR như Nhân sự, nên không phân biệt được Kế toán trưởng với Nhân sự + Kế toán trưởng (TASK-1325). Kế toán và Xem báo cáo cùng có Xem FIN-13 mà ô khác nhau (TASK-1324). Người lập phiếu có Xem FIN-02 như Xem báo cáo mà không có ô Danh mục. Dùng ô ghi (Tạo FIN-13, Tạo FIN-01-HR) để đoán vai trò thì khớp ma trận nạp sẵn nhưng sai khi quản trị viên bật, tắt một ô ghi, và sai với Xem báo cáo + Kế toán. `isAdministrator` là "Quản trị ở pháp nhân bất kỳ", sai cho E12.
  - *Thêm danh sách vai trò vào phiên*: đúng, vai trò và quyền đổi cùng lúc, không thêm yêu cầu. Nhưng đổi hợp đồng API, sửa `packages/shared/src/auth.ts` và `auth.service.ts` mà TASK-1313, TASK-1317 đang sửa (xung đột), PR 2 thành backend lẫn frontend và phải chạy e2e của auth.
  - *Đề xuất: đọc vai trò từ `GET /me/profile` đã có* (`roles` theo từng pháp nhân), lọc theo pháp nhân đang làm việc. Không đổi API, bốn PR chỉ frontend. Giá phải trả: Trang chủ thêm một yêu cầu đọc cả hồ sơ, và có trạng thái chờ, lỗi (R01, R02). Nguồn vai trò nằm sau một hook `useWorkingRoles()`: chuyển sang cách thứ hai chỉ sửa hook này.
  - Cả hai cách dùng vai trò vẫn lệch đặc tả khi ma trận bị sửa: bảng vai trò → ô là bảng tĩnh, nên vai trò được bật thêm ô Xem không tự có ô mới (câu hỏi 6 của story); người giữ hai vai trò mà ô Xem của vai trò có dòng ô bị tắt, vai trò kia còn ô Xem đó, thì ô vẫn hiện (vẫn mở được màn hình). Muốn đúng tuyệt đối phải gửi ô quyền theo từng vai trò về trình duyệt; chưa làm.
- **Một ô hiện khi đủ ba điều kiện**: vai trò có dòng ô đó, phiên có ô Xem của màn hình đích, màn hình đã có. Ô chỉ là lối tắt; quyền vẫn do màn hình đích và máy chủ kiểm (đã có từ US-03, R03 kiểm lại).
- **Tên kiểu của mã ô là `THomeTileId`**, hằng là `EHomeTileId`: lint của frontend bắt type alias có tiền tố `T`. `HOME_TILE_ORDER` ở PR 2 chỉ có mã đã dùng và `PendingApprovals`; PR 3 đến 5 chèn mã của mình.
- **Thứ tự ô nằm ở một mảng** `HOME_TILE_ORDER`: Kế toán, Bút toán nháp, Đối soát, Danh mục, Người dùng, Pháp nhân, Phòng ban, Nhân viên, Đề nghị chờ tôi duyệt. BA chốt ở #115: xếp theo thứ tự menu đang có, cả với người giữ nhiều vai trò.
- **Khai báo một ô có số từ feature khác (TASK-1319)**: feature viết một hook trả `IHomeTile | null` (`null` khi số bằng 0), Trang chủ thêm một dòng. Không đụng bảng ô theo vai trò. Mã `EHomeTileId.PendingApprovals` và vị trí cuối đã khai từ PR 2.

  ```tsx
  // constants/home-tiles.ts
  export interface IHomeTile { id: THomeTileId; title: string; figure?: string; description?: string; to: string }

  // features/<feature của TASK-1319>/use-pending-approvals-home-tile.ts
  export const usePendingApprovalsHomeTile = (): IHomeTile | null => {
    const { t } = useTranslation('…');
    const count = usePendingApprovalCount(); // hook riêng của feature
    if (count === 0) return null;
    return { id: EHomeTileId.PendingApprovals, title: t('…', { count }), figure: t('…', { count }), to: '…' };
  };

  // pages/home-page.tsx: thêm một dòng gọi hook, một phần tử trong mảng
  const pendingApprovals = usePendingApprovalsHomeTile();
  <HomeTileGrid tiles={sortHomeTiles([...roleTiles, ...accountingTiles, pendingApprovals])} />
  ```
- **Ô Bút toán nháp ở Trang chủ mở thẻ chọn sẵn Nháp** (`?status=DRAFT`, FIN-13 4.7 bước 12). Ô cùng tên ở trang Tổng hợp chưa chọn sẵn; phần đó thuộc TASK-1303, story này không đổi.
- **Trong lúc chuyển pháp nhân, hai ô kế toán là khung chờ**: tên pháp nhân trên đầu trang đổi trước khi số liệu cũ bị xóa, nên không hiện số nào cho tới khi đọc lại xong (E17).
- **Số liệu kế toán lỗi không làm mất ô khác**: lỗi thì chỗ hai ô kế toán báo lỗi có Thử lại, không hiện số 0 (R04); bị từ chối 403 thì hai ô không hiện (R05).
- **Figma.** Theo khung 736:362217: lưới ba cột, ô trắng viền mảnh gồm tiêu đề đậm, dòng số xám, dòng mô tả; vị trí ô Đề nghị chờ tôi duyệt sau các ô theo vai trò. Tự chọn vì không có khung: ô không có số bỏ dòng số, dùng lại tên và mô tả của ô cùng tên ở Hệ thống tổng quan (681:102314), ô Kế toán và Danh mục chỉ có tên; tiêu đề Trang chủ giữ như hiện có; không thêm khung thông tin pháp nhân (câu hỏi 7 của story). Khác khung: dòng chữ của hai ô kế toán dùng lại chữ trang Tổng hợp đang có ("N bút toán", lượt đối soát gần nhất, số dòng chênh lệch), vì "Cũ nhất dd/mm/yyyy" cần số liệu mà API và FIN-13 4.7 bước 12 không có.
- **L-004 (đọc lại phiên, quyền, vai trò khi chuyển trang và bấm Back) chưa đạt ở Trang chủ, chờ cơ chế dùng chung** của TASK-1335, TASK-1338, TASK-1339; story này không viết cách kiểm riêng. Tới khi đó, ô và số trong ô có thể cũ tối đa 60 giây (cache của `GET /me/profile` và của số liệu Tổng hợp), và quyền theo phiên đã đọc lúc vào app. Màn hình đích và máy chủ vẫn kiểm quyền.
- **Đối chiếu `lessons.md`.** L-001: ẩn ô không phải là chặn, có R03. L-002, L-003: mỗi ô của mỗi vai trò là một dòng trong bảng trên và có case riêng; thứ chưa làm ghi rõ, không bỏ im lặng: ô Kết nối (#113), ô của Tổng giám đốc và Giám đốc, ô Đề nghị chờ tôi duyệt (TASK-1319).

## Câu hỏi đang mở

BA đã trả lời issue #113, #114, #115 ngày 25/12/2026, đều theo đề xuất của dev: ô chưa có màn hình thì không hiện (mọi vai trò), Quản trị chỉ có các ô đã liệt kê, thứ tự theo menu đang có. #122, #123 cũng đã trả lời ngày 25/12/2026, theo đề xuất của dev. Chữ của hai ô kế toán: chủ dự án chốt ngày 25/12/2026 là dùng chữ đang có ở trang Tổng hợp. Không còn câu nào mở.
