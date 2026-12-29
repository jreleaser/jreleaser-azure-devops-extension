import { getProperties } from 'properties-file';
import { CommandResponse, CommandStatus } from '../commands';
import { ITaskContext } from '../context';
import type { DirectoryContext } from '../directories';
import { ILogger } from '../logger';
import { exportVariables } from '../outputProperties';
import { reportDirectory, watchReport, canSummarizeProperties } from './reportReader';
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

type ReportContext = DirectoryContext & Pick<ITaskContext, 'exportOutputProperties' | 'setVariable' | 'publishSummary'>;

export function prepareExecutionReport(
  ctx: ReportContext,
  options: readonly string[],
  logger: ILogger,
  upload: (file: string) => void,
) {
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
  const allowSummary = summary && canSummarizeProperties(root, logger);
  if (!allowSummary && !exportOutputProperties) return;
  const properties = watchReport(root, 'output.properties', logger);
  const checksums =
    allowSummary && command !== 'changelog' ? watchReport(root, 'checksums/checksums_sha256.txt', logger) : undefined;
  const changelog =
    allowSummary && ['release', 'fullRelease', 'changelog'].includes(command)
      ? watchReport(root, 'release/CHANGELOG.md', logger)
      : undefined;

  return (response: CommandResponse) => {
    if (response.status !== CommandStatus.Success) return;
    const publish = allowSummary && canSummarizeProperties(root, logger);
    if (!publish && !exportOutputProperties) return;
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
    if (!publish) return;

    try {
      const dryRun = options.some(arg => /^--dry-run(=true)?$/.test(arg));
      publishSummary(
        { command, dryRun, values, checksums: checksums?.()?.toString(), changelog: changelog?.()?.toString() },
        upload,
      );
    } catch {
      logger.warning('Could not publish the JReleaser pipeline summary.');
    }
  };
}
