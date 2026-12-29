import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { describe, it, TestContext } from 'node:test';
import {
  CommandResponse,
  CommandStatus,
  JReleaserSignHandler,
  JReleaserReleaseHandler,
  JReleaserFullReleaseHandler,
} from '../commands';
import { createContext } from './createContext';
import type { ToolRunner } from 'azure-pipelines-task-lib/toolrunner';
import { renderSummary } from '../reports/summary';
import { prepareExecutionReport } from '../reports/executionReport';

const hash = '0123456789abcdef'.repeat(4);

function fixture(t: TestContext) {
  const baseDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'summary-'));
  const temp = process.env.AGENT_TEMPDIRECTORY;
  process.env.AGENT_TEMPDIRECTORY = baseDirectory;
  t.after(() => {
    if (temp === undefined) delete process.env.AGENT_TEMPDIRECTORY;
    else process.env.AGENT_TEMPDIRECTORY = temp;
    fs.rmSync(baseDirectory, { recursive: true, force: true });
  });
  const files: string[] = [];
  const warnings: string[] = [];
  const variables: string[] = [];
  const ctx = {
    baseDirectory,
    arguments: '--output-directory "my reports"',
    command: 'release',
    dryRun: false,
    publishSummary: true,
    exportOutputProperties: false,
    setVariable: (name: string) => {
      variables.push(name);
    },
  };
  const logger = { debug() {}, command() {}, error() {}, warning: (message: string) => warnings.push(message) };
  function write(relative: string, text: string) {
    const file = path.join(baseDirectory, 'my reports', 'jreleaser', relative);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return file;
  }
  function run(
    generate: () => void,
    status = CommandStatus.Success,
    upload: (file: string) => void = file => files.push(file),
  ) {
    const handlers = {
      release: JReleaserReleaseHandler,
      fullRelease: JReleaserFullReleaseHandler,
      sign: JReleaserSignHandler,
    };
    const Handler = handlers[ctx.command];
    const command = Handler && new Handler({} as ToolRunner);
    command?.initialize(createContext(ctx.arguments, ctx));
    const finish = prepareExecutionReport(ctx, command?.options ?? [], logger, upload);
    generate();
    finish?.(new CommandResponse(status, 'test'));
  }
  return { files, warnings, variables, ctx, write, run, text: () => fs.readFileSync(files[0], 'utf8') };
}

