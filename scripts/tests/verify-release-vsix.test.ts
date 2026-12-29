import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import AdmZip from 'adm-zip';

const script = path.resolve(__dirname, '../verify-release-vsix.js');
const manifest = 'extension.vsixmanifest';
const xml = `<PackageManifest xmlns="urn:vsix">
  <Metadata><Identity Publisher="JReleaser" Id="jreleaser-azure-devops-extension" Version="0.6.1"/></Metadata>
</PackageManifest>`;

function fixture(t: TestContext) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'jreleaser-vsix-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const zip = new AdmZip();
  zip.addFile(manifest, Buffer.from(xml));
  for (const name of ['JReleaserInstaller', 'JReleaserTask']) {
    zip.addFile(`tasks/${name}/task.json`, Buffer.from('{"version":{"Major":"0","Minor":6,"Patch":"1"}}'));
  }
  function run(ref = 'refs/tags/0.6.1', bytes = zip.toBuffer()) {
    fs.writeFileSync(path.join(cwd, 'extension.vsix'), bytes);
    return spawnSync(process.execPath, [script, 'extension.vsix'], {
      cwd,
      env: { ...process.env, BUILD_SOURCEBRANCH: ref },
      encoding: 'utf8',
    });
  }
  return { zip, run };
}

test('verifies both tag forms and reports the digest of the original VSIX', t => {
  const { zip, run } = fixture(t);
  const bytes = zip.toBuffer();
  const digest = createHash('sha256').update(bytes).digest('hex');
  for (const tag of ['0.6.1', 'v0.6.1']) {
    const result = run('refs/tags/' + tag, bytes);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), `Verified extension 0.6.1 VSIX, SHA-256 ${digest}`);
  }
});

test('rejects branches and unsupported release tags', t => {
  const { run } = fixture(t);
  for (const ref of ['refs/heads/0.6.1', 'refs/tags/0.6.1-rc.1']) {
    const result = run(ref);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Release builds require a tag/);
  }
});

for (const value of ['JReleaser', 'jreleaser-azure-devops-extension', '0.6.1']) {
  test(`rejects an extension identity with an incorrect value for ${value}`, t => {
    const { zip, run } = fixture(t);
    zip.updateFile(manifest, Buffer.from(xml.replace(value, 'other')));
    const result = run();
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Expected the JReleaser extension/);
  });
}

for (const name of ['JReleaserInstaller', 'JReleaserTask']) {
  test(`rejects a mismatched ${name} version`, t => {
    const { zip, run } = fixture(t);
    zip.updateFile(`tasks/${name}/task.json`, Buffer.from('{"version":{"Major":0,"Minor":6,"Patch":0}}'));
    const result = run();
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes(`${name} version 0.6.0 does not match 0.6.1`));
  });
}

test('rejects malformed task versions even if their string representation matches', t => {
  const { zip, run } = fixture(t);
  zip.updateFile('tasks/JReleaserInstaller/task.json', Buffer.from('{"version":{"Major":[0],"Minor":6,"Patch":1}}'));
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Invalid JReleaserInstaller version/);
});

test('rejects corrupt archives and malformed or missing manifests', t => {
  const { zip, run } = fixture(t);
  const corrupt = run(undefined, Buffer.from('not a zip'));
  assert.equal(corrupt.status, 1);
  assert.match(corrupt.stderr, /Invalid VSIX archive/);
  zip.updateFile(manifest, Buffer.from(xml.replace('</PackageManifest>', '')));
  const malformed = run();
  assert.equal(malformed.status, 1);
  assert.match(malformed.stderr, /Invalid XML in extension\.vsixmanifest/);
  zip.deleteFile(manifest);
  const missing = run();
  assert.equal(missing.status, 1);
  assert.ok(missing.stderr.includes('Missing VSIX entry: ' + manifest));
});

for (const name of ['JReleaserInstaller', 'JReleaserTask']) {
  test(`reports missing and malformed JSON for ${name}`, t => {
    const { zip, run } = fixture(t);
    const file = `tasks/${name}/task.json`;
    zip.updateFile(file, Buffer.from('{'));
    const malformed = run();
    assert.equal(malformed.status, 1);
    assert.ok(malformed.stderr.includes('Invalid JSON in ' + file));
    zip.deleteFile(file);
    const missing = run();
    assert.equal(missing.status, 1);
    assert.ok(missing.stderr.includes('Missing VSIX entry: ' + file));
  });
}

test('accepts UTF-8 BOMs and namespace-prefixed manifest elements', t => {
  const { zip, run } = fixture(t);
  const prefixed = xml.replace('xmlns=', 'xmlns:v=').replace(/<(\/?)([A-Z])/g, '<$1v:$2');
  zip.updateFile(manifest, Buffer.from('\ufeff' + prefixed));
  const file = 'tasks/JReleaserTask/task.json';
  zip.updateFile(file, Buffer.from('\ufeff' + zip.readAsText(file)));
  const result = run();
  assert.equal(result.status, 0, result.stderr);
});

test('accepts UTF-16 manifests in either byte order', t => {
  const { zip, run } = fixture(t);
  const le = Buffer.from('\ufeff<?xml version="1.0" encoding="UTF-16"?>' + xml, 'utf16le');
  for (const bytes of [le, Buffer.from(le).swap16()]) {
    zip.updateFile(manifest, bytes);
    const result = run();
    assert.equal(result.status, 0, result.stderr);
  }
});

test('checks the XML encoding declaration against the manifest bytes', t => {
  const { zip, run } = fixture(t);
  for (const [declared, actual, matches] of [
    ['utf-8', 'utf8', true],
    ['UTF-16LE', 'utf16le', true],
    ['UTF-16BE', 'utf16be', true],
    ['UTF-16', 'utf8', false],
    ['UTF-8', 'utf16le', false],
    ['UTF-16LE', 'utf16be', false],
    ['UTF-16BE', 'utf16le', false],
  ] as const) {
    const source = `<?xml version="1.0" encoding = '${declared}'?>${xml}`;
    const bytes = actual === 'utf8' ? Buffer.from(source) : Buffer.from(source, 'utf16le');
    zip.updateFile(manifest, actual === 'utf16be' ? bytes.swap16() : bytes);
    const result = run();
    assert.equal(result.status, matches ? 0 : 1, `${declared} on ${actual}: ${result.stderr}`);
    if (!matches) assert.match(result.stderr, /XML encoding mismatch in extension\.vsixmanifest/);
  }
});

test('rejects invalid UTF-8 even outside the fields used for version checks', t => {
  const { zip, run } = fixture(t);
  const file = 'tasks/JReleaserInstaller/task.json';
  const bytes = Buffer.from(zip.readAsText(file).replace('{', '{"name":"x",'));
  bytes[bytes.indexOf('x')] = 0xff;
  zip.updateFile(file, bytes);
  const result = run();
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes('Invalid encoding in ' + file));
});
