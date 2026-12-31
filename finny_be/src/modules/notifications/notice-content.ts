/**
 * What a notice says, whichever service carries it. `alert`, when set, is a line put first and
 * marked apart (FIN-03 QT-13.7 b); how it is marked is up to the channel.
 */
export interface INoticeContent {
  subject: string;
  text: string;
  alert?: string;
}
