import { execFileSync } from 'node:child_process';
import { releaseVersion } from './release-version';

const releasesUrl = 'https://api.github.com/repos/jreleaser/jreleaser-azure-devops-extension/releases';

interface Release {
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
}

function olderThan(version: string, current: string) {
  const parts = version.split('.').map(BigInt);
  const target = current.split('.').map(BigInt);
  const index = parts.findIndex((part, i) => part !== target[i]);
  return index !== -1 && parts[index] < target[index];
}

export async function previousRelease(tag: string, ancestors: Set<string>, request = fetch) {
  const current = releaseVersion(tag);
  if (!current) throw new Error(`Invalid release tag: ${tag}`);

  // GitHub's release list is not guaranteed to be sorted by publication time.
  let latest: { tag: string; published: number } | undefined;
  for (let page = 1; ; page++) {
    const response = await request(`${releasesUrl}?per_page=100&page=${page}`, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(`GitHub release lookup failed (HTTP ${response.status})`);
    const releases: Release[] = await response.json();
    if (!Array.isArray(releases)) throw new Error('Expected a GitHub release list');
    for (const release of releases) {
      const name = release.tag_name;
      if (release.draft || release.prerelease || !release.published_at || !ancestors.has(name)) continue;
      const version = releaseVersion(name);
      if (!version || !olderThan(version, current)) continue;
      const published = Date.parse(release.published_at);
      if (!Number.isFinite(published)) throw new Error(`Invalid publication date for ${name}`);
      if (!latest || published > latest.published) latest = { tag: name, published };
    }
    if (releases.length < 100) break;
  }
  if (!latest) throw new Error(`No earlier published GitHub release found in the history of ${tag}`);
  return latest.tag;
}

if (require.main === module) {
  const gitTags = (...args: string[]) =>
    execFileSync('git', ['tag', ...args], { encoding: 'utf8' })
      .trim()
      .split('\n');
  const ancestors = new Set(gitTags('--merged', 'HEAD'));
  for (const tag of gitTags('--points-at', 'HEAD')) ancestors.delete(tag);
  previousRelease(process.argv[2], ancestors).then(tag => console.log(tag));
}
