import { resolveBaseDirectory } from '../baseDirectory';
import { ITaskContext } from '../context';
import { AbstractCommand } from './abstractCommand';

export abstract class AbstractLoggingCommand extends AbstractCommand {
  protected baseDirectory: string;
  private useBaseDirectoryEnv: boolean;

  protected runWithBaseDirectory(cwd?: string) {
    this.setupToolRunnerArguments(this.toolrunner);
    // Hooks inherit the CLI environment. Keep the parent task's environment unchanged.
    const env = this.useBaseDirectoryEnv ? { ...process.env, JRELEASER_BASEDIR: this.baseDirectory } : process.env;
    return this.toolrunner.execSync({ cwd, env });
  }

  protected override getArguments(ctx: ITaskContext): string[] {
    const { args, baseDirectory, useBaseDirectoryEnv = false } = resolveBaseDirectory(ctx);
    this.baseDirectory = baseDirectory;
    this.useBaseDirectoryEnv = useBaseDirectoryEnv;
    return args;
  }

  override initialize(ctx: ITaskContext): void {
    super.initialize(ctx);
    this.setupLogOption(ctx);
  }

  private setupLogOption(ctx: ITaskContext): void {
    switch (ctx.logLevel) {
      case 'debug':
        this.addOption('--debug');
        break;
      case 'info':
        this.addOption('--info');
        break;
      case 'warn':
        this.addOption('--warn');
        break;
      case 'quiet':
        this.addOption('--quiet');
        break;
    }
  }
}
