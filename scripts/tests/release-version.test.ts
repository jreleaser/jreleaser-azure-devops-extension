import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';

const script = path.resolve(__dirname, '../set-release-version.js');
const extension = 'jreleaser-azure-devops-extension.json';
const tasks = ['tasks/JReleaserInstaller/task.json', 'tasks/JReleaserTask/task.json'];

function stage(t: TestContext) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'jreleaser-version-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  for (const file of [extension, ...tasks]) {
    fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true });
    fs.copyFileSync(path.resolve(__dirname, '../../..', file), path.join(cwd, file));
  }
  return {
    run: (tag: string) => spawnSync(process.execPath, [script, tag], { cwd, encoding: 'utf8' }),
    read: (file: string) => fs.readFileSync(path.join(cwd, file), 'utf8'),
  };
}

test('uses the same numeric version for the extension and both tasks', t => {
  const { run, read } = stage(t);
  for (const tag of ['0.5.1', 'v1.23.4', '0.0.12345']) {
    const result = run(tag);
    assert.equal(result.status, 0, result.stderr);
    const version = tag.replace(/^v/, '');
    assert.equal(JSON.parse(read(extension)).version, version);
    for (const task of tasks) {
      const { Major, Minor, Patch } = JSON.parse(read(task)).version;
      assert.equal([Major, Minor, Patch].join('.'), version);
    }
  }
});

test('rejects unsupported tags before changing any manifest', t => {
  const { run, read } = stage(t);
  const files = [extension, ...tasks];
  const original = files.map(read);
  for (const tag of ['0.5.1-rc.1', 'v0.5.1+build', '0.5', '0.5.1.2', 'early-access', 'release/0.5.1']) {
    const result = run(tag);
    assert.notEqual(result.status, 0, tag);
    assert.match(result.stderr, /Invalid extension version/);
    assert.deepEqual(files.map(read), original, tag);
  }
});
