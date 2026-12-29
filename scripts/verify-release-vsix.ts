import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { DOMParser, onWarningStopParsing } from '@xmldom/xmldom';
import AdmZip from 'adm-zip';
import { releaseVersion, tasks, type TaskVersion } from './release-version';

function parse<T>(message: string, action: () => T): T {
  try {
    return action();
  } catch (error) {
    throw new Error(`${message}: ${error instanceof Error ? error.message : error}`);
  }
}

function encoding(bytes: Buffer) {
  // UTF-16 may start with a BOM or an XML/JSON opening character and a zero byte.
  const [first, second] = bytes;
  if ((first === 0xff && second === 0xfe) || second === 0) return 'utf-16le';
  if ((first === 0xfe && second === 0xff) || first === 0) return 'utf-16be';
  return 'utf-8';
}

function verify(file: string, ref: string) {
  const prefix = 'refs/tags/';
  const version = ref.startsWith(prefix) && releaseVersion(ref.slice(prefix.length));
  if (!version) throw new Error('Release builds require a tag in the form X.Y.Z or vX.Y.Z.');

  const bytes = fs.readFileSync(file);
  const vsix = parse('Invalid VSIX archive', () => new AdmZip(bytes));
  function read(name: string) {
    const entry = vsix.readFile(name);
    if (!entry) throw new Error(`Missing VSIX entry: ${name}`);
    const charset = encoding(entry);
    const text = parse(`Invalid encoding in ${name}`, () => new TextDecoder(charset, { fatal: true }).decode(entry));
    return { text, charset };
  }

  const parser = new DOMParser({ onError: onWarningStopParsing });
  const { text: xml, charset } = read('extension.vsixmanifest');
  const manifest = parse('Invalid XML in extension.vsixmanifest', () => parser.parseFromString(xml, 'application/xml'));
  const first = manifest.firstChild;
  if (first?.nodeName === 'xml') {
    const declared = first.nodeValue?.match(/\bencoding\s*=\s*["']([^"']+)["']/)?.[1].toLowerCase();
    const genericUtf16 = declared === 'utf-16' && charset.startsWith('utf-16');
    if (declared && declared !== charset && !genericUtf16) {
      throw new Error(`XML encoding mismatch in extension.vsixmanifest: declared ${declared}, detected ${charset}.`);
    }
  }
  const metadata = Array.from(manifest.documentElement?.children ?? []).find(node => node.localName === 'Metadata');
  const identity = metadata && Array.from(metadata.children).find(node => node.localName === 'Identity');
  if (
    identity?.getAttribute('Publisher') !== 'JReleaser' ||
    identity.getAttribute('Id') !== 'jreleaser-azure-devops-extension' ||
    identity.getAttribute('Version') !== version
  ) {
    throw new Error(`Expected the JReleaser extension at version ${version}.`);
  }

  for (const task of tasks) {
    const name = `tasks/${task}/task.json`;
    const { text: json } = read(name);
    const data = parse(`Invalid JSON in ${name}`, () => JSON.parse(json));
    const { Major, Minor, Patch }: TaskVersion = data?.version ?? {};
    const parts = [Major, Minor, Patch];
    if (!parts.every(part => typeof part === 'string' || Number.isInteger(part))) {
      throw new Error(`Invalid ${task} version.`);
    }
    const actual = parts.join('.');
    if (actual !== version) throw new Error(`${task} version ${actual} does not match ${version}.`);
  }

  console.log(`Verified extension ${version} VSIX, SHA-256 ${createHash('sha256').update(bytes).digest('hex')}`);
}

verify(process.argv[2], process.env.BUILD_SOURCEBRANCH ?? '');
