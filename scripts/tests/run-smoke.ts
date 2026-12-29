import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function runSmoke(packageDirectory: string, output: string, { env = process.env, timeout = 30000 } = {}) {
  const result = spawnSync(
    process.execPath,
    [path.resolve(__dirname, '../smoke-test-package.js'), packageDirectory, output],
    { env, encoding: 'utf8', timeout },
  );
  assert.ifError(result.error);
  return result;
}
