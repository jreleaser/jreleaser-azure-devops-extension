import { CommandResponse, CommandStatus } from '.';
import * as toolrunner from 'azure-pipelines-task-lib/toolrunner';
import { ITaskContext } from '../context';
import { AbstractPlatformAwareModelCommand } from './abstractPlatformAwareModelCommand';

export class JReleaserAssemble extends AbstractPlatformAwareModelCommand {
  constructor(toolrunner: toolrunner.ToolRunner) {
    super(toolrunner);
  }

  protected setup(ctx: ITaskContext): void {
    this.setCommand('assemble');
    this.addRepeatedOption('--distribution', ctx.distribution);
    this.addRepeatedOption('--exclude-distribution', ctx.excludeDistribution);
  }

  exec(): Promise<CommandResponse> {
    const runnerResult = this.runWithBaseDirectory();
    if (runnerResult.code === 0) {
      return Promise.resolve(new CommandResponse(CommandStatus.Success, 'JReleaser assembled successfully'));
    } else {
      return Promise.reject(
        new CommandResponse(CommandStatus.Failed, `Failed to assemble JReleaser. Exit code: ${runnerResult.code}`),
      );
    }
  }
}
