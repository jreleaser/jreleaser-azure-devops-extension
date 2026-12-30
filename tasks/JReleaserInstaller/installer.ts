import * as toolLib from 'azure-pipelines-tool-lib/tool';
import * as tl from 'azure-pipelines-task-lib/task';
import * as fs from 'node:fs';
import * as path from 'path';

import {
  getLatestVersion,
  getJReleaserRelease,
  downloadJReleaserRelease,
  verifyJReleaserReleaseChecksum,
  unzipJReleaserRelease,
  resolveArchive,
} from './utils';

const TOOL_NAME = 'jreleaser';

async function run() {
  const input = tl.getInput('version', true).trim();
  const archive = resolveArchive(input === 'latest' ? await getLatestVersion() : input, true);
  const { version, platform, name } = archive;
  const cache = toolLib.findLocalTool(TOOL_NAME, version, platform);
  let toolFilePath = cache && path.join(cache, name);
  const cached = toolFilePath && fs.statSync(toolFilePath, { throwIfNoEntry: false });
  if (cached && cached.isFile() && cached.size > 0) {
    console.log(`JReleaser ${version} was found in the local cache`);
    try {
      await install(toolFilePath);
      return;
    } catch {
      console.log('Cached JReleaser archive failed extraction or verification. Downloading a fresh copy.');
    }
  } else {
    if (cache) console.log(`Ignoring incomplete JReleaser ${version} cache for ${platform}`);
  }
  const release = await getJReleaserRelease(archive);
  console.log(`Downloading JReleaser ${name}`);
  console.log(`Release URL: ${release.releaseUrl}`);
  console.log(`Checksum URL: ${release.checksumUrl}`);
  const downloadFile = await downloadJReleaserRelease(release);
  console.log(`JReleaser ${version} was downloaded to ${downloadFile}`);
  await verifyJReleaserReleaseChecksum(release, downloadFile);
  toolFilePath = path.join(await toolLib.cacheFile(downloadFile, name, TOOL_NAME, version, platform), name);
  await install(toolFilePath);
}

async function install(toolFilePath: string) {
  const unzipPath: string = await unzipJReleaserRelease(toolFilePath);
  const binDirectory = path.join(unzipPath, path.basename(toolFilePath), 'bin');
  await verifyJReleaser(binDirectory);
  toolLib.prependPath(binDirectory);
}

async function verifyJReleaser(binDirectory: string) {
  console.log('Verifying JReleaser installation');
  const jreleaserPath = tl.which(path.join(binDirectory, 'jreleaser'), true);
  const jreleaser = tl.tool(jreleaserPath);
  jreleaser.arg('--version');
  return jreleaser.exec();
}

run().catch(error => {
  tl.setResult(tl.TaskResult.Failed, error);
});
