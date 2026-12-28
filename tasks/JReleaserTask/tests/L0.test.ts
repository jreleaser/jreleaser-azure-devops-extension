import * as assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, it } from 'node:test';
import type { ToolRunner } from 'azure-pipelines-task-lib/toolrunner';
import type { ITaskContext } from '../context';
import { JReleaserCustom } from '../commands/custom';
import { JReleaserInit } from '../commands/init';
import { JReleaserRelease } from '../commands/release';
import { JReleaserTemplateEval } from '../commands/templateEval';
import { JReleaserTemplateGenerate } from '../commands/templateGenerate';
import { resolveBaseDirectory } from '../baseDirectory';

function createContext(argumentsValue: string, overrides: Partial<ITaskContext> = {}): ITaskContext {
  return {
    command: 'custom',
    baseDirectory: '',
    logLevel: '',
    arguments: argumentsValue,
    dryRun: false,
    exportOutputProperties: false,
    setVariable: () => {},
    configFile: '',
    strict: false,
    gitRootSearch: false,
    properties: '',
    selectCurrentPlatform: false,
    selectPlatform: '',
    rejectPlatform: '',
    distribution: '',
    packager: '',
    excludeDistribution: '',
    excludePackager: '',
    initFormat: '',
    initOverwrite: false,
    configType: '',
    configFull: false,
    templateEvalTargetDirectory: '',
    templateEvalOverwrite: false,
    templateInputType: '',
    templateEvalInput: '',
    templateEvalType: '',
    templateGenerateType: 'packager',
    templateGenerateAnnouncer: '',
    templateGenerateAssemblerType: '',
    templateGenerateAssemblerName: '',
    templateGenerateDistribution: '',
    templateGeneratePackager: '',
    templateGenerateDistributionType: '',
    templateGenerateOverwrite: false,
    templateGenerateSnapshot: false,
    templateGenerateOutputDirectory: '',
    ...overrides,
  };
}