describe('Azure Pipelines summary', () => {
  it('is optional and defaults to off', () => {
    const task = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../task.json'), 'utf8'));
    const input = task.inputs.find((i: { name: string }) => i.name === 'publishSummary');
    assert.equal(input.defaultValue, 'false');
    assert.equal(input.required, false);
  });

  it('publishes only allowlisted metadata with fresh notes and SHA-256 files', t => {
    const f = fixture(t);
    f.ctx.arguments += ' --dry-run';
    f.run(() => {
      f.write(
        'output.properties',
        'projectName=\\uD55C\\uAE00\nprojectVersion=1.2.3\nprojectSnapshot=false\nprivateInfo=hide-me\ngithub.token=hide-me',
      );
      f.write('trace.log', 'hide-me');
      f.write('release/CHANGELOG.md', '## Changelog\n## 변경 사항\n- 한글 테스트');
      f.write('checksums/checksums_sha256.txt', `invalid  hide-me\r\n${hash}  My File.zip\r\n${hash} *a.jar`);
    });
    const text = f.text();
    for (const value of [
      '한글',
      '1.2.3',
      'false',
      'Dry run completed',
      '변경 사항',
      '한글 테스트',
      'My File.zip',
      'a.jar',
      '0123456789ab…89abcdef',
    ])
      assert.ok(text.includes(value), value);
    assert.doesNotMatch(text, /Published|hide-me|trace.log/);
    assert.deepEqual(f.variables, []);
    assert.deepEqual(f.warnings, []);
  });

  it('supports both consumers and unique files for repeated steps', t => {
    const f = fixture(t);
    f.ctx.exportOutputProperties = true;
    f.ctx.dryRun = true;
    f.ctx.command = 'fullRelease';
    for (const version of ['1', '2']) f.run(() => f.write('output.properties', 'projectVersion=' + version));
    assert.equal(new Set(f.files).size, 2);
    assert.match(f.text(), /Dry run completed.*full-release/);
    assert.deepEqual(f.variables, ['JRELEASER_PROJECTVERSION', 'JRELEASER_PROJECTVERSION']);
  });

  it('does not label sign as a dry run when the input is ignored', t => {
    const f = fixture(t);
    f.ctx.command = 'sign';
    f.ctx.dryRun = true;
    f.run(() => f.write('output.properties', 'projectName=demo'));
    assert.match(f.text(), /Command succeeded/);
    assert.doesNotMatch(f.text(), /Dry run completed/);
  });

  it('exports linked properties without publishing them', { skip: process.platform === 'win32' }, t => {
    const f = fixture(t);
    const target = path.join(f.ctx.baseDirectory, 'shared.properties');
    const link = f.write('output.properties', '');
    fs.unlinkSync(link);
    fs.symlinkSync(target, link);
    const update = (version: string) => f.run(() => fs.writeFileSync(target, 'projectVersion=' + version));
    update('1');
    assert.deepEqual(f.variables, []);
    f.ctx.exportOutputProperties = true;
    update('2');
    assert.deepEqual(f.variables, ['JRELEASER_PROJECTVERSION']);
    f.ctx.publishSummary = false;
    update('3');
    f.run(() => {});
    assert.deepEqual(f.variables, ['JRELEASER_PROJECTVERSION', 'JRELEASER_PROJECTVERSION']);
    assert.deepEqual(f.files, []);
  });

  it('skips a summary if the command creates a properties link', { skip: process.platform === 'win32' }, t => {
    const f = fixture(t);
    f.ctx.exportOutputProperties = true;
    f.run(() => {
      const target = f.write('shared.properties', 'projectVersion=1');
      fs.symlinkSync(target, path.join(path.dirname(target), 'output.properties'));
    });
    assert.deepEqual(f.variables, ['JRELEASER_PROJECTVERSION']);
    assert.deepEqual(f.files, []);
  });

  it('skips stale optional files independently', t => {
    const f = fixture(t);
    f.write('release/CHANGELOG.md', 'old');
    f.write('checksums/checksums_sha256.txt', hash + '  old.jar');
    f.run(() => f.write('output.properties', 'projectName=demo'));
    assert.match(f.text(), /Command succeeded/);
    assert.doesNotMatch(f.text(), /old|Changelog|Artifacts/);
    assert.deepEqual(f.warnings, []);
  });

  it('skips missing, unchanged and malformed reports and failed commands', t => {
    const f = fixture(t);
    f.run(() => {});
    f.write('output.properties', 'projectName=demo');
    f.run(() => {});
    f.run(() => f.write('output.properties', 'projectName=\\uZZ00'));
    f.run(() => f.write('output.properties', 'projectName=failed'), CommandStatus.Failed);
    assert.equal(f.files.length, 0);
    assert.equal(f.warnings.length, 3);
  });

  it('leaves output variables available if uploading fails', t => {
    const f = fixture(t);
    f.ctx.exportOutputProperties = true;
    f.run(
      () => f.write('output.properties', 'tagName=test'),
      CommandStatus.Success,
      () => {
        throw new Error('sensitive');
      },
    );
    assert.deepEqual(f.variables, ['JRELEASER_TAGNAME']);
    assert.equal(f.warnings.length, 1);
    assert.doesNotMatch(f.warnings[0], /sensitive/);
  });

  it('ignores invalid or oversized optional reports', t => {
    const f = fixture(t);
    f.run(() => {
      f.write('output.properties', 'projectName=demo');
      f.write('release/CHANGELOG.md', 'x'.repeat(4 * 1024 * 1024 + 1));
    });
    assert.equal(f.warnings.length, 1);
    assert.doesNotMatch(f.text(), /Changelog/);
  });

  it('does not upload when disabled or unsupported', t => {
    const f = fixture(t);
    f.ctx.publishSummary = false;
    f.run(() => f.write('output.properties', 'projectName=demo'));
    assert.equal(f.warnings.length, 0);
    f.ctx.publishSummary = true;
    f.ctx.command = 'env';
    f.run(() => {});
    assert.equal(f.files.length, 0);
    assert.equal(f.warnings.length, 1);
  });

  it('redacts common credentials in display values and changelog lines', () => {
    const text = renderSummary({
      command: 'release',
      dryRun: false,
      values: { releaseName: 'password=private-fixture' },
      changelog: '- Authorization: Bearer private-fixture',
    });
    assert.doesNotMatch(text, /private-fixture/);
    assert.match(text, /redacted/);
  });

  it('bounds large summaries and keeps markup inside literal spans', () => {
    const text = renderSummary({
      command: 'release',
      dryRun: false,
      values: { projectName: 'demo\n# header | `end`' },
      checksums: Array(30)
        .fill(hash + '  test.jar')
        .join('\n'),
      changelog: '![image](https://example.org)\n<script>bad</script>\n' + 'a'.repeat(500) + '\n- item'.repeat(2000),
    });
    assert.doesNotMatch(text, /^# header|\| `end`|^!\[|^<script>/m);
    assert.match(text, /Additional files omitted/);
    assert.match(text, /Additional changes omitted/);
    assert.ok(text.length < 10000);
  });
});
