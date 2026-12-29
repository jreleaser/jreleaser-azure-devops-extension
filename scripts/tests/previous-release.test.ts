import assert from 'node:assert/strict';
import { test } from 'node:test';
import { previousRelease } from '../previous-release';

function release(tag_name: string, published_at = '2026-12-28T00:00:00Z') {
  return { tag_name, published_at, draft: false, prerelease: false };
}

test('skips tag-only versions, the current release, and unpublished or unrelated releases', async () => {
  const ancestors = new Set(['0.5.1', '0.6.0', '0.6.1', '0.6.2', '0.5.2', '0.5.3', '0.5.4', '0.5.5-rc.1']);
  const releases = [
    release('0.6.1'),
    release('0.6.2'),
    { ...release('0.5.2'), draft: true },
    { ...release('0.5.3'), prerelease: true },
    { ...release('0.5.4'), published_at: null },
    release('0.5.5-rc.1'),
    release('0.5.6'),
    release('0.5.1', '2026-12-27T00:00:00Z'),
  ];
  assert.equal(await previousRelease('v0.6.1', ancestors, async () => Response.json(releases)), '0.5.1');
});

test('selects by publication time across pages and preserves the original tag', async () => {
  const pages = [
    Array(99).fill(release('early-access')).concat(release('1.9.1')),
    [release('v1.9.0', '2026-12-29T00:00:00Z')],
  ];
  const result = await previousRelease('1.10.0', new Set(['1.9.1', 'v1.9.0']), async url => {
    const page = new URL(String(url)).searchParams.get('page');
    return Response.json(pages[Number(page) - 1]);
  });
  assert.equal(result, 'v1.9.0');
});

test('stops when GitHub cannot provide a published baseline', async () => {
  const tags = new Set(['0.6.0']);
  await assert.rejects(
    previousRelease('0.6.1', tags, async () => Response.json([])),
    /No earlier published/,
  );
  await assert.rejects(
    previousRelease('0.6.1', tags, async () => new Response(null, { status: 403 })),
    /HTTP 403/,
  );
});
