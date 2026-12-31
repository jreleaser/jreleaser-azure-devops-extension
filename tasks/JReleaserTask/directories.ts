import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseArgumentLine } from './commands/abstractCommand';
import { ITaskContext } from './context';

export type DirectoryContext = Pick<ITaskContext, 'command' | 'arguments' | 'baseDirectory' | 'outputDirectory'>;

const CONFIG_FILE_COMMANDS = new Set([
  'announce',
  'assemble',
  'catalog',
  'changelog',
  'checksum',
  'config',
  'deploy',
  'download',
  'fullRelease',
  'package',
  'prepare',
  'publish',
  'release',
  'sign',
  'templateEval',
  'upload',
]);

function getSeparateDirectoryValue(args: string[], optionIndex: number) {
  // Picocli unescapes @@ only at the start of a separate argument.
  const value = args[optionIndex + 1];
  return value?.startsWith('@@') ? value.slice(1) : value;
}

function getDirectoryProperty(args: string[], key: 'jreleaser.basedir' | 'jreleaser.output.directory') {
  // JReleaser applies -D assignments in order. A final blank value restores the environment default.
  let match: { index: number; value: string } | undefined;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (!arg.startsWith('-D')) continue;
    const property = arg === '-D' ? args[++i] : arg.replace(/^-D=?/, '');
    if (property === key) match = undefined;
    else if (property?.startsWith(`${key}=`)) match = { index: i, value: property.slice(key.length + 1) };
  }
  return match?.value.trim() ? match : undefined;
}

function resolveBaseDirectory(ctx: DirectoryContext) {
  const args = parseArgumentLine(ctx.arguments || '');
  const command = ctx.command;
  const usesConfig = CONFIG_FILE_COMMANDS.has(command);
  if (!usesConfig && command !== 'init' && command !== 'templateGenerate') {
    return { args, baseDirectory: process.cwd() };
  }

  // template eval also uses this directory as its cwd, which resolves symlinks.
  const resolvePath = command === 'templateEval' ? fs.realpathSync : path.resolve;

  // JReleaser's Git root search needs an absolute starting directory.
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const separate = arg === '--basedir' || arg === '-b';
    let value: string;
    if (separate) {
      value = getSeparateDirectoryValue(args, i);
    } else if (arg.startsWith('--basedir=')) {
      value = arg.slice('--basedir='.length);
    } else if (arg.startsWith('-b')) {
      value = arg.slice(arg.startsWith('-b=') ? 3 : 2);
    } else {
      continue;
    }
    if (!value?.trim() || (separate && value.startsWith('-'))) {
      throw new Error('The --basedir/-b argument must include a non-empty value.');
    }
    const baseDirectory = resolvePath(value);
    args.splice(i, separate ? 2 : 1, '--basedir', baseDirectory);
    return { args, baseDirectory, useBaseDirectoryEnv: true };
  }

  // init, template generate and release --auto-config only honor an explicit base directory.
  const autoConfig = command === 'release' && (args.includes('--auto-config') || args.includes('--auto-config=true'));
  const useModelDefaults = usesConfig && !autoConfig;
  const input = ctx.baseDirectory?.trim();
  const property = useModelDefaults && !input ? getDirectoryProperty(args, 'jreleaser.basedir') : undefined;
  const env = useModelDefaults ? process.env.JRELEASER_BASEDIR?.trim() : undefined;
  const baseDirectory = resolvePath(input || property?.value || env || process.cwd());

  // For template eval the CLI base must match the child process's working directory.
  if (input || command === 'templateEval') {
    args.push('--basedir', baseDirectory);
  } else if (property && !path.isAbsolute(property.value)) {
    // Keep -D below CLI options, including --basedir in @files and combined short options.
    const { index, value } = property;
    args[index] = args[index].slice(0, -value.length) + baseDirectory;
  }
  return { args, baseDirectory, useBaseDirectoryEnv: useModelDefaults || !!input };
}

function outputArgument(args: string[]) {
  for (const [index, arg] of args.entries()) {
    if (arg === '--output-directory' || arg === '-od') {
      return getSeparateDirectoryValue(args, index);
    }
    if (arg.startsWith('--output-directory=') || arg.startsWith('-od=')) {
      return arg.slice(arg.indexOf('=') + 1);
    }
  }
}

export function resolveDirectories(ctx: DirectoryContext) {
  const base = resolveBaseDirectory(ctx);
  const { args } = base;
  const argument = outputArgument(args);
  const input =
    ctx.command === 'init' || CONFIG_FILE_COMMANDS.has(ctx.command) ? ctx.outputDirectory?.trim() : undefined;
  if (input && argument === undefined) {
    // An attached value keeps a leading @ literal and lets the CLI resolve relative paths against basedir.
    args.push(`--output-directory=${input}`);
  }

  // JReleaser resolves system properties and environment variables before the CLI option.
  const override =
    getDirectoryProperty(args, 'jreleaser.output.directory')?.value ?? process.env.JRELEASER_OUTPUT_DIRECTORY;
  const outputDirectory = override?.trim() ? override : argument ?? (input || 'out');
  return { ...base, outputDirectory };
}
