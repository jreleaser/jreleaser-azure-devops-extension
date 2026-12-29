import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

interface ExecutionReport {
  command: string;
  dryRun: boolean;
  values: Record<string, string>;
  checksums?: string;
  changelog?: string;
}

const fields = [
  ['Version', 'projectVersion'],
  ['Release', 'releaseName'],
  ['Tag', 'tagName'],
  ['Previous tag', 'previousTagName'],
  ['Branch', 'releaseBranch'],
  ['Commit', 'commitShortHash'],
  ['Snapshot', 'projectSnapshot'],
] as const;

// Values can contain commit messages or filenames. Do not let them introduce Markdown, HTML or table cells.
function literal(value: string): string {
  if (
    /(?:\b(?:gh[pousr]_|github_pat_)\w{10,}|\bbearer\s+\S+|(?:password|secret|token|passphrase|api[_-]?key)\s*[:=]\s*\S+|-----BEGIN .*PRIVATE KEY-----)/i.test(
      value,
    )
  ) {
    return '[redacted]';
  }
  const text = value
    .replace(/[\x00-\x1f\x7f\u2028\u2029]/g, ' ')
    .replace(/`/g, 'ˋ')
    .replace(/\|/g, '¦')
    .trim();
  if (!text) return '—';
  return '`' + (text.length > 200 ? text.slice(0, 199) + '…' : text) + '`';
}

function artifactRows(text: string) {
  const rows: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^([\da-f]{64}) [ *](.+)$/i.exec(line);
    if (!match) continue;
    if (rows.length === 20) {
      rows.push('| … | Additional files omitted |');
      break;
    }
    const [, hash, name] = match;
    rows.push(`| ${literal(name)} | ${literal(hash.slice(0, 12) + '…' + hash.slice(-8))} |`);
  }
  return rows;
}

function prose(value: string) {
  const safe = literal(value);
  // Leave ordinary prose readable. Keep links, HTML, mentions and other markup inert.
  return /^[\p{L}\p{N}\p{M}\p{So} ,.'()?!-]+$/u.test(value) && safe === '`' + value + '`' ? value : safe;
}

function changeLine(line: string) {
  const commit = /^([a-f0-9]{7,40}) (?:\*\*([\w.-]+)\*\*: )?(.+)$/i.exec(line);
  if (!commit) return prose(line);
  const [, hash, scope, message] = commit;
  return literal(hash) + (scope ? ' **' + scope + '**:' : '') + ' ' + prose(message);
}

function changelogExcerpt(text: string): string[] {
  // Keep headings and list structure, but never render raw markup from commits.
  if (/-----BEGIN .*PRIVATE KEY-----/.test(text)) return ['_Sensitive changelog omitted._'];
  const lines: string[] = [];
  let count = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^#+\s+changelog$/i.test(line)) continue;
    if (count++ >= 20) {
      lines.push('', '_Additional changes omitted._');
      break;
    }
    const heading = /^#{1,6}\s+(.+)/.exec(line);
    if (heading) lines.push('', '#### ' + prose(heading[1]), '');
    else lines.push((/^[-*+]\s+/.test(line) ? '- ' : '') + changeLine(line.replace(/^[-*+]\s+/, '')));
  }
  return lines;
}

export function renderSummary({ command, dryRun, values, checksums, changelog }: ExecutionReport): string {
  const project = values.projectName ? ' · ' + literal(values.projectName) : '';
  const lines = [
    '## JReleaser' + project,
    '',
    `**${dryRun ? 'Dry run completed' : 'Command succeeded'}** · ${literal(
      command === 'fullRelease' ? 'full-release' : command,
    )}`,
  ];
  const rows = fields.filter(([, key]) => values[key]).map(([label, key]) => `| ${label} | ${literal(values[key])} |`);
  if (rows.length) lines.push('', '| Release information | Value |', '| --- | --- |', ...rows);
  const artifacts = artifactRows(checksums || '');
  if (artifacts.length) lines.push('', '### Artifacts', '', '| File | SHA-256 |', '| --- | --- |', ...artifacts);
  const notes = changelogExcerpt(changelog || '');
  if (notes.length) lines.push('', '### Changelog', '', ...notes);
  return lines.join('\n') + '\n';
}

export function publishSummary(report: ExecutionReport, upload: (file: string) => void) {
  const root = process.env.AGENT_TEMPDIRECTORY || os.tmpdir();
  // The agent reads this asynchronously. Keep each file until the job's temp cleanup.
  const dir = fs.mkdtempSync(path.join(root, 'jreleaser-summary-'));
  const file = path.join(dir, `JReleaser-${report.command}.md`);
  fs.writeFileSync(file, renderSummary(report), { mode: 0o600 });
  upload(file);
}
