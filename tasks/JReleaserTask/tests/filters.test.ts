import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';
import type { ToolRunner } from 'azure-pipelines-task-lib/toolrunner';
import * as handlers from '../commands';
import { filterOptions } from '../commands/filters';
import TaskContext from '../context/taskContext';
import { createContext } from './createContext';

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

const commandHandlers = {
  download: handlers.JReleaserDownloadHandler,
  assemble: handlers.JReleaserAssembleHandler,
  catalog: handlers.JReleaserCatalogHandler,
  deploy: handlers.JReleaserDeployHandler,
  upload: handlers.JReleaserUploadHandler,
  announce: handlers.JReleaserAnnounceHandler,
  release: handlers.JReleaserReleaseHandler,
  fullRelease: handlers.JReleaserFullReleaseHandler,
};

const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../task.json'), 'utf8'));
const commands = Object.keys(manifest.inputs.find(input => input.name === 'command').options);

for (const base of new Set(Object.values(scopes).flat())) {
  for (const key of [base, 'exclude' + base[0].toUpperCase() + base.slice(1)]) {
    test(key + ' matches CLI command support and accepts multiple lines', () => {
      const input = manifest.inputs.find(i => i.name === key);
      assert.equal(input.type, 'multiLine');
      assert.ok(key in TaskContext.prototype);
      const flag = '--' + key.replace(/[A-Z]/g, s => '-' + s.toLowerCase());
      const visibleRules = input.visibleRule.split(' || ');
      for (const command of commands) {
        const supported = scopes[command]?.includes(base) ?? false;
        assert.equal(visibleRules.includes('command = ' + command), supported, command);
        const ctx = createContext('', { command, [key]: 'first\r\n\nsecond' });
        const expected = supported ? [flag, 'first', flag, 'second'] : [];
        assert.deepEqual(filterOptions(ctx), expected, command);
        if (supported) {
          const Handler = commandHandlers[command];
          const cmd = new Handler({} as ToolRunner);
          cmd.initialize(ctx);
          assert.deepEqual(cmd.options.slice(1), expected);
        }
      }
    });
  }
}
