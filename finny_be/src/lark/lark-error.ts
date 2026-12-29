/**
 * How a request to Lark failed, by what the caller can do about it:
 * - `refused`: Lark answered that this request is wrong; the same request fails the same way.
 * - `credentials`: Lark does not accept the app id and its secret.
 * - `permission`: the app lacks a permission the request needs.
 * - `not_configured`: the app id and its secret are not set.
 * - `unreachable`: the request certainly did nothing (no connection, or Lark said "not now").
 * - `silent`: the request left and no usable answer came back: Lark may have done it.
 */
export const ELarkFailure = {
  Refused: 'refused',
  Credentials: 'credentials',
  Permission: 'permission',
  NotConfigured: 'not_configured',
  Unreachable: 'unreachable',
  Silent: 'silent',
} as const;

export type TLarkFailure = (typeof ELarkFailure)[keyof typeof ELarkFailure];

/** Why Lark did not do what was asked. */
export class LarkError extends Error {
  constructor(
    message: string,
    readonly kind: TLarkFailure,
    /** The code of Lark's answer, `null` when there was no answer to read. */
    readonly code: number | null = null,
  ) {
    super(message);
    this.name = LarkError.name;
  }

  /** Whether the same request may pass later without anything being put right. */
  get isRetryable(): boolean {
    return this.kind === ELarkFailure.Unreachable || this.kind === ELarkFailure.Silent;
  }
}
