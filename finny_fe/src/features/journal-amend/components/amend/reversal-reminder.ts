/** The `location.state` of "Sửa bút toán" opened by "Vẫn sửa": its question is answered (1d). */
export const REVERSAL_REMINDED_STATE = { isReversalReminded: true } as const;

export const isReversalReminded = (state: unknown): boolean =>
  typeof state === 'object' &&
  state !== null &&
  'isReversalReminded' in state &&
  state.isReversalReminded === true;
