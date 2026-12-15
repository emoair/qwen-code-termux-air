import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { vendorPty } from './vendor.mjs';

async function fixture(t) {
  const dir = await mkdtemp(fileURLToPath(new URL('./.test-', import.meta.url)));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('offline input fails closed on a missing or corrupt tarball', async t => {
  const dist = await fixture(t);
  const tarball = join(dist, 'test.tgz');
  await assert.rejects(vendorPty(dist, tarball), { code: 'ENOENT' });
  await writeFile(tarball, 'bad archive');
  await assert.rejects(vendorPty(dist, tarball), /SHA-512 mismatch/);
});

test('ESM bundle can resolve the CJS package, Android ELF and license', async t => {
  const dist = await fixture(t);
  await writeFile(join(dist, 'package.json'), '{"type":"module"}');
  const dest = await vendorPty(dist);
  const require = createRequire(join(dist, 'cli.js'));
  assert.equal(require.resolve('./vendor/node-pty-android-arm64'), join(dest, 'lib/index.js'));
  assert.match(await readFile(join(dest, 'LICENSE'), 'utf8'), /MIT License/);
  const addon = await readFile(join(dest, 'prebuilds/android-arm64/pty.node'));
  assert.equal(addon.toString('ascii', 0, 4), '\x7fELF');
  assert.equal(addon[4], 2); // ELF64
  assert.equal(addon.readUInt16LE(18), 183); // EM_AARCH64
  assert.ok(addon.includes('napi_register_module_v1'));
});
