import * as assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, it } from 'node:test';
import { getGithubToken } from '../githubConnection';

describe('GitHub App service connection', () => {
  it('declares an optional GitHub App input for the two release commands', () => {
    const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../task.json'), 'utf8'));
    const input = manifest.inputs.find((v: { name: string }) => v.name === 'githubConnection');
    assert.equal(input.required, false);
    assert.equal(input.type, 'connectedService:github:InstallationToken');
    assert.equal(input.visibleRule, 'command = release || command = fullRelease');
  });

  it('accepts both runtime schemes and registers the secret before returning it', () => {
    for (const scheme of ['Token', 'InstallationToken']) {
      for (const key of ['AccessToken', 'accessToken']) {
        const masked: string[] = [];
        const result = getGithubToken('endpoint', {
          getEndpointAuthorization: id => {
            assert.equal(id, 'endpoint');
            return { scheme, parameters: { [key]: 'fixture' } };
          },
          setSecret: value => masked.push(value),
        });
        assert.deepEqual(masked, ['fixture']);
        assert.equal(result, 'fixture');
      }
    }
  });

  it('does not expose SDK errors, invalid schemes or unusable credentials', () => {
    for (const getEndpointAuthorization of [
      () => {
        throw new Error('malformed fixture');
      },
      () => undefined,
      () => ({ scheme: 'fixture', parameters: { AccessToken: 'fixture' } }),
      ...['', ' ', '$(fixture)', 'fixture\nfoo', undefined].map(AccessToken => () => ({
        scheme: 'Token',
        parameters: { AccessToken },
      })),
    ]) {
      assert.throws(
        () => getGithubToken('endpoint', { getEndpointAuthorization, setSecret: () => assert.fail() }),
        (e: Error) => /GitHub/.test(e.message) && !e.message.includes('fixture'),
      );
    }
  });

  // Run the compiled entry point with the real SDK in an isolated process. Only the CLI is stubbed.
  for (const [command, mode] of [
    ['release', 'environment'],
    ['release', 'connection'],
    ['fullRelease', 'connection'],
    ['release', 'missing'],
    ['env', 'disallowed'],
  ]) {
    it(`${command} with ${mode} authentication`, () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'invoker-auth-'));
      try {
        const env: NodeJS.ProcessEnv = {
          PATH: process.env.PATH,
          SYSTEMROOT: process.env.SYSTEMROOT,
          AGENT_TEMPDIRECTORY: dir,
          INPUT_COMMAND: command,
          INPUT_BASEDIRECTORY: dir,
          JRELEASER_GITHUB_TOKEN: 'legacy-fixture',
        };
        if (mode !== 'environment') env.INPUT_GITHUBCONNECTION = 'test-id';
        if (mode !== 'missing') {
          env['ENDPOINT_AUTH_test-id'] = JSON.stringify({
            scheme: 'Token',
            parameters: { AccessToken: 'app-fixture' },
          });
        }
        const code = `
          const sdk = require(${JSON.stringify(require.resolve('azure-pipelines-task-lib/task'))});
          sdk.which = () => 'jreleaser';
          const args = [];
          sdk.tool = () => ({
            arg: value => args.push(value),
            execSync: ({env}) => {
              console.log('CLI_RAN');
              if (env.JRELEASER_GITHUB_TOKEN === '${mode === 'connection' ? 'app' : 'legacy'}-fixture' &&
                  process.env.JRELEASER_GITHUB_TOKEN === 'legacy-fixture' &&
                  env.JRELEASER_BASEDIR === process.env.AGENT_TEMPDIRECTORY &&
                  !args.some(arg => arg.includes('fixture'))) console.log('ENV_OK');
              return {code: 0};
            }
          });
          require(${JSON.stringify(require.resolve('../jreleaserTask'))});
        `;
        const result = spawnSync(process.execPath, ['-e', code], { cwd: dir, env, encoding: 'utf8' });
        const output = result.stdout + result.stderr;
        const fails = mode === 'missing' || mode === 'disallowed';
        assert.equal(result.status, 0);
        assert.equal(output.includes('CLI_RAN'), !fails);
        assert.equal(output.includes('ENV_OK'), !fails);
        assert.equal(output.includes('result=Failed'), fails);
        assert.equal(output.replace(/^##vso\[task\.setsecret[^\n]*/gm, '').includes('fixture'), false);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  }
});
