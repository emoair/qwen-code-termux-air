import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep this script on the build host. Termux gets the verified runtime as files
// under vendor/, so npm never needs to fetch, compile or run a lifecycle script.
const name = '@mmmbuto/node-pty-android-arm64';
const version = '1.1.2';
const registryUrl = `https://registry.npmjs.org/${name}/-/node-pty-android-arm64-${version}.tgz`;
const integrity = '8ePAMNECp+uy2P+m7xULxIdyRlPtIebI4wWLoNvKjMfqCwpPxCpdD/gbDzXTSftWXtjHeEQTvQD7t/lS8geFNw==';
const addonSha256 = '660a3025230f6035b7b8c000e8cca6ca3992bedaa05f7b165e7c3a5f1ae8ec8a';
const cacheDir = fileURLToPath(new URL('./.cache/', import.meta.url));
const archive = join(cacheDir, `mmmbuto-node-pty-android-arm64-${version}.tgz`);

async function getArchive(tarball) {
  const source = tarball || archive;
  let data;
  let downloaded = false;
  try {
    data = await readFile(source);
  } catch (error) {
    if (tarball || error.code !== 'ENOENT') throw error;
    const response = await fetch(registryUrl, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status} fetching ${registryUrl}`);
    data = Buffer.from(await response.arrayBuffer());
    downloaded = true;
  }
  if (createHash('sha512').update(data).digest('base64') !== integrity) {
    throw new Error(`SHA-512 mismatch for ${name}@${version}, check ${source}`);
  }
  if (downloaded) {
    await mkdir(cacheDir, { recursive: true });
    await writeFile(archive, data);
  }
  return data;
}

export async function vendorPty(distDir, tarball = process.env.QWEN_PTY_TARBALL) {
  const data = await getArchive(tarball);
  const dest = resolve(distDir, 'vendor/node-pty-android-arm64');
  await mkdir(dest, { recursive: true });
  // Keep the package boundary, upstream LICENSE, README and relative loader paths.
  execFileSync('tar', ['-xzf', '-', '--strip-components=1'], { cwd: dest, input: data });
  const pkg = JSON.parse(await readFile(join(dest, 'package.json'), 'utf8'));
  if (pkg.name !== name || pkg.version !== version || Object.keys(pkg.dependencies ?? {}).length) {
    throw new Error(`Unexpected package metadata in ${dest}`);
  }
  const addon = await readFile(join(dest, 'prebuilds/android-arm64/pty.node'));
  if (createHash('sha256').update(addon).digest('hex') !== addonSha256) {
    throw new Error('Android PTY binary SHA-256 mismatch');
  }
  return dest;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw new Error('Usage: node tools/pty/vendor.mjs <distDir> [tarball]');
  console.log(await vendorPty(process.argv[2], process.argv[3]));
}
