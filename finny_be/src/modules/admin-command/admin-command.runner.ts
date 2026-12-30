import { IAdminCommandArguments, readAdminCommandArguments } from './admin-command.input';
import { AdminCommandStop, composeAdminCommandReport } from './admin-command.report';
import { AdminCommandService } from './admin-command.service';

/** What the command needs of the Nest application it runs in. */
export interface ICommandApplication {
  get(service: typeof AdminCommandService): AdminCommandService;
  close(): Promise<void>;
}

/** Prints to the terminal of whoever runs the command, which is not a log. */
const print = (text: string): void => {
  process.stdout.write(`${text}\n`);
};

const complain = (text: string): void => {
  process.stderr.write(`${text}\n`);
};

const explain = (error: unknown): void => {
  complain(error instanceof AdminCommandStop ? error.message : String(error));
};

/** The run is over by now: a failure here says nothing of what was saved, so it is only told. */
const close = async (app: ICommandApplication): Promise<void> => {
  try {
    await app.close();
  } catch (error) {
    complain(`The run above is finished, but its process did not close cleanly: ${String(error)}`);
  }
};

const runIn = async (app: ICommandApplication, typed: IAdminCommandArguments): Promise<number> => {
  try {
    const report = composeAdminCommandReport(await app.get(AdminCommandService).run(typed));
    report.lines.forEach(print);
    return report.exitCode;
  } catch (error) {
    explain(error);
    return 1;
  } finally {
    await close(app);
  }
};

/** One run, from what was typed to the exit code: 1 when it stopped or failed before saving. */
export const runAdminCommand = async (
  argv: string[],
  open: () => Promise<ICommandApplication>,
): Promise<number> => {
  let typed: IAdminCommandArguments;
  let app: ICommandApplication;
  try {
    typed = readAdminCommandArguments(argv);
    app = await open();
  } catch (error) {
    explain(error);
    return 1;
  }
  return runIn(app, typed);
};
