import { filterOptions } from './filters';
import { ITaskContext } from '../context';
import { AbstractLoggingCommand } from './abstractLoggingCommand';

export abstract class AbstractModelCommand extends AbstractLoggingCommand {
  override initialize(ctx: ITaskContext): void {
    super.initialize(ctx);
    this.options.push(...filterOptions(ctx));
    this.setupSettingsFile(ctx);

    for (const key of ['reproducible', 'yolo'] as const) {
      const flag = '--' + key;
      if (ctx[key] && !this.options.some(arg => arg === flag || arg.startsWith(flag + '='))) {
        this.addOption(flag);
      }
    }

    this.setupCommandOptions(ctx, {
      gitRootSearch: '--git-root-search',
      strict: '--strict',
      configFile: '--config-file',
    });
    this.addRepeatedOption('--set-property', ctx.properties);
  }
}
