// SPDX-License-Identifier: Apache-2.0
// Invoked only by an explicit "qwen-air update <local.tgz>".
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

const name = 'qwen-code-termux-air';
const read = path => readFileSync(path, 'utf8');
function newer(next, current) {
  const parts = value => {
    const m = /^(\d+)\.(\d+)\.(\d+)-termux\.(\d+)$/.exec(value);
    if (!m) throw new Error('Unsupported Air version: ' + value);
    return m.slice(1).map(Number);
  };
  const old = parts(current);
  const values = parts(next);
  for (let i = 0; i < values.length; i++) {
    if (values[i] !== old[i]) return values[i] > old[i];
  }
  return false;
}

export async function updateLocal(file) {
  const dir = import.meta.dirname;
  const prefix = resolve(dir, '../../..');
  if (join(prefix, 'lib', 'node_modules', name) !== dir) {
    throw new Error('Use npm install -g --offline --ignore-scripts with the original prefix.');
  }
  const path = resolve(file);
  if (!path.endsWith('.tgz') || !statSync(path).isFile()) throw new Error('Expected a local npm .tgz file');
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  const sha = hash.digest('hex');
  if (existsSync(path + '.sha256') && read(path + '.sha256').trim().split(/\s+/)[0] !== sha) {
    throw new Error('Archive SHA-256 mismatch');
  }
  const current = JSON.parse(read(join(dir, 'package.json'))).version;
  const pkg = JSON.parse(execFileSync('tar', ['-xOzf', path, 'package/package.json'],
    { encoding: 'utf8', maxBuffer: 128 * 1024 }));
  if (pkg.name !== name || pkg.bin?.['qwen-air'] !== 'cli-entry.js' ||
      Object.keys(pkg.bin).length !== 1 || pkg.scripts || pkg.dependencies || pkg.optionalDependencies) {
    throw new Error('Expected a standalone Termux Air package');
  }
  if (!newer(pkg.version, current)) throw new Error('Expected a version newer than ' + current);
  console.log('Updating qwen-air ' + current + ' -> ' + pkg.version + ' (SHA-256 ' + sha + ')');
  execFileSync('npm', ['install', '-g', '--prefix', prefix, '--offline', '--ignore-scripts',
    '--no-audit', '--no-fund', path], { stdio: 'inherit' });
  const installed = JSON.parse(read(join(dir, 'package.json')));
  if (installed.version !== pkg.version) throw new Error('Unexpected installed version');
  console.log('Installed qwen-air ' + installed.version);
}
