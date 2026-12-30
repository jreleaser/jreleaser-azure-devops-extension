import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, it } from 'node:test';

describe('JReleaserInstaller L0 Suite', () => {
  for (const [scenario, description] of [
    ['miss', 'verifies the download before caching and publishing the bin directory'],
    ['incomplete', 'downloads and verifies an archive missing from the cache directory'],
    ['corrupt', 'replaces a corrupt cached archive after checking the download checksum'],
    ['broken', 'recovers from a cached executable that fails verification'],
    ['hit', 'installs a cached pinned version without a release lookup'],
    ['latest', 'resolves latest before reusing its cached archive'],
  ]) {
    it(description, t => {
      const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'jreleaser-install-'));
      t.after(() => fs.rmSync(tempDirectory, { recursive: true, force: true }));
      const fixture = path.join(__dirname, 'fixtures/L0InstallJReleaserSuccess.js');
      const stdout = execFileSync(process.execPath, [fixture, scenario], {
        env: { ...process.env, AGENT_TOOLSDIRECTORY: tempDirectory, AGENT_TEMPDIRECTORY: tempDirectory },
        encoding: 'utf8',
        timeout: 10000,
      });
      assert.match(stdout, /^JRELEASER_INSTALL_VERIFIED$/m);
      assert.doesNotMatch(stdout, /##vso\[task\.complete result=Failed[;\]]/);
    });
  }
});
