import * as fs from 'node:fs';
import * as path from 'node:path';
import { getProperties } from 'properties-file';
import { CommandResponse, CommandStatus } from './commands';
import { ITaskContext } from './context';
import { getDirectoryProperty, getSeparateDirectoryValue, resolveBaseDirectory } from './baseDirectory';
import { ILogger } from './logger';

const COMMANDS_WITHOUT_REPORT = new Set(['custom', 'env', 'init', 'jsonSchema', 'templateGenerate']);
const SECRET_KEY_TOKENS = ['token', 'password', 'secret', 'key', 'passphrase', 'credential'];
const DEFAULT_OUTPUT_VARIABLE_PREFIX = 'JRELEASER_';

type OutputPropertiesContext = Pick<
  ITaskContext,
  'command' | 'arguments' | 'baseDirectory' | 'exportOutputProperties' | 'setVariable'
>;

function getOutputDirectory(args: string[]): string {
  const directory =
    getDirectoryProperty(args, 'jreleaser.output.directory')?.value ?? process.env.JRELEASER_OUTPUT_DIRECTORY;
  if (directory?.trim()) return directory;

  for (const [index, arg] of args.entries()) {
    if (arg === '--output-directory' || arg === '-od') {
      return getSeparateDirectoryValue(args, index);
    }
    if (arg.startsWith('--output-directory=') || arg.startsWith('-od=')) {
      return arg.slice(arg.indexOf('=') + 1);
    }
  }
  return 'out';
}

function readOutputFile(file: string) {
  const stat = fs.statSync(file, { bigint: true, throwIfNoEntry: false });
  if (!stat) return undefined;
  if (!stat.isFile()) throw new Error(`Expected a regular file at ${file}`);
  return { stat, contents: fs.readFileSync(file) };
}

export function prepareOutputPropertiesExport(
  ctx: OutputPropertiesContext,
  logger: ILogger,
): ((response: CommandResponse) => void) | undefined {
  if (!ctx.exportOutputProperties) return;
  if (COMMANDS_WITHOUT_REPORT.has(ctx.command)) {
    logger.warning(`exportOutputProperties is not supported for the ${ctx.command} command`);
    return;
  }

  let file: string;
  let before: ReturnType<typeof readOutputFile>;
  try {
    const { args, baseDirectory } = resolveBaseDirectory(ctx);
    file = path.resolve(baseDirectory, getOutputDirectory(args), 'jreleaser', 'output.properties');
    before = readOutputFile(file);
  } catch (error) {
    logger.warning(`Failed to inspect JReleaser output properties before execution: ${error.message}`);
    return;
  }

  return response => {
    if (response.status !== CommandStatus.Success) return;

    let properties: Array<[string, string]>;
    try {
      const after = readOutputFile(file);
      if (!after) {
        logger.warning(`JReleaser output properties file was not found: ${file}`);
        return;
      }
      // A rerun can write identical values, and distinct writes can share a timestamp.
      if (
        before &&
        before.stat.dev === after.stat.dev &&
        before.stat.ino === after.stat.ino &&
        before.stat.mtimeNs === after.stat.mtimeNs &&
        before.contents.equals(after.contents)
      ) {
        logger.warning(`JReleaser did not update ${file}. Skipping output variables.`);
        return;
      }
      // JReleaser writes Properties.store(OutputStream), which uses ISO-8859-1 and Unicode escapes.
      properties = Object.entries(getProperties(after.contents.toString('latin1')));
    } catch (error) {
      logger.warning(`Failed to read JReleaser output properties: ${error.message}`);
      return;
    }
    exportVariables(properties, ctx, logger);
  };
}

function exportVariables(properties: Array<[string, string]>, ctx: OutputPropertiesContext, logger: ILogger): void {
  const exportedNames: string[] = [];
  const exportedNameToKey = new Map<string, string>();
  for (const [key, value] of properties) {
    if (key === '') continue;
    if (isSecretLikePropertyKey(key)) {
      logger.warning(`Skipping JReleaser output property '${key}' because the key looks secret-like`);
      continue;
    }

    const variableName = normalizeOutputVariableName(key);
    if (variableName === '') {
      logger.warning(`Skipping JReleaser output property '${key}' because it does not produce a valid variable name`);
      continue;
    }

    const existingKey = exportedNameToKey.get(variableName);
    if (existingKey) {
      logger.warning(
        `Skipping JReleaser output property '${key}' because it normalizes to '${variableName}', already used by '${existingKey}'`,
      );
      continue;
    }

    ctx.setVariable(variableName, value, false, true);
    exportedNameToKey.set(variableName, key);
    exportedNames.push(variableName);
  }

  if (exportedNames.length > 0) {
    logger.debug(`Exported JReleaser output variables: ${exportedNames.join(', ')}`);
  }
}

function normalizeOutputVariableName(key: string, prefix = DEFAULT_OUTPUT_VARIABLE_PREFIX): string {
  const normalizedKey = key
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_')
    .toUpperCase();

  return normalizedKey === '' ? '' : `${prefix}${normalizedKey}`;
}

function isSecretLikePropertyKey(key: string): boolean {
  const lowerKey = key.toLowerCase();
  return SECRET_KEY_TOKENS.some(token => lowerKey.includes(token));
}
