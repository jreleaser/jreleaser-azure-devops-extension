import * as fs from 'node:fs';
import * as path from 'node:path';
import { getDirectoryProperty, getSeparateDirectoryValue, resolveBaseDirectory } from '../baseDirectory';
import { ITaskContext } from '../context';
import { ILogger } from '../logger';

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

export function reportDirectory(ctx: Pick<ITaskContext, 'command' | 'arguments' | 'baseDirectory'>) {
  const { args, baseDirectory } = resolveBaseDirectory(ctx);
  return path.resolve(baseDirectory, getOutputDirectory(args), 'jreleaser');
}

function snapshot(root: string, relative: string) {
  const file = path.join(root, relative);
  const stat = fs.lstatSync(file, { bigint: true, throwIfNoEntry: false });
  if (!stat) return;
  if (!stat.isFile() || fs.realpathSync(file) !== path.join(fs.realpathSync(root), relative)) {
    throw new Error('Unexpected report path');
  }
  if (relative !== 'output.properties' && stat.size > 4 * 1024 * 1024) throw new Error('Oversized report');
  return { stat, contents: fs.readFileSync(file) };
}

// Compare each file separately. A fresh output.properties does not imply fresh checksums or notes.
export function watchReport(root: string, relative: string, logger: ILogger, required = false) {
  try {
    const before = snapshot(root, relative);
    return (): Buffer | undefined => {
      try {
        const after = snapshot(root, relative);
        if (!after) {
          if (required) logger.warning(`JReleaser did not produce ${relative}.`);
          return;
        }
        if (
          before &&
          before.stat.dev === after.stat.dev &&
          before.stat.ino === after.stat.ino &&
          before.stat.mtimeNs === after.stat.mtimeNs &&
          before.contents.equals(after.contents)
        ) {
          if (required) logger.warning(`JReleaser did not update ${relative}. Skipping report.`);
          return;
        }
        return after.contents;
      } catch {
        logger.warning(`Could not read ${relative}. Skipping this file.`);
      }
    };
  } catch {
    logger.warning(`Could not inspect ${relative} before execution. Skipping this file.`);
    return () => undefined;
  }
}
