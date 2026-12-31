import type { ITaskContext } from '../context';
import { repeatedOptions } from './repeatedOptions';

const filters: { key: keyof ITaskContext; flag: string; commands: string[] }[] = [
  { key: 'downloader', flag: '--downloader', commands: ['download'] },
  { key: 'downloaderName', flag: '--downloader-name', commands: ['download'] },
  { key: 'excludeDownloader', flag: '--exclude-downloader', commands: ['download'] },
  { key: 'excludeDownloaderName', flag: '--exclude-downloader-name', commands: ['download'] },
  { key: 'assembler', flag: '--assembler', commands: ['assemble'] },
  { key: 'excludeAssembler', flag: '--exclude-assembler', commands: ['assemble'] },
  { key: 'cataloger', flag: '--cataloger', commands: ['catalog', 'fullRelease', 'release', 'upload'] },
  { key: 'deployer', flag: '--deployer', commands: ['catalog', 'deploy', 'fullRelease', 'release'] },
  { key: 'deployerName', flag: '--deployer-name', commands: ['catalog', 'deploy', 'fullRelease', 'release'] },
  { key: 'excludeCataloger', flag: '--exclude-cataloger', commands: ['catalog', 'fullRelease', 'release', 'upload'] },
  { key: 'excludeDeployer', flag: '--exclude-deployer', commands: ['catalog', 'deploy', 'fullRelease', 'release'] },
  {
    key: 'excludeDeployerName',
    flag: '--exclude-deployer-name',
    commands: ['catalog', 'deploy', 'fullRelease', 'release'],
  },
  { key: 'uploader', flag: '--uploader', commands: ['fullRelease', 'release', 'upload'] },
  { key: 'uploaderName', flag: '--uploader-name', commands: ['fullRelease', 'release', 'upload'] },
  { key: 'excludeUploader', flag: '--exclude-uploader', commands: ['fullRelease', 'release', 'upload'] },
  { key: 'excludeUploaderName', flag: '--exclude-uploader-name', commands: ['fullRelease', 'release', 'upload'] },
  { key: 'announcer', flag: '--announcer', commands: ['announce', 'fullRelease'] },
  { key: 'excludeAnnouncer', flag: '--exclude-announcer', commands: ['announce', 'fullRelease'] },
];

export function filterOptions(ctx: ITaskContext): string[] {
  const args: string[] = [];
  for (const { key, flag, commands } of filters) {
    if (!commands.includes(ctx.command)) continue;
    const value = ctx[key];
    if (typeof value === 'string') args.push(...repeatedOptions(flag, value));
  }
  return args;
}
