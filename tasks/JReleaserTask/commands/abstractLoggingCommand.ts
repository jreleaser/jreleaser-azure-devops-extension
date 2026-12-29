import { resolveBaseDirectory } from '../baseDirectory';
import { getGithubToken } from '../githubConnection';
import { ITaskContext } from '../context';
import { AbstractCommand } from './abstractCommand';

export abstract class AbstractLoggingCommand extends AbstractCommand {
  protected baseDirectory: string;
  private useBaseDirectoryEnv: boolean;
  private githubConnection?: string;

  protected runWithBaseDirectory(cwd?: string) {
    this.setupToolRunnerArguments(this.toolrunner);
    // Hooks inherit the CLI environment. Keep the parent task's environment unchanged.
    const env = { ...process.env };
    if (this.useBaseDirectoryEnv) env.JRELEASER_BASEDIR = this.baseDirectory;
    if (this.githubConnection) env.JRELEASER_GITHUB_TOKEN = getGithubToken(this.githubConnection);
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
    this.githubConnection = ctx.githubConnection;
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
