import fs from 'node:fs';
import path from 'node:path';

export const tasks = ['JReleaserInstaller', 'JReleaserTask'];
export interface TaskVersion {
  Major: string | number;
  Minor: string | number;
  Patch: string | number;
}

const pattern = new RegExp(fs.readFileSync(path.join(__dirname, '../release-tag.pattern'), 'utf8').trim());

export function releaseVersion(tag: string): string | undefined {
  return pattern.test(tag) ? tag.replace(/^v/, '') : undefined;
}
