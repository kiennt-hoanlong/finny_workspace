/** What an update mutation takes: the record to change and the fields that change. */
export interface IUpdateVariables<TInput> {
  id: string;
  input: TInput;
}
