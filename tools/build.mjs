// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { chmodSync, readdirSync, readFileSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, writeFileSync,
  realpathSync, renameSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { vendorPty } from './pty/vendor.mjs';
import { patchBundle } from './patch.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const version = JSON.parse(readFileSync(join(root, 'package.json'))).version;
const upstream = {
  version: '0.34.0',
  commit: 'ac7a7aeb3d9dde2ff0873951d12c327bd5a7d14d',
  integrity: 'APGGt3T2iHlf9Tov/sfLG73NLInu4yagMzkVepmUxzC7jWhlMbylQSzqoJA/2JEla4J83lljR3x9UVvK5VBjLw==',
};
const cache = join(root, '.cache');
const release = join(root, 'release');
mkdirSync(join(cache, 'official'), { recursive: true });
mkdirSync(release, { recursive: true });
const src = process.env.QWEN_TARBALL
  ? resolve(process.env.QWEN_TARBALL)
  : join(cache, 'official', 'qwen-code-qwen-code-' + upstream.version + '.tgz');
const hash = (algo, file, enc = 'hex') => createHash(algo).update(readFileSync(file)).digest(enc);
if (!existsSync(src) && !process.env.QWEN_TARBALL) {
  const response = await fetch('https://registry.npmjs.org/@qwen-code/qwen-code/-/qwen-code-' + upstream.version + '.tgz',
    { signal: AbortSignal.timeout(240000) });
  if (!response.ok) throw new Error('Registry HTTP ' + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash('sha512').update(bytes).digest('base64') !== upstream.integrity) throw new Error('Download integrity failure');
  writeFileSync(src, bytes);
}
if (hash('sha512', src, 'base64') !== upstream.integrity) throw new Error('Unexpected upstream SHA-512');
const stage = mkdtempSync(join(cache, 'stage-'));
const dir = join(stage, 'package');
execFileSync('tar', ['-xzf', src, '-C', stage]);
const manifest = join(dir, 'package.json');
const pkg = JSON.parse(readFileSync(manifest));
if (pkg.name !== '@qwen-code/qwen-code' || pkg.version !== upstream.version ||
  Object.keys(pkg.dependencies ?? {}).length) throw new Error('Upstream changed, review dependencies');
await vendorPty(dir);
const audit = patchBundle(dir, pkg, version);
for (const file of [...audit.modified, 'doctor.mjs', 'termux.mjs', 'import.mjs', 'update.mjs', 'chunks/tts.mjs', 'chunks/air-backup.mjs']) {
  execFileSync(process.execPath, ['--check', join(dir, file)]);
}
const output = {
  name: 'qwen-code-termux-air', version,
  description: 'Independent offline Termux arm64 port of Qwen Code',
  repository: { type: 'git', url: 'git+https://github.com/emoair/qwen-code-termux-air.git' },
  license: 'Apache-2.0', private: true,
  type: 'module', bin: { 'qwen-air': 'cli-entry.js' },
  main: pkg.main, engines: pkg.engines, config: pkg.config,
  files: [...pkg.files.filter(f => !f.startsWith('opentui-assets/')),
    'NOTICE', 'README.en.md', 'README.upstream.md', 'termux.mjs', 'doctor.mjs', 'import.mjs', 'update.mjs', 'termux-build.json'],
};
copyFileSync(join(dir, 'README.md'), join(dir, 'README.upstream.md'));
for (const file of ['NOTICE','README.md','README.en.md']) copyFileSync(join(root, file), join(dir, file));
const save = (file, data) => writeFileSync(file, JSON.stringify(data,null,2) + '\n');
save(manifest, output);
save(join(dir, 'termux-build.json'), { version, upstream, ...audit });
// DrvFS may mark every source file executable. Normalize a Linux release
// before npm pack so a clean Git checkout produces the same archive.
if (process.platform !== 'win32') {
  for (const file of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const path = join(file.parentPath, file.name);
    const executable = path === join(dir, 'cli-entry.js') || path === join(dir, 'cli.js');
    chmodSync(path, executable ? 0o755 : 0o644);
  }
}
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run via npm run build');
const packed = JSON.parse(execFileSync(process.execPath, [npm, 'pack', '--offline',
  '--ignore-scripts', '--pack-destination', stage, '--json'], {cwd: dir, maxBuffer: 8e6}))[0];
const names = new Set(packed.files.map(f => f.path));
for (const f of ['cli-entry.js','cli.js','web-shell/index.html','web-shell/sw.js',
    'generated-ui/app.html', 'mem0/main.js', 'execution-worker.js', 'vendor/tree-sitter/tree-sitter-bash.wasm',
    'vendor/node-pty-android-arm64/prebuilds/android-arm64/pty.node',
    'vendor/node-pty-android-arm64/LICENSE', 'vendor/node-pty-android-arm64/lib/index.js',
    'LICENSE','NOTICE','chunks/tts.mjs','chunks/air-backup.mjs','doctor.mjs','termux.mjs','import.mjs','update.mjs',...audit.modified]) {
  if (!names.has(f)) throw new Error('Missing from npm pack: ' + f);
}
if ([...names].some(f => f.startsWith('opentui-assets/'))) throw new Error('Unexpected desktop assets');
if (packed.filename !== output.name + '-' + version + '.tgz') throw new Error('Unexpected archive name');
const digest = hash('sha256', join(stage, packed.filename));
renameSync(join(stage, packed.filename), join(release, packed.filename));
writeFileSync(join(release, packed.filename + '.sha256'), digest + '  ' + packed.filename + '\n');
copyFileSync(join(root, 'README.md'), join(release, '安装说明.md'));
copyFileSync(join(root, 'README.en.md'), join(release, 'INSTALL.en.md'));
save(join(cache, 'last-build.json'), { filename: packed.filename, digest, ...audit });
if (dirname(realpathSync(stage)) === realpathSync(cache)) {
  rmSync(stage, {recursive: true, maxRetries: 3});
}
console.log({ archive: packed.filename, digest, bytes: packed.size,
  unpacked: packed.unpackedSize, files: packed.entryCount });
