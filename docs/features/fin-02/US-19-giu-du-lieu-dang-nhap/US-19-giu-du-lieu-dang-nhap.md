```yaml
user_story:
  id: US-19-giu-du-lieu-dang-nhap
  group: fin-02
  title: "Giữ dữ liệu đang nhập ở danh mục kế toán: lỗi đọc lại không thay màn hình, Hủy và Esc hỏi lại, rời biểu mẫu bằng menu, đường dẫn, Back, Forward hỏi lại"
  status: DONE
  sources:
    use_case: "docs/product/release-0/fin-02/overview.md mục 2.3 dòng 7, 8 (bản chép 15/12/2026; dòng 8 ở đó còn ghi nút \"Đóng\" và chưa có câu về hộp xác nhận)"
    latest_spec: "repo anhdt-mindra/finny-tai-lieu-ba: docs/r0-fin-02.md mục 2.3 dòng 7, 8 (nguyên văn dòng 8 do chủ dự án cung cấp 28/12/2026: nút \"Hủy\", MSG-CHUNG-37, hộp xác nhận kể cả hộp có ô lý do thì Esc như \"Không\" và không hỏi lại); docs/r0-fin-01.md bản 22596f2 (25/12/2026) mục 6 dòng 17, 19 c, 19 f, 19 g; MSG-CHUNG-35, MSG-CHUNG-37. Bản chép docs/product/release-0/fin-01/examples-and-nfr.md còn là v2.39 (10/12/2026), dòng 19 chỉ tới ý e: không dùng bản chép cho 19 f, 19 g"
    sequence: "Không có biểu đồ: đây là quy ước chung của mục 2.3, không thuộc use case nào. Luồng của ba lỗi nằm ở plan.md, mục Thiết kế"
    rules: "FIN-02 mục 2.3 dòng 7, 8; QT-93 d; FIN-01 mục 6 dòng 17, 19 c, 19 d, 19 f, 19 g; FIN-01 UC 4.1 luồng đăng xuất bước 3 và 6a, UC 4.3 ngoại lệ 2a"
    figma: "Không có khung mới: dùng hộp hỏi và khung báo lỗi đã có"
  tasky: chưa gán
  in_scope: "Ba lỗi đã tái hiện ở giao diện FIN-02 Release 0, chỉ sửa frontend. C4: màn hình đã có dữ liệu mà lần đọc lại bị lỗi thì giữ nguyên màn hình và hộp đang mở, báo lỗi bằng khung báo phía trên trang kèm nút làm lại; màn lỗi thay cả trang chỉ còn khi chưa có dữ liệu. C5: mọi biểu mẫu nhập liệu của FIN-02 Release 0 hỏi MSG-CHUNG-37 khi bấm Hủy hoặc Esc sau khi đã nhập (đang thiếu ở Thêm tài khoản con, Sửa tài khoản, Sửa tham số, Sửa lựa chọn của Tổng giám đốc). C6: rời biểu mẫu đã nhập bằng menu, đường dẫn Danh mục, liên kết trong trang, Back, Forward thì hỏi MSG-CHUNG-37; F5 và đóng thẻ dùng hộp cảnh báo của trình duyệt. Mỗi lỗi sửa ở một chỗ dùng chung; có test bảng đi qua mọi màn và mọi hộp của FIN-02 để màn hoặc hộp thêm sau bị thiếu thì test báo đỏ. Bảng rà từng hộp nằm ở plan.md."
  out_of_scope: "Màn hình FIN-01, FIN-03, FIN-13 có cùng mẫu code của C4 và các biểu mẫu ngoài FIN-02 chưa hỏi khi Back (danh sách ở plan.md, mục Ngoài FIN-02): chưa có task nhận, session điều phối gán. Hộp Khóa kỳ và các hộp xác nhận (phím Enter), ô ngày, quyền thêm tài khoản con: session khác đang sửa. Các lỗi V2, V9, V20, V21, T17: story và PR riêng. Phần FIN-02 dời sau Release 4 (quy chế hạch toán, lựa chọn chính sách theo năm, tài khoản ngầm định, loại chứng từ dùng lại và xóa, nghiệp vụ mẫu ngừng dùng, dùng lại, xóa, nguồn tiền dùng lại, đánh số xóa quy tắc và đổi hình thức số): không viết riêng, chỉ được phủ nhờ chỗ dùng chung và có dòng trong test bảng, không có case trình duyệt riêng. Thêm hoặc đổi chữ hiển thị: không, chỉ dùng câu đã có trong locale. Hai người sửa cùng lúc (mục 2.3 dòng 6): không đổi. Chép lại bản đặc tả vào docs/product: TASK-1246."
  depends_on: [US-01-he-thong-tai-khoan, US-04-quy-che-va-chinh-sach-ke-toan, US-08-loai-chung-tu-va-danh-so]
  acceptance_criteria:
    - "Màn hình FIN-02 đã hiện dữ liệu mà lần đọc lại bị lỗi máy chủ, mất mạng hoặc quá thời gian chờ thì danh sách, hộp đang mở và chữ đã gõ còn nguyên; phía trên trang hiện khung báo bằng câu có sẵn (MSG-CHUNG-35 kèm nút \"Tải lại\" khi mất kết nối, câu lỗi chung kèm nút \"Thử lại\" cho lỗi khác); khung tự mất khi đọc lại được; dữ liệu mới về không ghi đè chữ đang gõ (mục 2.3 dòng 7; FIN-01 mục 6 dòng 17, 19 c; C4)"
    - "Màn hình chưa có dữ liệu mà đọc lỗi thì vẫn hiện màn lỗi thay cả trang như hiện nay; đọc lại bị từ chối quyền (403) hoặc bản ghi không còn (404) thì vẫn thay trang bằng câu từ chối hoặc trang không tìm thấy, trừ các nơi trước story đã giữ dữ liệu (lựa chọn chính sách của một năm, Bảng tra MISA, các hộp tự đọc dữ liệu của nguồn tiền, năm, chỉ tiêu, dòng nối); phiên đã hết (401) thì về màn hình đăng nhập (mục 2.3 dòng 7; FIN-01 UC 4.1 6a; C4)"
    - "Hộp tự đọc dữ liệu trước khi mở (Thêm nghiệp vụ mẫu, Thêm nguồn tiền, Mở năm, Gắn tài khoản, Thêm dòng nối) và phần Lịch sử thay đổi của tài khoản: đã mở với dữ liệu thì lỗi đọc lại không đóng hộp, không làm mất chữ đã gõ và không làm mất cả trang (FIN-01 mục 6 dòng 19 c; C4)"
    - "Ở mọi biểu mẫu nhập liệu của FIN-02 Release 0: chưa nhập gì thì Hủy hoặc Esc đóng ngay; đã nhập thì hỏi MSG-CHUNG-37 với hai nút \"Ở lại\" và \"Vẫn rời đi\"; \"Ở lại\" giữ nguyên biểu mẫu, \"Vẫn rời đi\" đóng và không lưu; trong lúc đang lưu cũng theo quy tắc này (hộp nào trước story đã khóa thì giữ nguyên), lưu xong khi đang hỏi thì hộp hỏi và biểu mẫu cùng đóng (mục 2.3 dòng 8; FIN-01 mục 6 dòng 19 f, 19 g; C5)"
    - "Hộp xác nhận, kể cả hộp có ô lý do (Mở lại kỳ, Gửi Tổng giám đốc xác nhận): Esc như nút \"Không\", đóng hộp và không hỏi lại dù đã gõ lý do; hộp con mở trên một biểu mẫu thì Esc chỉ đóng hộp trên cùng, biểu mẫu phía dưới còn nguyên dữ liệu; hộp chọn phương án mà mọi nút đều lưu thì Esc không đóng (mục 2.3 dòng 8; FIN-01 mục 6 dòng 19 d, 19 f; C5)"
    - "Đang ở biểu mẫu đã nhập của FIN-02 (hộp thoại hoặc trang Thêm, Sửa loại chứng từ) mà bấm mục menu, đường dẫn Danh mục, liên kết trong trang, Back hoặc Forward thì hệ thống hỏi MSG-CHUNG-37 đúng một lần; \"Ở lại\" giữ nguyên trang, địa chỉ và dữ liệu, không kiểm phiên và không che trang; \"Vẫn rời đi\" sang trang đích và kiểm phiên một lần; F5 và đóng thẻ hiện hộp cảnh báo của trình duyệt; chưa nhập gì thì không hỏi (FIN-01 mục 6 dòng 19 g; C6)"
    - "Không hỏi thừa: sau khi lưu xong rồi chuyển trang (Thêm loại chứng từ sang chi tiết, \"Khai báo quy chế\"), sau khi đã trả lời câu hỏi đăng xuất hoặc chuyển pháp nhân, khi phiên đã hết (về màn hình đăng nhập kèm câu 6a), khi chỉ đổi bộ lọc, trang, dòng chọn trên địa chỉ; màn Vai trò và quyền, hộp Đổi mật khẩu và biểu mẫu bút toán giữ đúng hành vi hiện có (FIN-01 UC 4.1 bước 3 và 6a, UC 4.3 2a, UC 4.11 5a; C6)"
  feasibility:
    verdict: FEASIBLE_WITH_CHANGES
    gaps:
      - "C4: 14 màn hình và 3 trang chi tiết của FIN-02 trả màn lỗi ngay khi query báo lỗi, không xét dữ liệu đang có; account-history ném lỗi làm mất cả trang; chỉ màn Bảng tra MISA và trang loại chứng từ đã giữ dữ liệu cũ nhưng không báo gì"
      - "C4: chưa có khung báo lỗi đọc lại nằm ngoài nội dung trang; ErrorState và ConnectionLostState chỉ dùng thay cả trang"
      - "C5: account-form-dialog (thêm và sửa), parameter-dialog, ceo-option-dialog, policy-choice-dialog đóng thẳng; 16 biểu mẫu còn lại mỗi nơi tự viết đoạn hỏi"
      - "C6: trong FIN-02 chỉ use-policy-year-editor có useBlocker; react-router chỉ hỏi blocker đăng ký sau cùng nên không thể thêm blocker vào từng biểu mẫu; sổ đăng ký use-unsaved-changes chỉ có biểu mẫu năm tài chính, giá trị nháp của năm và trang loại chứng từ ghi vào"
      - "C6: sau khi lưu rồi chuyển trang và sau khi chuyển pháp nhân, biểu mẫu vẫn còn trong sổ đăng ký ở đúng lúc điều hướng, nên một blocker chung sẽ hỏi thừa nếu không có lệnh bỏ đăng ký"
    last_verified: 2026-12-28
```

