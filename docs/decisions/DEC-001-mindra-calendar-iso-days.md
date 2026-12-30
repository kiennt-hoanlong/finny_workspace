# DEC-001 Ngày trong Calendar và Date Input của mindra-ui là chuỗi ISO, tính theo UTC

- Status: accepted
- Date: 2026-12-08
- Story: [US-006-ocean-ready-for-dev](../features/design-system/US-006-ocean-ready-for-dev/US-006-ocean-ready-for-dev.md)

## Bối cảnh

Calendar và Date Input (US-006) cần cộng trừ ngày, tuần, tháng, năm và so sánh min/max. Nếu dùng `Date` theo giờ
máy, một ngày có thể bị lệch khi qua nửa đêm hoặc đổi giờ mùa hè, và cùng một giá trị có thể hiện khác nhau trên hai
máy ở hai múi giờ. Chứng từ kế toán chỉ cần ngày, không cần giờ.

## Quyết định

- Giá trị ngày trong props và callback là chuỗi ISO `YYYY-MM-DD` (`value`, `min`, `max`, `onValueChange`).
- Mọi phép tính ngày trong `components/calendar/calendar-month.ts` dùng `Date.UTC`, nên không phụ thuộc múi giờ.
- So sánh min/max bằng so sánh chuỗi ISO.
- "Hôm nay" (`getVnTodayIso`, export công khai) là ngày theo giờ Việt Nam, dù máy đặt múi giờ nào. Sửa ngày
  2026-12-30 (TASK-1573, FIN-01 mục 6 dòng 1); trước đó là `getTodayIso`, theo giờ của máy.

## Hệ quả

- Backend nhận và trả ngày dạng `YYYY-MM-DD`, không kèm giờ hay múi giờ.
- Hai người ở hai múi giờ thấy cùng một "hôm nay".
- `getVnTodayIso` là API công khai mới của mindra-ui; đổi chữ ký của nó là breaking change.
