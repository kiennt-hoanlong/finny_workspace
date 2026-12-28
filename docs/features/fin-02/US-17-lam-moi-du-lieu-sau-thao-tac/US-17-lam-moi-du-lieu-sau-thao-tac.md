```yaml
user_story:
  id: US-17-lam-moi-du-lieu-sau-thao-tac
  group: fin-02
  title: "Làm mới dữ liệu sau thao tác: sau một lệnh ghi trên Danh mục kế toán, trên bút toán hoặc trên đề nghị chờ Tổng giám đốc, mọi màn hình khác đọc lại dữ liệu ở lần mở kế tiếp, bằng một cơ chế dùng chung"
  status: IN_PROGRESS
  sources:
    use_case: "docs/product/release-0/fin-01/examples-and-nfr.md mục 6 dòng 19 a (dòng 70 của file); docs/product/release-0/fin-02/rules.md QT-93 a, QT-02 b, QT-73 a, QT-83 b c; docs/product/release-0/fin-02/uc-4-10-khai-bao-loai-chung-tu-va-quy-dinh-dinh-kem.md luồng ngừng dùng bước 1; uc-4-17-thiet-lap-quy-tac-danh-so-chung-tu.md; uc-4-08-them-va-sua-hang-muc-chi-phi.md luồng sửa bước 1"
    latest_spec: "Chỉ đọc bản chép trong repo: FIN-02 v1.68 (lấy 14 và 15/12/2026), FIN-01 mục 6 bản chép ngày 10/12/2026. Chưa đọc docs/r0-fin-02.md và docs/r0-fin-01.md ở finny-tai-lieu-ba; /work phải so lại bốn câu trích ở mục 'Đối chiếu từng phát hiện' trước khi sửa"
    review: "Rà soát FIN-02 ngày 28/12/2026 (develop b11ffe7a), phát hiện V12, V15, V18, T14, gói sửa số 4"
    figma: "Không có màn hình mới, không đổi khung nào"
  tasky: "chưa có mã"
  in_scope: "Chỉ frontend, không đổi API, không đổi schema, không có câu chữ mới. (1) Một hàm dùng chung ở finny_fe/src/lib, gọi sau mọi lệnh ghi của FIN-02 (tài khoản, loại tiền, nguồn tiền, dự án và hạng mục con, loại chứng từ và quy định đính kèm, đánh số, hạng mục chi phí, nghiệp vụ mẫu, tài khoản ngầm định, dòng gắn chỉ tiêu, bảng nối lưu chuyển tiền, bảng tra MISA cũ, năm và kỳ, quy chế, chính sách, tham số), của đề nghị chờ Tổng giám đốc (gửi, xác nhận, từ chối, rút) và của bút toán FIN-13 (lưu nháp, ghi sổ, xóa, sửa, hủy, đảo, đính kèm, ghi sổ lượt nhập lương): đánh dấu cũ mọi dữ liệu đang giữ trong thẻ, đọc lại ngay phần đang hiện, chỉ chờ phần của chính màn hình vừa ghi. (2) Thay các dòng làm mới viết tay ở 20 file hooks bằng lời gọi hàm đó; ở file do session khác giữ chỉ sửa đúng dòng làm mới. (3) V18: sửa hạng mục Ngừng dùng từ trang chi tiết thì về cây thấy dòng vừa sửa, đã chọn sẵn. (4) Ghi quy ước vào docs/conventions.md."
  out_of_scope: "Hộp Khóa kỳ, Mở lại kỳ và màn Năm và kỳ (trừ dòng làm mới); cơ chế biểu mẫu, ô ngày; tham số và xác nhận của Tổng giám đốc (V3, V4, V5, V13, V16, V17); lỗi riêng từng màn (T7, T12...). Lệnh ghi bị từ chối vì người khác vừa đổi bản ghi (V14, C7): không tự ra từ cơ chế này, xem 'Việc không làm'. Dữ liệu do NGƯỜI KHÁC đổi ở trình duyệt khác: vẫn theo mốc 60 giây và 5 phút như hiện nay (câu hỏi 1). Xuất sổ sang MISA (UC 4.18), tham số thuế, bảo hiểm (UC 4.14) và các phần FIN-02 lùi sau Release 4: không viết. Màn lỗi thay cả trang khi đọc lại thất bại (C4): gói cơ chế biểu mẫu."
  depends_on: [US-01-he-thong-tai-khoan, US-02-nam-tai-chinh-va-ky, US-03-loai-tien-va-nguon-tien, US-04-quy-che-va-chinh-sach-ke-toan, US-05-khoa-va-mo-lai-ky, US-06-hang-muc-chi-phi, US-07-du-an-va-hang-muc-con, US-08-loai-chung-tu-va-danh-so, US-09-nghiep-vu-mau-va-tai-khoan-ngam-dinh, US-10-chi-tieu-bao-cao-va-noi-luu-chuyen-tien, US-11-bang-tra-tai-khoan-misa-cu]
  acceptance_criteria:
    - "Tổng giám đốc xác nhận hoặc từ chối, hoặc người đề nghị rút, một đề nghị ở màn Xác nhận của Tổng giám đốc; ngay sau đó mở màn hình của bản ghi đích (tham số kiểm soát, năm tài chính, kỳ) trong cùng thẻ thì thấy trạng thái mới, kể cả khi vừa xem màn đó chưa tới 60 giây (FIN-01 mục 6 dòng 19 a; QT-83 b, c)"
    - "Thêm, ngừng dùng, dùng lại, xóa một loại chứng từ, loại tiền hoặc nguồn tiền (nguồn tiền: cả khi thay đổi có hiệu lực nhờ Tổng giám đốc xác nhận trong cùng thẻ) rồi mở biểu mẫu bút toán: ô chọn có đúng các mục Đang dùng lúc đó, không chờ 5 phút (QT-02 b; UC 4.10 luồng ngừng dùng bước 1)"
    - "Đổi tên hoặc trạng thái một tài khoản, hạng mục chi phí, loại chứng từ rồi mở màn hình khác có hiện mục đó (bảng tra MISA cũ, dự án, tài khoản ngầm định, nghiệp vụ mẫu, dòng gắn chỉ tiêu, bảng nối, nguồn tiền, quy chế): thấy tên và trạng thái mới ngay (dòng 19 a)"
    - "Ghi sổ một bút toán làm quy tắc đánh số bị khóa rồi mở màn Đánh số chứng từ: dòng đó có nút Đổi từ ngày, không còn Thiết lập; các danh mục vừa được bút toán dùng lần đầu không còn chữ Xóa trên nút của dòng (QT-73 a, QT-02 a)"
    - "Sửa một hạng mục đang Ngừng dùng, hoặc thêm hồ sơ cho nó, từ trang chi tiết: về cây hạng mục, bộ lọc Trạng thái chuyển sang Ngừng dùng, dòng vừa sửa hiện và được chọn (QT-93 a)"
    - "Hộp thoại đóng và câu báo hiện ngay khi danh sách của chính màn hình đó đọc lại xong; không chờ dữ liệu của màn hình khác. Lệnh ghi đã thành công thì không hiện lỗi dù một lần đọc lại thất bại (dòng 19 a, c)"
    - "Phiên, pháp nhân đang làm việc của thẻ, lời kiểm phiên, lời kiểm quyền mở màn hình biểu mẫu bút toán đang điền từ bản sao và biểu mẫu năm tài chính đang mở không bị đọc lại vì cơ chế này (FIN-01 UC 4.3 3b; nhật ký không thêm dòng Bị từ chối)"
    - "Sau một lệnh ghi, không màn hình nào của FIN-02, FIN-13, FIN-21 trong thẻ còn dùng dữ liệu đọc trước lệnh ghi đó mà không đọc lại khi được mở"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "Mỗi hooks.ts tự liệt kê key cần làm mới. 16 file ghi của FIN-02 và 4 file của FIN-13, FIN-21 đa số chỉ làm mới key của mình; 5 file có thêm một key của feature khác (expense-item, project: ô chọn của bút toán; voucher-type: đánh số và bút toán; sample-entry: bút toán; cash-flow-mapping: nghiệp vụ mẫu). Bảng phụ thuộc ở plan cho thấy còn thiếu khoảng 40 cặp."
      - "Mốc cũ mặc định 60 giây (lib/query-client.ts), riêng các ô chọn của bút toán 5 phút (journal/queries.ts LOOKUPS_STALE_MS). Vài chỗ đã vá riêng bằng staleTime 0 (danh sách nguồn tiền, các danh sách chọn của biểu mẫu)."
      - "Không có chỗ nào không tạo vòng import để một feature gom key của mọi feature khác: journal import account, voucher-type import journal và numbering-rule, sample-entry import voucher-type, expense-item, journal; lib không được import features."
      - "Mười query phải đứng yên. Chín query khai staleTime Infinity để KHÔNG bao giờ tự đọc lại (phiên, dấu phiên vừa kết thúc, lời kiểm phiên, dấu trang vừa mất quyền ở pháp nhân mới, dấu người dùng của phiên đã đổi, lời kiểm quyền mở màn hình, bản sao bút toán, bản cũ của bút toán, danh mục ngân hàng); query thứ mười là giá trị mặc định của biểu mẫu năm tài chính, staleTime 0 nhưng biểu mẫu đang mở không được đổi. Cơ chế chung phải chừa chúng ra."
      - "Mẫu `await invalidate...; onDone()` đang chờ lần đọc lại xong mới đóng hộp: đọc lại lỗi mạng thì chờ tới 20 giây mỗi lượt, bản chạy thật thử lại 2 lượt."
      - "Các test trang dựng QueryClient riêng (test-utils/fin02-app.tsx...), không qua makeQueryClient: cơ chế đặt ở QueryClient sẽ không được test trang nào chạy qua."
      - "expense-item-view.ts composeExpensePlace chỉ dời bộ lọc khi thao tác là đổi trạng thái; trang chi tiết luôn về cây với bộ lọc mặc định 'Tất cả', vốn ẩn mục Ngừng dùng."
      - "Bốn phát hiện mới đọc code, chưa tái hiện trên app."
    last_verified: 2026-12-28
```