## Open questions for PO

Không có câu hỏi chặn. Các câu dưới đây đã có lựa chọn mặc định trong plan.md; chủ dự án đổi thì sửa plan trước `/work`.

1. **(non-blocking) Khung báo lỗi đọc lại nằm phía trên trang, phía sau hộp thoại đang mở: có chấp nhận không?**
   Why it matters: mục 6 dòng 17 chỉ nói hiện MSG-CHUNG-35 kèm nút "Tải lại", không nói vị trí khi đang có hộp thoại. Hộp thoại che nền nên người đang nhập chỉ thấy khung báo sau khi đóng hộp.
   Best guess: chấp nhận. Người đang nhập không bị ngắt; bấm Lưu vẫn nhận câu báo của chính lệnh lưu. Lựa chọn khác: hiện thêm thông báo góc màn hình 5 giây (phải dùng câu có sẵn, không có nút "Tải lại").
2. **(non-blocking) Hộp xác nhận có ô lý do đã gõ (Mở lại kỳ, Gửi Tổng giám đốc xác nhận, ô ghi chú ở trang Xác nhận của Tổng giám đốc) mà bấm Back hoặc menu: có hỏi MSG-CHUNG-37 không?**
   Why it matters: mục 2.3 dòng 8 chỉ nói Esc ở hộp xác nhận không hỏi lại; 19 g nói "rời biểu mẫu đã nhập". Hai câu không nói Back ở hộp xác nhận.
   Best guess: không hỏi, vì hộp xác nhận không phải biểu mẫu. Khi hộp này mở trên một biểu mẫu đã nhập thì vẫn hỏi, do biểu mẫu phía dưới. Ô ghi chú ở trang Xác nhận của Tổng giám đốc (FIN-21 UC 4.9) không đổi trong story này.
