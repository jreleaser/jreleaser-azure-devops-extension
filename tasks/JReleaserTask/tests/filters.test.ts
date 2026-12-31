import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ToolRunner } from 'azure-pipelines-task-lib/toolrunner';
import { createContext } from './createContext';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as handlers from '../commands';
import { filterOptions } from '../commands/filters';
import TaskContext from '../context/taskContext';

const scopes = {
  download: ['downloader', 'downloaderName'],
  assemble: ['assembler'],
  catalog: ['cataloger', 'deployer', 'deployerName'],
  deploy: ['deployer', 'deployerName'],
  upload: ['cataloger', 'uploader', 'uploaderName'],
  announce: ['announcer'],
  release: ['cataloger', 'deployer', 'deployerName', 'uploader', 'uploaderName'],
  fullRelease: ['cataloger', 'deployer', 'deployerName', 'uploader', 'uploaderName', 'announcer'],
};
const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../task.json'), 'utf8'));
const upper = (k: string) => k[0].toUpperCase() + k.slice(1);
for (const base of new Set(Object.values(scopes).flat())) {
  for (const key of [base, 'exclude' + upper(base)]) {
    test(key + ' matches CLI command support and accepts multiple lines', () => {
      const input = manifest.inputs.find(i => i.name === key);
      assert.equal(input.type, 'multiLine');
      assert.ok(key in TaskContext.prototype);
      const flag = '--' + key.replace(/[A-Z]/g, s => '-' + s.toLowerCase());
      for (const command of Object.keys(manifest.inputs[0].options)) {
        const supported = scopes[command]?.includes(base) ?? false;
        assert.equal(input.visibleRule.split(' || ').includes('command = ' + command), supported, command);
        const ctx = createContext('', { command, [key]: 'first\r\n\nsecond' });
        const expected = supported ? [flag, 'first', flag, 'second'] : [];
        assert.deepEqual(filterOptions(ctx), expected, command);
        if (supported) {
          const Handler = handlers['JReleaser' + upper(command) + 'Handler'];
          const cmd = new Handler({} as ToolRunner);
          cmd.initialize(ctx);
          assert.deepEqual(cmd.options.slice(1), expected);
        }
      }
    });
  }
}