## Open questions for PO

Không còn câu nào mở. Ngày 28/12/2026 chủ dự án chốt câu 1 đến 3 theo đề xuất (Best guess), quyết định A chọn (a), quyết định B không đặt hạn chờ.

Số story: US-17 (viết lần đầu là US-14, đổi ngày 28/12/2026 vì PR #200 đã dùng US-14), không refine story cũ. Nhà gần nhất là US-08 (V15) và US-06 (V18), nhưng cơ chế chạm hooks của cả 11 story FIN-02, của FIN-13 và FIN-21, nên để riêng như US-13 của FIN-01.

A. **(đã chốt: a) Cơ chế chung đặt ở đâu: hàm gọi trong từng hooks (a), bảng phụ thuộc (b), hay tự chạy sau mọi mutation (c)?**
   Why it matters: bài học L-004 đòi một cách chung. (c) không ai quên được nhưng đổi hành vi của cả FIN-01, FIN-03 trong một PR sửa lỗi FIN-02; (a) chỉ chạm lệnh ghi của FIN-02, FIN-13, FIN-21 nhưng hook mới phải nhớ gọi.
   Quyết định: (a) ở PR này, (c) ghi thành việc để lại cho cả ứng dụng. So sánh đầy đủ ở plan, mục Quyết định kỹ thuật.

B. **(đã chốt: không đặt hạn) Hộp thoại chờ danh sách đọc lại tối đa bao lâu?**
   Why it matters: hiện chờ không giới hạn; mạng chập chờn sau khi đã lưu thì hộp đứng tới hơn 60 giây với nút đang quay, người dùng tưởng chưa lưu và bấm lại. Dòng 19 a ghi "thành công thì đóng hộp".
   Quyết định: không đặt hạn, vẫn chờ danh sách của chính màn hình như hiện nay.

1. **(đã chốt 28/12/2026 theo đề xuất) Dữ liệu do người khác vừa đổi được phép cũ bao lâu ở màn hình của mình?**
   Why it matters: story này chỉ chữa trong một thẻ trình duyệt. Tổng giám đốc xác nhận ở máy khác thì màn Tham số của Kế toán trưởng vẫn cũ tới 60 giây (hoặc tới khi quay lại cửa sổ); Kế toán trưởng ngừng dùng loại chứng từ thì ô chọn ở biểu mẫu bút toán của kế toán viên cũ tới 5 phút. Dòng 19 a chỉ nói về người vừa thao tác; QT-02 b ghi "không chọn được" mà không nói sau bao lâu. Máy chủ vẫn từ chối khi lưu.
   Best guess: giữ 60 giây và 5 phút; máy chủ là chốt chặn. Phương án khác: (i) hạ mốc 5 phút của ô chọn xuống 60 giây (một dòng, thêm 1 lần đọc mỗi phút khi đang lập bút toán); (ii) đẩy tin từ máy chủ, là việc lớn, không thuộc Release 0.

2. **(đã chốt 28/12/2026 theo đề xuất) Hạng mục chi phí đang Ngừng dùng có sửa được không?**
   Why it matters: UC 4.8 luồng sửa không loại trừ; trang chi tiết có nút Sửa và Thêm hồ sơ cho mục Ngừng dùng, còn dòng trên cây chỉ nêu Dùng lại (Figma 752:28910). Nếu không được sửa thì V18 hết bằng cách bỏ nút.
   Best guess: sửa được, theo đúng chữ của UC 4.8 và code hiện nay; sửa V18 như tiêu chí thứ năm.

3. **(đã chốt 28/12/2026 theo đề xuất) QT-93 a: "giữ bộ lọc và chọn sẵn dòng vừa đổi" khi dòng vừa đổi không còn khớp bộ lọc thì theo vế nào?**
   Why it matters: code đang dời bộ lọc Trạng thái khi đổi trạng thái (hạng mục, loại chứng từ, kỳ). V18 thêm ca "sửa mục Ngừng dùng từ trang chi tiết". Các bộ lọc khác (Tính chất, ô tìm) chưa ai dời: sửa Tính chất của một hạng mục khi đang lọc theo Tính chất thì dòng biến mất.
   Best guess: chỉ dời bộ lọc Trạng thái, như các story trước đã làm; ca lọc theo Tính chất và ô tìm ghi ở 'Lỗi khác đã thấy', không sửa ở đây.

## Đối chiếu từng phát hiện

Đọc trên develop e7b0dc06. Số dòng là của commit này.

| # | Kết luận | Bằng chứng ở code | Chữ của đặc tả | Nguyên nhân |
| --- | --- | --- | --- | --- |
| V12 | Đúng, sửa lại phạm vi | `features/approval/hooks.ts:20-23` chỉ làm mới `approvalKeys.all`; `approval-decision.tsx:38-43` không làm mới gì thêm. Tham số (`accounting-policy/queries.ts:49`), năm và kỳ (`fiscal-year/queries.ts:33-63`) dùng mốc 60 giây của `lib/query-client.ts:6`. **Sửa lại:** danh sách nguồn tiền KHÔNG dính, vì đã có `staleTime: 0` (`cash-source/queries.ts:22`); thay vào đó ô chọn nguồn tiền của bút toán cũ tới 5 phút sau khi đề nghị tạo, ngừng dùng, dùng lại được xác nhận. Rút đề nghị ở màn của phân hệ thì đã làm mới đúng (`use-cash-source-actions.ts:49`, `period-withdraw-dialog.tsx:32`, `control-settings-section.tsx:44`); chỉ rút và quyết ở màn Xác nhận mới thiếu | FIN-01 mục 6 dòng 19 a: "thành công thì đóng hộp, ở lại trang đang xem, tải lại dữ liệu". Chữ này nói về trang đang xem; màn hình mở sau đó dựa thêm QT-83 b "Mục đang chờ không sửa được" và c "Rút hoặc bị từ chối thì giá trị giữ như trước": nút và giá trị phải theo trạng thái thật | sai sót khi code (dòng 19 a có từ bản 10/12/2026, QT-83 từ bản 15/12/2026) |
| V15 | Đúng, rộng hơn | `voucher-type/hooks.ts:60-66` làm mới loại chứng từ, đánh số, bút toán; thiếu `accountingLookupKeys` (`journal/queries.ts:46`, mốc 5 phút ở dòng 53). Máy chủ chỉ trả loại Đang dùng (`accounting-lookups.service.ts:104`). **Cùng lỗi:** loại tiền (`currency/hooks.ts:40`) và nguồn tiền (`cash-source/hooks.ts:51`) | UC 4.10 luồng ngừng dùng bước 1: "Loại Ngừng dùng không chọn được khi lập chứng từ mới"; QT-02 b | sai sót khi code |
| V18 | Đúng | `expense-item-detail-screen.tsx:58` gọi `composeExpensePlace` với bộ lọc mặc định "Tất cả"; `expense-item-view.ts:59` cho "Tất cả" ẩn mục Ngừng dùng; dòng 130 chỉ dời bộ lọc khi `kind === 'status'`. Trang chi tiết có nút Sửa cho mục Ngừng dùng (`getItemActions`, dòng 216). Không phải lỗi bộ nhớ đệm: danh sách đã đọc lại | QT-93 a: "về danh sách hoặc cây đang mở, giữ bộ lọc và chọn sẵn dòng vừa đổi" | sai sót khi code |
| T14 | Đúng cả ba ý | `account/hooks.ts:71` và `use-account-edit-save.ts:61` chỉ làm mới tài khoản, trong khi bảng tra đọc tên qua `finnyAccount` (`misa-account.view.ts`); `expense-item/hooks.ts:77-78` không làm mới dự án, trong khi dự án đọc `costType` (`project-reads.service.ts`); `journal/hooks.ts:86` chỉ làm mới bút toán, trong khi ghi sổ đặt `numbering_rules.lockedAt` (`ledger-catalog.service.ts:613`) và màn Đánh số chọn nút theo `isLocked` (`numbering-view.ts:213`) | Dòng 19 a; QT-73 a: "Quy tắc đã dùng để cấp số thì bị khóa, không sửa, không xóa được" | sai sót khi code |

Không phát hiện nào bị loại. Không phát hiện nào do tài liệu thay đổi: bốn câu trích có trong bản chép từ 10 đến 16/12/2026, trước khi các hooks này được viết xong.

## Lỗi khác đã thấy, không sửa ở story này

- Sửa Tính chất chi phí của một hạng mục khi đang lọc theo Tính chất, hoặc sửa tên khi đang có chữ ở ô tìm: dòng vừa sửa không còn hiện (QT-93 a; câu hỏi 3).
- `use-cash-source-actions.ts:51` và hai hộp rút đề nghị của năm, kỳ gọi làm mới lần hai sau khi hook của đề nghị đã làm mới: thừa một lần đọc, không sai.
- Đọc lại thất bại thì cả màn hình, kể cả hộp đang mở, bị thay bằng màn lỗi (C4 của bản rà soát). Cơ chế mới đọc lại nhiều hơn nên gặp ca này nhiều hơn một chút cho tới khi C4 được sửa; xem rủi ro 3 ở plan.
- `composeApprovalTargetPath` đưa "Mở bản ghi đích" của tham số về trang Danh mục (V16, đã có gói riêng).
- Xóa dự án: `project/hooks.ts:86-93` phải tự chừa key của dự án vừa xóa để khỏi nhận 404; các màn chi tiết khác (loại chứng từ, hạng mục) chưa kiểm ca này.

Last synced: 2026-12-28
