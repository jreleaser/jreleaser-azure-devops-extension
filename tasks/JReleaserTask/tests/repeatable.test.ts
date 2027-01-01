import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ToolRunner } from 'azure-pipelines-task-lib/toolrunner';
import { JReleaserChecksum } from '../commands/checksum';
import { JReleaserFullRelease } from '../commands/fullRelease';
import { JReleaserPackage } from '../commands/package';
import { createContext } from './createContext';

test('one option per nonblank line with CRLF and literal punctuation', () => {
  const cmd = new JReleaserFullRelease({} as ToolRunner);
  cmd.initialize(
    createContext('', {
      command: 'fullRelease',
      properties: 'a=hello world\r\n  \r\nb=x,y=z\n',
      distribution: 'app\ncli',
      packager: 'brew\nscoop',
      selectPlatform: 'linux\nwindows',
    }),
  );
  assert.deepEqual(cmd.options, [
    'full-release',
    '--distribution',
    'app',
    '--distribution',
    'cli',
    '--packager',
    'brew',
    '--packager',
    'scoop',
    '--set-property',
    'a=hello world',
    '--set-property',
    'b=x,y=z',
    '--select-platform',
    'linux',
    '--select-platform',
    'windows',
  ]);
});

test('inherited filters support multiple exclusions and preserve explicit arguments', () => {
  const cmd = new JReleaserPackage({} as ToolRunner);
  cmd.initialize(
    createContext('--debug', {
      command: 'package',
      excludeDistribution: 'app\ncli',
      excludePackager: 'brew\nscoop',
      rejectPlatform: 'x\ny',
    }),
  );
  assert.deepEqual(cmd.options, [
    'package',
    '--debug',
    '--reject-platform',
    'x',
    '--reject-platform',
    'y',
    '--exclude-distribution',
    'app',
    '--exclude-distribution',
    'cli',
    '--exclude-packager',
    'brew',
    '--exclude-packager',
    'scoop',
  ]);
  const checksum = new JReleaserChecksum({} as ToolRunner);
  checksum.initialize(createContext('', { command: 'checksum', distribution: 'a\nb', properties: ' \n ' }));
  assert.deepEqual(checksum.options, ['checksum', '--distribution', 'a', '--distribution', 'b']);
});

test('keeps leading @ literal in task values and preserves CLI argument files', () => {
  const cmd = new JReleaserFullRelease({} as ToolRunner);
  cmd.initialize(
    createContext('@flags.args', {
      command: 'fullRelease',
      excludeDistribution: '@app\n@@cli\n@@@tools',
      excludeUploaderName: '@build team',
    }),
  );
  assert.deepEqual(cmd.options, [
    'full-release',
    '@flags.args',
    '--exclude-distribution=@app',
    '--exclude-distribution=@cli',
    '--exclude-distribution=@@tools',
    '--exclude-uploader-name=@build team',
  ]);
});
