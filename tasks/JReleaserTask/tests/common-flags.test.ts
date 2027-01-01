import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ToolRunner } from 'azure-pipelines-task-lib/toolrunner';
import { JReleaserFullRelease } from '../commands/fullRelease';
import { JReleaserInit } from '../commands/init';
import { createContext } from './createContext';

test('model flags are opt-in and preserve explicit CLI values', () => {
  const options = (args: string, enabled = false) => {
    const cmd = new JReleaserFullRelease({} as ToolRunner);
    cmd.initialize(createContext(args, { command: 'fullRelease', reproducible: enabled, yolo: enabled }));
    return cmd.options;
  };
  assert.deepEqual(options(''), ['full-release']);
  assert.deepEqual(options('', true), ['full-release', '--reproducible', '--yolo']);
  assert.deepEqual(options('--yolo=false --reproducible', true), ['full-release', '--yolo=false', '--reproducible']);
});

test('init ignores model flags', () => {
  const cmd = new JReleaserInit({} as ToolRunner);
  cmd.initialize(createContext('', { command: 'init', yolo: true, reproducible: true }));
  assert.deepEqual(cmd.options, ['init']);
});
