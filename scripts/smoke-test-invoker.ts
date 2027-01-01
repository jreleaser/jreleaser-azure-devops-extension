import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

type Invoke = (name: string, inputs: NodeJS.ProcessEnv, failure?: boolean, cwd?: string) => string;

function checkOutput(text: string, key: string, expected: string) {
  const outputs = text.matchAll(/^##vso\[task\.setvariable variable=(\w+);isOutput=true;[^\]]*\](.*)$/gm);
  const values = Array.from(outputs)
    .filter(match => match[1] === key)
    .map(match => match[2]);
  assert.deepEqual(values, [expected], key);
}

function checkReport(directory: string, text: string, version: string, head?: string) {
  const report = fs.readFileSync(path.join(directory, 'jreleaser', 'output.properties'), 'utf8').split(/\r?\n/);
  assert.ok(report.includes(`projectVersion=${version}`), directory);
  checkOutput(text, 'JRELEASER_PROJECTVERSION', version);
  if (head) {
    assert.ok(report.includes(`commitFullHash=${head}`), directory);
    checkOutput(text, 'JRELEASER_COMMITFULLHASH', head);
  }
}

function verifyGitProject(runtime: string, invoke: Invoke, env: NodeJS.ProcessEnv) {
  const repo = path.join(runtime, 'checkout');
  const git = (...args: string[]) => execFileSync('git', args, { cwd: runtime, env, encoding: 'utf8' }).trim();
  // Reuse a real HEAD without checking out files or writing to the source repository.
  git(
    'clone',
    '--quiet',
    '--no-local',
    '--no-checkout',
    '--no-tags',
    '--depth=1',
    path.resolve(__dirname, '../..'),
    repo,
  );
  git('-C', repo, 'remote', 'set-url', 'origin', 'https://github.com/example/smoke.git');
  const head = git('-C', repo, 'rev-parse', 'HEAD');
  const app = path.join(repo, 'nested project');
  fs.mkdirSync(app);
  const configFile = path.join(app, 'jreleaser.yml');
  const inputs = {
    INPUT_CONFIGFILE: configFile,
    INPUT_EXPORTOUTPUTPROPERTIES: 'true',
    JRELEASER_GITHUB_TOKEN: 'unused-offline-fixture',
  };

  // Neither command should need baseDirectory or gitRootSearch when invoked from the Git root.
  for (const [command, version] of [
    ['config', '3.0.0'],
    ['fullRelease', '3.0.1'],
  ] as const) {
    fs.writeFileSync(
      configFile,
      `project:
  name: smoke
  version: '${version}'
release:
  github:
    skipTag: true
    skipRelease: true
    changelog:
      enabled: false
`,
    );
    const task: NodeJS.ProcessEnv = { ...inputs, INPUT_COMMAND: command };
    if (command === 'fullRelease') {
      // Expanding this file would print the version and skip the dry run.
      fs.writeFileSync(path.join(repo, 'names.args'), 'internal\n--version\n');
      task.INPUT_EXCLUDEUPLOADERNAME = 'internal\n@names.args';
      task.INPUT_REPRODUCIBLE = 'true';
      task.INPUT_YOLO = 'true';
      task.INPUT_DRYRUN = 'true';
      task.INPUT_PUBLISHSUMMARY = 'true';
    }
    const text = invoke(`git-${command}`, task, false, repo);
    if (command === 'fullRelease') {
      const line = text.split(/\r?\n/).find(line => line.includes('[command]') && line.includes('full-release'));
      assert.ok(line);
      for (const flag of [
        '--dry-run',
        '--reproducible',
        '--yolo',
        '--exclude-uploader-name internal',
        '--exclude-uploader-name=@names.args',
      ]) {
        assert.ok(line.includes(flag), flag);
      }
    }
    const summaries = [...text.matchAll(/^##vso\[task\.uploadsummary[^\]]*\]([^\r\n]+)/gm)];
    assert.equal(summaries.length, command === 'fullRelease' ? 1 : 0);
    if (summaries.length) {
      const markdown = fs.readFileSync(summaries[0][1], 'utf8');
      assert.match(markdown, /Dry run completed/);
      assert.ok(markdown.includes(version));
      assert.ok(markdown.includes(head.slice(0, 7)));
      assert.doesNotMatch(markdown, /unused-offline-fixture/);
    }
    checkReport(path.join(repo, 'out'), text, version, head);
    assert.ok(!fs.existsSync(path.join(app, 'out', 'jreleaser', 'output.properties')));
  }

  const deployView = invoke(
    'git-config-deploy',
    { ...inputs, INPUT_COMMAND: 'config', INPUT_CONFIGTYPE: 'deploy' },
    false,
    repo,
  );
  assert.match(deployView, /\[command\].*config .*--deploy\b/);

  // A successful command can still pick the wrong artifact when both directories contain the same path.
  fs.appendFileSync(configFile, 'files:\n  artifacts:\n    - path: dist/sample.zip\n');
  for (const dir of [repo, app]) fs.mkdirSync(path.join(dir, 'dist'));
  fs.writeFileSync(path.join(repo, 'dist', 'sample.zip'), 'root artifact');
  const content = 'nested artifact';
  fs.writeFileSync(path.join(app, 'dist', 'sample.zip'), content);
  const digest = createHash('sha256').update(content).digest('hex');
  const base = app.split(path.sep).join('/');
  fs.writeFileSync(path.join(repo, 'release.args'), `--basedir "${base}"\n`);
  for (const [name, options] of [
    ['java-tool-options', { JAVA_TOOL_OPTIONS: `-Djreleaser.basedir="${base}"` }],
    ['java-opts', { JAVA_OPTS: `-Djreleaser.basedir="${base}"` }],
    ['argument-file', { INPUT_ARGUMENTS: '@release.args' }],
    ['short-options', { INPUT_ARGUMENTS: `-ib"${base}"`, INPUT_LOGLEVEL: '' }],
    ['property-argument-file', { INPUT_ARGUMENTS: '-Djreleaser.basedir=. @release.args' }],
    ['property-short-options', { INPUT_ARGUMENTS: `-Djreleaser.basedir=. -ib"${base}"`, INPUT_LOGLEVEL: '' }],
  ] as const) {
    const output = path.join(runtime, name);
    const task = {
      ...inputs,
      INPUT_COMMAND: 'checksum',
      INPUT_GITROOTSEARCH: 'true',
      JRELEASER_OUTPUT_DIRECTORY: output,
      ...options,
    };
    const text = invoke(`git-${name}`, task, false, repo);
    checkReport(output, text, '3.0.1', head);
    const checksums = path.join(output, 'jreleaser', 'checksums', 'checksums_sha256.txt');
    assert.equal(fs.readFileSync(checksums, 'utf8').trim(), `${digest}  sample.zip`, name);
  }

  const reports = '@build reports';
  const customOutput = invoke(
    'git-checksum-output',
    {
      ...inputs,
      INPUT_COMMAND: 'checksum',
      INPUT_GITROOTSEARCH: 'true',
      INPUT_BASEDIRECTORY: app,
      INPUT_OUTPUTDIRECTORY: reports,
      INPUT_PUBLISHSUMMARY: 'true',
    },
    false,
    repo,
  );
  checkReport(path.join(app, reports), customOutput, '3.0.1', head);
  const summary = /^##vso\[task\.uploadsummary[^\]]*\]([^\r\n]+)/m.exec(customOutput);
  assert.ok(summary);
  assert.ok(fs.readFileSync(summary[1], 'utf8').includes('sample.zip'));

  verifyLiteralDistributionFilters(repo, runtime, invoke, inputs);

  // A hook inherits the selected task directory even when the agent supplied a different value.
  fs.appendFileSync(configFile, 'hooks:\n  command:\n    before:\n      - cmd: node check-basedir.js\n');
  fs.writeFileSync(
    path.join(app, 'check-basedir.js'),
    "require('node:fs').writeFileSync('hook-basedir.txt', process.env.JRELEASER_BASEDIR || '');\n",
  );
  const text = invoke(
    'git-hook-basedir',
    {
      ...inputs,
      INPUT_COMMAND: 'checksum',
      INPUT_BASEDIRECTORY: path.relative(repo, app),
      INPUT_GITROOTSEARCH: 'true',
      JRELEASER_BASEDIR: repo,
    },
    false,
    repo,
  );
  assert.equal(fs.readFileSync(path.join(app, 'hook-basedir.txt'), 'utf8'), app);
  checkReport(path.join(app, 'out'), text, '3.0.1', head);
}

function verifyLiteralDistributionFilters(repo: string, runtime: string, invoke: Invoke, inputs: NodeJS.ProcessEnv) {
  // Both @foo (escaped) and @exclude.args (literal) must be excluded.
  // If the CLI reads exclude.args, it will exclude the control distribution instead.
  const content = 'control artifact';
  fs.writeFileSync(path.join(repo, 'control.zip'), content);
  const filterConfig = path.join(repo, 'filters.yml');
  fs.writeFileSync(path.join(repo, 'exclude.args'), 'control\n');
  fs.writeFileSync(path.join(repo, 'foo.zip'), 'foo');
  fs.writeFileSync(path.join(repo, 'args.zip'), 'args');
  fs.writeFileSync(
    filterConfig,
    `project:
  name: smoke
  version: '1.0.0'
  description: Checksum filters
  authors: [Demo]
  copyright: Demo
  license: Apache-2.0
  links:
    homepage: https://example.org
    documentation: https://example.org/docs
distributions:
  '@foo':
    type: BINARY
    artifacts: [{path: foo.zip}]
  '@exclude.args':
    type: BINARY
    artifacts: [{path: args.zip}]
  control:
    type: BINARY
    artifacts: [{path: control.zip}]
`,
  );
  const output = path.join(runtime, 'filtered');
  invoke(
    'git-checksum-at',
    {
      ...inputs,
      INPUT_CONFIGFILE: filterConfig,
      INPUT_COMMAND: 'checksum',
      INPUT_EXCLUDEDISTRIBUTION: '@@foo\n@exclude.args',
      INPUT_OUTPUTDIRECTORY: output,
    },
    false,
    repo,
  );
  const filtered = path.join(output, 'jreleaser', 'checksums', 'checksums_sha256.txt');
  assert.equal(
    fs.readFileSync(filtered, 'utf8').trim(),
    createHash('sha256').update(content).digest('hex') + '  control.zip',
  );
}

export function verifyInvoker(runtime: string, invoke: Invoke, env: NodeJS.ProcessEnv) {
  verifyGitProject(runtime, invoke, env);

  const project = path.join(runtime, 'sample project');
  fs.mkdirSync(project);
  const configFile = path.join(project, 'jreleaser.yml');
  // Assembly mode validates a local configuration without a Git repository or release credentials.
  const config = {
    INPUT_COMMAND: 'config',
    INPUT_CONFIGTYPE: 'assembly',
    INPUT_CONFIGFILE: configFile,
    INPUT_EXPORTOUTPUTPROPERTIES: 'true',
  };

  function checkConfig(name: string, version: string, directory: string, inputs: NodeJS.ProcessEnv) {
    fs.writeFileSync(configFile, `project:\n  name: smoke\n  version: '${version}'\n`);
    checkReport(path.join(runtime, directory), invoke(name, inputs), version);
  }

  // The settings file is relative to the task root, not the nested project.
  const settings = 'build settings.properties';
  fs.writeFileSync(path.join(runtime, settings), 'JRELEASER_PROJECT_VERSION=1.2.0\n');
  fs.writeFileSync(configFile, 'project:\n  name: smoke\n');
  const configured = invoke('config-settings', {
    ...config,
    INPUT_SETTINGSFILE: settings,
    INPUT_BASEDIRECTORY: project,
  });
  checkReport(path.join(project, 'out'), configured, '1.2.0');

  // Leave the first report in place so reading the default path would return the wrong version.
  checkConfig('config-default', '1.2.3', 'out', config);
  const custom = { ...config, INPUT_ARGUMENTS: '--output-directory "build files"' };
  checkConfig('config-output', '2.0.0', 'build files', custom);

  const help = invoke('config-unchanged', { ...custom, INPUT_ARGUMENTS: custom.INPUT_ARGUMENTS + ' --help' });
  assert.doesNotMatch(help, /##vso\[task\.setvariable /);
  const failed = invoke('config-failed', { ...custom, INPUT_CONFIGFILE: path.join(project, 'missing.yml') }, true);
  assert.doesNotMatch(failed, /##vso\[task\.setvariable /);

  checkConfig('config-system-properties', '2.0.0', path.join('sample project', 'reports'), {
    ...config,
    INPUT_ARGUMENTS: '-Djreleaser.basedir="sample project" -Djreleaser.output.directory=reports --output-directory cli',
    JRELEASER_BASEDIR: runtime,
    JRELEASER_OUTPUT_DIRECTORY: 'out',
  });

  // Both paths exist, so success alone cannot tell us whether the leading @@ was decoded.
  for (const dir of ['@scope', '@@scope']) fs.mkdirSync(path.join(runtime, dir));
  checkConfig('config-escaped-basedir', '2.0.0', path.join('@scope', 'out'), {
    ...config,
    INPUT_ARGUMENTS: '--basedir @@scope',
  });

  // A nested config or an explicit base directory must not redirect overwrites to the task root.
  const input = path.join(project, 'version.tpl');
  const target = path.join(project, 'rendered');
  const other = path.join(runtime, 'rendered', 'version');
  fs.writeFileSync(input, '{{projectVersion}}');
  fs.mkdirSync(target);
  fs.mkdirSync(path.dirname(other));
  fs.writeFileSync(other, 'keep');
  // The file with the same name in the project would exit successfully without rendering anything.
  fs.writeFileSync(path.join(runtime, 'render options.args'), '--overwrite\n');
  fs.writeFileSync(path.join(project, 'render options.args'), '--help\n');
  // @logs is a literal at the task root, even though the child could read a file named logs.
  fs.writeFileSync(path.join(project, 'logs'), '--help\n');
  for (const [name, options] of [
    ['template-eval', { INPUT_TEMPLATEEVALOVERWRITE: 'true' }],
    ['template-eval-basedir', { INPUT_BASEDIRECTORY: project, INPUT_TEMPLATEEVALOVERWRITE: 'true' }],
    ['template-eval-argument-file', { INPUT_BASEDIRECTORY: project, INPUT_ARGUMENTS: '@"render options.args"' }],
    [
      'template-eval-literal-at',
      {
        INPUT_BASEDIRECTORY: project,
        INPUT_ARGUMENTS: '--output-directory @logs',
        INPUT_TEMPLATEEVALOVERWRITE: 'true',
        INPUT_EXPORTOUTPUTPROPERTIES: 'true',
      },
    ],
  ] as const) {
    const output = path.join(target, 'version');
    fs.writeFileSync(output, 'replace');
    const text = invoke(name, {
      ...options,
      INPUT_COMMAND: 'templateEval',
      INPUT_CONFIGFILE: configFile,
      INPUT_TEMPLATEEVALTYPE: 'assembly',
      INPUT_TEMPLATEINPUTTYPE: 'file',
      INPUT_TEMPLATEEVALINPUT: input,
      INPUT_TEMPLATEEVALTARGETDIRECTORY: path.relative(runtime, target),
    });
    assert.equal(fs.readFileSync(other, 'utf8'), 'keep');
    assert.equal(fs.readFileSync(output, 'utf8'), '2.0.0');
    if ('INPUT_EXPORTOUTPUTPROPERTIES' in options) checkReport(path.join(project, '@logs'), text, '2.0.0');
  }

  const generated = path.join(runtime, 'generated files');
  fs.mkdirSync(generated);
  invoke('init', {
    INPUT_COMMAND: 'init',
    INPUT_BASEDIRECTORY: generated,
    INPUT_INITFORMAT: 'yml',
    INPUT_OUTPUTDIRECTORY: 'init logs',
  });
  assert.ok(fs.statSync(path.join(generated, 'jreleaser.yml')).size > 0);
  assert.ok(!fs.existsSync(path.join(runtime, 'jreleaser.yml')));

  invoke('template-generate', {
    INPUT_COMMAND: 'templateGenerate',
    INPUT_BASEDIRECTORY: generated,
    INPUT_TEMPLATEGENERATETYPE: 'packager',
    INPUT_TEMPLATEGENERATEDISTRIBUTION: 'sample',
    INPUT_TEMPLATEGENERATEPACKAGER: 'brew',
  });
  const template = path.join('src', 'jreleaser', 'distributions', 'sample', 'brew', 'formula.rb.tpl');
  assert.ok(fs.statSync(path.join(generated, template)).size > 0);
  assert.ok(!fs.existsSync(path.join(runtime, template)));
}
