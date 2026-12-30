import { ITaskContext } from '../context';
import { AbstractPlatformAwareModelCommand } from './abstractPlatformAwareModelCommand';

export abstract class AbstractPackagerModelCommand extends AbstractPlatformAwareModelCommand {
  override initialize(ctx: ITaskContext): void {
    super.initialize(ctx);
    this.addRepeatedOption('--distribution', ctx.distribution);
    this.addRepeatedOption('--packager', ctx.packager);
    this.addRepeatedOption('--exclude-distribution', ctx.excludeDistribution);
    this.addRepeatedOption('--exclude-packager', ctx.excludePackager);
  }
}
