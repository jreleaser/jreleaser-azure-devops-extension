import { getProperties } from 'properties-file';
import { CommandResponse, CommandStatus } from '../commands';
import { parseArgumentLine } from '../commands/abstractCommand';
import { ITaskContext } from '../context';
import { ILogger } from '../logger';
import { exportVariables } from '../outputProperties';
import { reportDirectory, watchReport } from './reportReader';
import { publishSummary } from './summary';

const WITHOUT_REPORT = new Set(['custom', 'env', 'init', 'jsonSchema', 'templateGenerate']);
const WITH_SUMMARY = new Set([
  'release',
  'fullRelease',
  'changelog',
  'checksum',
  'assemble',
  'package',
  'publish',
  'deploy',
  'sign',
  'upload',
]);

type ReportContext = Pick<
  ITaskContext,
  'command' | 'arguments' | 'baseDirectory' | 'exportOutputProperties' | 'setVariable' | 'publishSummary'
> & { dryRun?: boolean };

export function prepareExecutionReport(ctx: ReportContext, logger: ILogger, upload: (file: string) => void) {
  const { command, exportOutputProperties, publishSummary: requested } = ctx;
  if (!exportOutputProperties && !requested) return;
  if (exportOutputProperties && WITHOUT_REPORT.has(command)) {
    logger.warning(`exportOutputProperties is not supported for the ${command} command`);
  }
  const summary = requested && WITH_SUMMARY.has(command);
  if (requested && !summary) logger.warning(`publishSummary is not supported for the ${command} command`);
  if (WITHOUT_REPORT.has(command) || (!summary && !exportOutputProperties)) return;

  let root: string;
  try {
    root = reportDirectory(ctx);
  } catch {
    logger.warning('Could not resolve the JReleaser output.properties directory.');
    return;
  }
  const properties = watchReport(root, 'output.properties', logger, true);
  const checksums =
    summary && command !== 'changelog' ? watchReport(root, 'checksums/checksums_sha256.txt', logger) : undefined;
  const changelog =
    summary && ['release', 'fullRelease', 'changelog'].includes(command)
      ? watchReport(root, 'release/CHANGELOG.md', logger)
      : undefined;

  return (response: CommandResponse) => {
    if (response.status !== CommandStatus.Success) return;
    const bytes = properties();
    if (!bytes) return;
    let values: Record<string, string>;
    try {
      // JReleaser writes Properties.store(OutputStream) with ISO-8859-1 and Unicode escapes.
      values = getProperties(bytes.toString('latin1'));
    } catch {
      logger.warning('Could not parse JReleaser output.properties. Skipping report.');
      return;
    }
    if (exportOutputProperties) exportVariables(Object.entries(values), ctx, logger);
    if (!summary) return;

    try {
      const dryRun =
        !!ctx.dryRun || parseArgumentLine(ctx.arguments || '').some(arg => /^--dry-run(=true)?$/.test(arg));
      publishSummary(
        { command, dryRun, values, checksums: checksums?.()?.toString(), changelog: changelog?.()?.toString() },
        upload,
      );
    } catch {
      logger.warning('Could not publish the JReleaser pipeline summary.');
    }
  };
}