describe('JReleaserTask L0 Suite', () => {
  it('parses custom flags and preserves quoted values and paths', () => {
    const command = new JReleaserCustom({} as ToolRunner);
    command.initialize(
      createContext(
        '--debug --dry-run --set-property project.name="My App" --config-file "/tmp/My Project/jreleaser.yml"',
      ),
    );
    assert.deepEqual(command.options, [
      '--debug',
      '--dry-run',
      '--set-property',
      'project.name=My App',
      '--config-file',
      '/tmp/My Project/jreleaser.yml',
    ]);
  });

  it('matches the task input defaults, required fields and visibility contract', () => {
    const taskDefinition = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'task.json'), 'utf8'));
    const input = (name: string) => {
      const found = taskDefinition.inputs.find((candidate: { name: string }) => candidate.name === name);
      assert.ok(found, `Missing task input: ${name}`);
      return found;
    };
    // The agent translates an empty filePath to the checkout root before the task runs.
    assert.equal(input('baseDirectory').type, 'string');
    for (const name of ['properties', 'baseDirectory']) {
      assert.equal(input(name).defaultValue ?? '', '', name);
    }
    for (const name of [
      'templateGenerateAnnouncer',
      'templateGenerateAssemblerType',
      'templateGenerateAssemblerName',
      'templateGenerateDistribution',
      'templateGeneratePackager',
    ]) {
      assert.equal(input(name).required, false, name);
    }
    for (const name of ['templateGenerateDistribution', 'templateGeneratePackager']) {
      assert.equal(input(name).visibleRule, 'command = templateGenerate && templateGenerateType = packager', name);
    }
    for (const name of ['distribution', 'packager', 'excludeDistribution', 'excludePackager']) {
      assert.equal(input(name).visibleRule.includes('templateGenerate'), false, name);
    }
  });

  it('uses the same base directory for CLI options, the child environment and output properties', async t => {
    const previous = process.env.JRELEASER_BASEDIR;
    t.after(() => {
      if (previous === undefined) delete process.env.JRELEASER_BASEDIR;
      else process.env.JRELEASER_BASEDIR = previous;
    });

    const configFile = path.resolve('config project', 'jreleaser.yml');
    const input = 'input project';
    const argument = 'argument project';
    const env = 'environment project';

    for (const [args, baseDirectory, environment, expected, forwarded] of [
      ['--basedir "argument project"', input, env, argument],
      ['--basedir="argument project"', input, env, argument],
      ['-b "argument project"', input, env, argument],
      ['-b="argument project"', input, env, argument],
      ['-b"argument project"', input, env, argument],
      ['--basedir @@scope/project', input, env, '@scope/project'],
      ['-b "@@scope/my project"', input, env, '@scope/my project'],
      ['-b @@@scope', input, env, '@@scope'],
      ['--basedir=@@scope', input, env, '@@scope'],
      ['-b=@@scope', input, env, '@@scope'],
      ['-b@@scope', input, env, '@@scope'],
      ['', '@@scope', env, '@@scope'],
      [`--basedir "${path.resolve(argument)}"`, input, env, argument],
      ['', input, env, input],
      ['', path.resolve(input), env, input],
      ['', '.', env, '.'],
      ['', input, '', input],
      ['', '', env, env, []],
      ['', '', path.resolve(env), env, []],
      ['', '', '', '.', []],
      ['@release.args', '', '', '.', ['@release.args']],
      ['-ibapp', '', '', '.', ['-ibapp']],
      ['@release.args', '', env, env, ['@release.args']],
      ['-Djreleaser.basedir=app', '', env, 'app', [`-Djreleaser.basedir=${path.resolve('app')}`]],
    ] as const) {
      if (environment) process.env.JRELEASER_BASEDIR = environment;
      else delete process.env.JRELEASER_BASEDIR;
      const ctx = createContext(args, { command: 'release', baseDirectory, configFile, dryRun: true });
      const actual: string[] = [];
      const command = new JReleaserRelease({
        arg: (arg: string) => actual.push(arg),
        execSync: (options: { env: NodeJS.ProcessEnv }) => {
          assert.equal(options?.env?.JRELEASER_BASEDIR, path.resolve(expected), args);
          assert.equal(options.env.PATH, process.env.PATH);
          return { code: 0 };
        },
      } as unknown as ToolRunner);
      command.initialize(ctx);
      await command.exec();
      const options = forwarded ?? ['--basedir', path.resolve(expected)];
      assert.deepEqual(actual, ['release', ...options, '--dry-run', '--config-file', configFile], args);
      assert.equal(resolveBaseDirectory(ctx).baseDirectory, path.resolve(expected), args);
      assert.equal(process.env.JRELEASER_BASEDIR, environment || undefined);
    }
  });

  it('keeps explicit base directories in sync for init and template commands', async () => {
    const dir = fs.realpathSync(process.cwd());
    for (const [name, Handler] of [
      ['init', JReleaserInit],
      ['templateGenerate', JReleaserTemplateGenerate],
      ['templateEval', JReleaserTemplateEval],
    ] as const) {
      const command = new Handler({
        arg() {},
        execSync: (options: { env: NodeJS.ProcessEnv; cwd?: string }) => {
          assert.equal(options?.env?.JRELEASER_BASEDIR, dir, name);
          if (name === 'templateEval') assert.equal(options.cwd, dir);
          return { code: 0 };
        },
      } as unknown as ToolRunner);
      command.initialize(createContext('--basedir .', { command: name, baseDirectory: 'ignored' }));
      await command.exec();
    }
  });

  it('resolves template eval argument files from the task directory and preserves literal @ arguments', t => {
    const cwd = process.cwd();
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jreleaser-args-'));
    t.after(() => {
      process.chdir(cwd);
      fs.rmSync(root, { recursive: true, force: true });
    });
    process.chdir(root);
    fs.mkdirSync('sub');
    fs.writeFileSync('render options.args', '--overwrite');
    fs.writeFileSync('sub/extra.args', '--info');
    fs.writeFileSync('sub/reports', '--help');

    const command = new JReleaserTemplateEval({} as ToolRunner);
    const absolute = path.resolve('absolute.args');
    const args = `@"render options.args" @sub/extra.args @"${absolute}" @@literal @ -P name=@value --output-directory @reports --basedir sub`;
    command.initialize(createContext(args, { command: 'templateEval' }));
    assert.deepEqual(command.options, [
      'template',
      'eval',
      `@${path.resolve('render options.args')}`,
      `@${path.resolve('sub/extra.args')}`,
      `@${absolute}`,
      '@@literal',
      '@',
      '-P',
      'name=@value',
      '--output-directory',
      '@@reports',
      '--basedir',
      fs.realpathSync('sub'),
    ]);
  });

  it('resolves the effective relative -D in place without adding a competing --basedir', () => {
    const base = path.resolve('property dir');
    for (const [args, expected] of [
      ['-Djreleaser.basedir="property dir" -ibapp', [`-Djreleaser.basedir=${base}`, '-ibapp']],
      ['-D jreleaser.basedir="property dir" @release.args', ['-D', `jreleaser.basedir=${base}`, '@release.args']],
      ['-D=jreleaser.basedir="property dir"', [`-D=jreleaser.basedir=${base}`]],
      [
        '-Djreleaser.basedir=first -Djreleaser.basedir="property dir" -Dother=value',
        ['-Djreleaser.basedir=first', `-Djreleaser.basedir=${base}`, '-Dother=value'],
      ],
    ] as const) {
      const resolved = resolveBaseDirectory(createContext(args, { command: 'config' }));
      assert.equal(resolved.baseDirectory, base);
      assert.deepEqual(resolved.args, expected);
    }
  });

  it('keeps an explicit task or CLI base directory ahead of the system property', () => {
    const property = '-Djreleaser.basedir="property dir"';
    for (const [args, expected] of [
      [property, 'input'],
      [`${property} --basedir cli`, 'cli'],
    ]) {
      const ctx = createContext(args, { command: 'config', baseDirectory: 'input' });
      const { args: actual, baseDirectory } = resolveBaseDirectory(ctx);
      assert.equal(baseDirectory, path.resolve(expected));
      assert.deepEqual(actual, ['-Djreleaser.basedir=property dir', '--basedir', baseDirectory]);
    }
  });

  it('does not consume another option as a missing base directory', () => {
    const command = new JReleaserRelease({} as ToolRunner);
    assert.throws(() => command.initialize(createContext('--basedir --dry-run', { command: 'release' })), /--basedir/);
  });

  it('uses the working directory for auto-config without an explicit base directory', () => {
    const ctx = createContext('--auto-config -Djreleaser.basedir=ignored', { command: 'release' });
    assert.equal(resolveBaseDirectory(ctx).baseDirectory, process.cwd());
  });

  it('adds set-property only when properties input is supplied', () => {
    for (const [properties, expected] of [
      ['', []],
      ['project.version=1.2.3', ['--set-property', 'project.version=1.2.3']],
    ] as const) {
      const command = new JReleaserRelease({} as ToolRunner);
      command.initialize(
        createContext('', {
          command: 'release',
          baseDirectory: 'project',
          configFile: 'project/jreleaser.yml',
          properties,
        }),
      );
      assert.deepEqual(
        command.options,
        ['release', '--basedir', path.resolve('project'), '--config-file', 'project/jreleaser.yml', ...expected],
        `properties=${JSON.stringify(properties)}`,
      );
    }
  });

  it('passes the selected base directory once to init and template generate', () => {
    for (const [args, baseDirectory, expected] of [
      ['', '', []],
      ['', 'input dir', ['--basedir', path.resolve('input dir')]],
      ['-b "argument dir"', 'input dir', ['--basedir', path.resolve('argument dir')]],
    ] as const) {
      const init = new JReleaserInit({} as ToolRunner);
      init.initialize(createContext(args, { command: 'init', baseDirectory, initOverwrite: true }));
      assert.deepEqual(init.options, ['init', ...expected, '-o']);

      const generate = new JReleaserTemplateGenerate({} as ToolRunner);
      generate.initialize(
        createContext(args, {
          command: 'templateGenerate',
          baseDirectory,
          templateGenerateType: 'announcer',
          templateGenerateAnnouncer: 'slack',
          templateGenerateOverwrite: true,
        }),
      );
      assert.deepEqual(generate.options, ['template', 'generate', ...expected, '--announcer', 'slack', '--overwrite']);
    }
  });

  it('keeps packager output-directory independent of overwrite and snapshot flags', () => {
    for (const [overwrite, snapshot, expectedFlags] of [
      [false, false, []],
      [true, false, ['--overwrite']],
      [false, true, ['--snapshot']],
      [true, true, ['--overwrite', '--snapshot']],
    ] as const) {
      const command = new JReleaserTemplateGenerate({} as ToolRunner);
      command.initialize(
        createContext('', {
          command: 'templateGenerate',
          templateGenerateType: ' packager ',
          templateGenerateDistribution: ' app ',
          templateGeneratePackager: ' brew ',
          templateGenerateDistributionType: ' JAVA_BINARY ',
          templateGenerateOverwrite: overwrite,
          templateGenerateSnapshot: snapshot,
          templateGenerateOutputDirectory: ' /tmp/templates ',
          excludeDistribution: 'oldapp',
          excludePackager: 'scoop',
        }),
      );
      assert.deepEqual(
        command.options,
        [
          'template',
          'generate',
          '--distribution',
          'app',
          '--packager',
          'brew',
          '--distribution-type',
          'JAVA_BINARY',
          ...expectedFlags,
          '--output-directory',
          '/tmp/templates',
        ],
        `overwrite=${overwrite}, snapshot=${snapshot}`,
      );
    }
  });

  it('builds template generate announcer arguments', () => {
    const command = new JReleaserTemplateGenerate({} as ToolRunner);

    command.initialize(
      createContext('', {
        command: 'templateGenerate',
        templateGenerateType: 'announcer',
        templateGenerateAnnouncer: 'slack',
      }),
    );

    assert.deepEqual(command.options, ['template', 'generate', '--announcer', 'slack']);
  });

  it('adds the selected log level to template generate arguments', () => {
    for (const logLevel of ['debug', 'info', 'warn', 'quiet']) {
      const command = new JReleaserTemplateGenerate({} as ToolRunner);
      command.initialize(
        createContext('', {
          command: 'templateGenerate',
          templateGenerateType: 'announcer',
          templateGenerateAnnouncer: 'slack',
          logLevel,
        }),
      );
      assert.deepEqual(command.options, ['template', 'generate', '--announcer', 'slack', `--${logLevel}`]);
    }
  });

  it('builds template generate assembler arguments', () => {
    const command = new JReleaserTemplateGenerate({} as ToolRunner);

    command.initialize(
      createContext('', {
        command: 'templateGenerate',
        templateGenerateType: 'assembler',
        templateGenerateAssemblerType: 'archive',
        templateGenerateAssemblerName: 'app',
      }),
    );

    assert.deepEqual(command.options, [
      'template',
      'generate',
      '--assembler-type',
      'archive',
      '--assembler-name',
      'app',
    ]);
  });

  it('rejects missing required inputs for each template generate mode', () => {
    for (const [inputs, expectedError] of [
      [
        { templateGenerateType: 'packager', templateGenerateDistribution: 'app', templateGeneratePackager: '' },
        /templateGenerate packager mode requires distribution and packager/,
      ],
      [
        { templateGenerateType: 'announcer', templateGenerateAnnouncer: '' },
        /templateGenerate announcer mode requires templateGenerateAnnouncer/,
      ],
      [
        {
          templateGenerateType: 'assembler',
          templateGenerateAssemblerType: 'archive',
          templateGenerateAssemblerName: '',
        },
        /templateGenerate assembler mode requires templateGenerateAssemblerType and templateGenerateAssemblerName/,
      ],
    ] as const) {
      const command = new JReleaserTemplateGenerate({} as ToolRunner);
      assert.throws(
        () => command.initialize(createContext('', { command: 'templateGenerate', ...inputs })),
        expectedError,
        inputs.templateGenerateType,
      );
    }
  });

  it('allows custom arguments to bypass template generate mode validation', () => {
    const command = new JReleaserTemplateGenerate({} as ToolRunner);

    command.initialize(
      createContext('--announcer slack', {
        command: 'templateGenerate',
        templateGenerateType: 'packager',
        templateGenerateDistribution: '',
        templateGeneratePackager: '',
      }),
    );

    assert.deepEqual(command.options, ['template', 'generate', '--announcer', 'slack']);
  });

  it('keeps selected mode inputs when custom arguments are present', () => {
    const command = new JReleaserTemplateGenerate({} as ToolRunner);

    command.initialize(
      createContext('--snapshot', {
        command: 'templateGenerate',
        templateGenerateType: 'announcer',
        templateGenerateAnnouncer: 'slack',
      }),
    );

    assert.deepEqual(command.options, ['template', 'generate', '--snapshot', '--announcer', 'slack']);
  });

  it('keeps legacy template generate distribution and packager inputs working', () => {
    const command = new JReleaserTemplateGenerate({} as ToolRunner);

    command.initialize(
      createContext('', {
        command: 'templateGenerate',
        templateGenerateType: 'packager',
        distribution: 'app',
        packager: 'brew',
      }),
    );

    assert.deepEqual(command.options, ['template', 'generate', '--distribution', 'app', '--packager', 'brew']);
  });
});
