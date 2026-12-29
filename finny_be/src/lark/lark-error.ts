/** Why Lark did not take a request, and whether sending it again may work. */
export class LarkError extends Error {
  constructor(
    message: string,
    readonly isRetryable: boolean,
    /** The code of Lark's answer, `null` when there was no answer to read. */
    readonly code: number | null = null,
  ) {
    super(message);
    this.name = LarkError.name;
  }
}
