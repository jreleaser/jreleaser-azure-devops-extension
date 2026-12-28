import * as fs from 'node:fs';
import * as path from 'node:path';
import { CommandResponse, CommandStatus } from '.';
import * as toolrunner from 'azure-pipelines-task-lib/toolrunner';
import { ITaskContext } from '../context';
import { AbstractPlatformAwareModelCommand } from './abstractPlatformAwareModelCommand';

export class JReleaserTemplateEval extends AbstractPlatformAwareModelCommand {
  constructor(toolrunner: toolrunner.ToolRunner) {
    super(toolrunner);
  }

  protected override getArguments(ctx: ITaskContext): string[] {
    const args = super.getArguments(ctx);
    if (this.baseDirectory === process.cwd()) return args;

    // Preserve Picocli's interpretation of @files before switching the child cwd.
    return args.map(arg => {
      if (!arg.startsWith('@') || arg === '@' || arg.startsWith('@@')) return arg;
      const file = arg.slice(1);
      if (path.isAbsolute(file)) return arg;
      try {
        fs.accessSync(file, fs.constants.R_OK);
      } catch {
        // Escape a literal so a file with the same name in the child cwd cannot expand it.
        return `@${arg}`;
      }
      return `@${path.resolve(file)}`;
    });
  }

  protected setup(ctx: ITaskContext): void {
    this.setCommand(['template', 'eval']);
    switch (ctx.templateEvalType) {
      case 'announce':
        this.addOption('--announce');
        break;
      case 'assembly':
        this.addOption('--assembly');
        break;
      case 'changelog':
        this.addOption('--changelog');
        break;
      case 'download':
        this.addOption('--download');
        break;
    }

    switch (ctx.templateInputType) {
      case 'file':
        this.addOption('--input-file');
        this.addOption(ctx.templateEvalInput);
        break;
      case 'directory':
        this.addOption('--input-directory');
        this.addOption(ctx.templateEvalInput);
        break;
    }

    if (ctx.templateEvalTargetDirectory) {
      this.addOption('--target-directory');
      this.addOption(ctx.templateEvalTargetDirectory);
    }

    if (ctx.templateEvalOverwrite) {
      this.addOption('--overwrite');
    }
  }

  exec(): Promise<CommandResponse> {
    // JReleaser relativizes the target against basedir, then writes it relative to the process cwd.
    const runnerResult = this.runWithBaseDirectory(this.baseDirectory);
    if (runnerResult.code === 0) {
      return Promise.resolve(new CommandResponse(CommandStatus.Success, 'JReleaser template eval successfully'));
    } else {
      return Promise.reject(
        new CommandResponse(CommandStatus.Failed, `Failed to initialize JReleaser. Exit code: ${runnerResult.code}`),
      );
    }
  }
}
