import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { test } from 'node:test';
import type { ToolRunner } from 'azure-pipelines-task-lib/toolrunner';
import { JReleaserConfig } from '../commands/config';
import { JReleaserEnv } from '../commands/env';
import { JReleaserTemplateEval } from '../commands/templateEval';
import { createContext } from './createContext';

test('resolves settingsFile at the task root for model commands and env', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jreleaser-settings-'));
  const cwd = process.cwd();
  t.after(() => {
    process.chdir(cwd);
    fs.rmSync(root, { recursive: true, force: true });
  });
  process.chdir(root);
  fs.mkdirSync('project');
  const file = 'build settings.properties';
  fs.writeFileSync(file, 'JRELEASER_PROJECT_VERSION=2.1.0');
  for (const [command, Handler] of [
    ['config', JReleaserConfig],
    ['templateEval', JReleaserTemplateEval],
    ['env', JReleaserEnv],
  ] as const) {
    const handler = new Handler({} as ToolRunner);
    handler.initialize(createContext('', { command, settingsFile: file, baseDirectory: 'project' }));
    const index = handler.options.indexOf('--settings-file');
    assert.ok(index >= 0, command);
    assert.equal(handler.options[index + 1], path.resolve(file), command);
  }
});

test('keeps CLI settings and leaves blank inputs to JReleaser', () => {
  for (const [args, settingsFile, expected] of [
    ['', '  ', []],
    ['--settings-file "user settings.properties"', 'unused', ['--settings-file', 'user settings.properties']],
    ['--settings-file=custom.properties', 'unused', ['--settings-file=custom.properties']],
  ] as const) {
    const handler = new JReleaserEnv({} as ToolRunner);
    handler.initialize(createContext(args, { command: 'env', settingsFile }));
    assert.deepEqual(handler.options, ['env', ...expected]);
  }
});

test('rejects missing settings files and directories before invoking JReleaser', () => {
  for (const settingsFile of [__dirname, path.join(__dirname, 'missing.properties')]) {
    const handler = new JReleaserConfig({} as ToolRunner);
    assert.throws(() => handler.initialize(createContext('', { command: 'config', settingsFile })), /settingsFile/);
  }
});
