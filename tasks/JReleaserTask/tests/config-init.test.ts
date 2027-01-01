import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ToolRunner } from 'azure-pipelines-task-lib/toolrunner';
import { JReleaserConfig } from '../commands/config';
import { JReleaserInit } from '../commands/init';
import { createContext } from './createContext';

test('config deploy selects a view without running deploy', () => {
  const cmd = new JReleaserConfig({} as ToolRunner);
  cmd.initialize(createContext('', { command: 'config', configType: 'deploy', configFull: true }));
  assert.deepEqual(cmd.options, ['config', '--full', '--deploy']);
});

test('init respects existing output arguments', () => {
  for (const arg of ['-od', '--output-directory']) {
    const cmd = new JReleaserInit({} as ToolRunner);
    cmd.initialize(createContext(arg + ' "my files"', { command: 'init', outputDirectory: 'ignored' }));
    assert.deepEqual(cmd.options, ['init', arg, 'my files']);
  }
});
