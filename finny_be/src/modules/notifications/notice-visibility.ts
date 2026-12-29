/**
 * Kinds whose title and text only someone who may resolve the differences may see (FIN-13: a
 * balance reconciliation with differences). The notice to an administrator about a failed one
 * says "Một thông báo", and "Thông báo đã gửi" shows the notice only to who holds "Xác nhận
 * chênh lệch" at its company. A module adds its kind here when it moves that notice to Lark.
 */
export const KINDS_SHOWN_TO_RESOLVERS_ONLY: ReadonlySet<string> = new Set();
