/** Password length the API accepts. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

/** Returned by login, register and refresh. */
export interface ITokenPair {
  accessToken: string;
  refreshToken: string;
}