3. **(đã quyết 28/12/2026) Trong lúc đang lưu có khóa nút Hủy và phím Esc không?**
   Quyết định của session chính: không khóa, vì là đổi hành vi ngoài phạm vi. Hủy, Esc, Back lúc đang lưu theo quy tắc chung (đã nhập thì hỏi). Hộp nào hiện đã khóa thì giữ nguyên.
4. **(đã làm theo mặc định: sửa ở Dialog của mindra-ui, vì bước 0 tái hiện được) Phím Esc bấm nhiều lần liên tiếp: sửa ở thành phần Dialog dùng chung của mindra-ui (mọi phân hệ) hay chỉ ở hook của FIN-02?**
   Why it matters: Chromium chỉ cho trang từ chối đóng hộp một vài lần liên tiếp rồi tự đóng hộp (ghi chú ở `use-hold-escape.ts`). Nếu tái hiện được ở bước 0 của plan thì Esc lần hai trên biểu mẫu đã nhập sẽ đóng hộp mà không hỏi, ở mọi phân hệ.
   Best guess: sửa ở Dialog của mindra-ui (bắt phím Esc ở keydown), vì là lỗi của một thành phần dùng chung (L-010); test của FIN-01, FIN-03, FIN-13 phải qua. Nếu chủ dự án không muốn đụng mindra-ui trong story này thì chỉ bắt phím ở hook của FIN-02 và mở task cho phần còn lại.

Last synced: 2026-12-28
