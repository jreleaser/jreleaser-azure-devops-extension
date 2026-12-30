import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { setImmediate } from 'node:timers/promises';
import type { TaskLibAnswers } from 'azure-pipelines-task-lib/mock-answer';
import { TaskMockRunner } from 'azure-pipelines-task-lib/mock-run';

const taskRunner = new TaskMockRunner(path.join(__dirname, '../../installer.js'));
const tempDirectory = process.env.AGENT_TEMPDIRECTORY;
assert.ok(tempDirectory);
const callOrder: string[] = [];
const scenario = process.argv[2];
const hit = scenario === 'hit' || scenario === 'latest';
const cache = path.join(tempDirectory, 'cache');
const releaseName = 'jreleaser-standalone-1.7.0-linux-x86_64';
const archivePath = path.join(tempDirectory, releaseName + '.zip');
const extractedDirectory = path.join(tempDirectory, 'extracted');
const installedBin = path.join(extractedDirectory, releaseName, 'bin');
const installedExecutable = path.join(installedBin, 'jreleaser');

const corrupt = scenario === 'corrupt';
const broken = scenario === 'broken';
if (hit || corrupt || broken) {
  fs.mkdirSync(cache);
  fs.writeFileSync(path.join(cache, releaseName), 'cached archive');
}
taskRunner.setInput('version', scenario === 'latest' ? 'latest' : '1.7.0');
taskRunner.registerMock('./utils', {
  getLatestVersion: async () => {
    callOrder.push('latest');
    return '1.7.0';
  },
  resolveArchive: version => ({ version, platform: 'linux-x86_64', name: releaseName }),
  getJReleaserRelease: async archive => {
    callOrder.push('lookup');
    return { ...archive, releaseUrl: 'https://example.test/archive', checksumUrl: 'https://example.test/checksum' };
  },
  downloadJReleaserRelease: async () => {
    callOrder.push('download');
    return archivePath;
  },
  verifyJReleaserReleaseChecksum: async () => {
    callOrder.push('verify');
  },
  unzipJReleaserRelease: async file => {
    assert.equal(file, path.join(cache, releaseName));
    callOrder.push('unzip');
    if (corrupt && !callOrder.includes('download')) throw new Error('Invalid ZIP');
    return extractedDirectory;
  },
});

taskRunner.registerMock('azure-pipelines-tool-lib/tool', {
  findLocalTool: (toolName, version, cacheArch) => {
    callOrder.push('find');
    assert.deepEqual([toolName, version, cacheArch], ['jreleaser', '1.7.0', 'linux-x86_64']);
    return scenario === 'miss' ? '' : cache;
  },
  cacheFile: async (downloadFile, targetName, toolName, version, cacheArch) => {
    assert.equal(downloadFile, archivePath);
    assert.equal(targetName, releaseName);
    assert.equal(toolName, 'jreleaser');
    assert.equal(version, '1.7.0');
    assert.equal(cacheArch, 'linux-x86_64');
    callOrder.push('cache');
    return cache;
  },
  prependPath: binDirectory => {
    assert.equal(binDirectory, installedBin);
    assert.deepEqual(callOrder, [
      ...(scenario === 'latest' ? ['latest'] : []),
      'find',
      ...(corrupt ? ['unzip'] : broken ? ['unzip', 'execute-start'] : []),
      ...(hit ? [] : ['lookup', 'download', 'verify', 'cache']),
      'unzip',
      'execute-start',
      'execute-complete',
    ]);
    console.log('JRELEASER_INSTALL_VERIFIED');
  },
});

taskRunner.registerMockExport('tool', executable => {
  assert.equal(executable, installedExecutable);
  return {
    arg: value => assert.equal(value, '--version'),
    exec: async () => {
      callOrder.push('execute-start');
      if (broken && !callOrder.includes('download')) throw new Error('Invalid executable');
      await setImmediate();
      callOrder.push('execute-complete');
      return 0;
    },
  };
});

const answers: TaskLibAnswers = {
  checkPath: { [installedExecutable]: true },
  which: { [installedExecutable]: installedExecutable },
};
taskRunner.setAnswers(answers);
taskRunner.run();
