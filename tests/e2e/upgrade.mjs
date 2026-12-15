// Linux or WSL. Both npm and the update command must work with an empty
// offline cache, including a non-default prefix and a path containing spaces.
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { createHash } from 'node:crypto';

const root = resolve(import.meta.dirname, '../..');
const dir = mkdtempSync(join(tmpdir(), 'air-upgrade-'));
const prefix = join(dir, 'private npm');
const bin = join(prefix, 'bin');
const cli = join(bin, 'qwen-air');
const pkg = 'qwen-code-termux-air';
const version = JSON.parse(readFileSync(join(root, 'package.json'))).version;
const current = join(root, 'release', pkg + '-' + version + '.tgz');
const env = {
  PATH: dirname(process.execPath) + ':/usr/bin:/bin', HOME: dir,
  npm_config_cache: join(dir, 'empty-cache'), npm_config_offline: 'true',
  npm_config_registry: 'http://127.0.0.1:1', NODE_DISABLE_COMPILE_CACHE: '1',
};
const run = (file, args, expected = 0) => {
  const result = spawnSync(file, args, { cwd: dir, env, encoding: 'utf8', timeout: 60000 });
  assert.ifError(result.error);
  assert.equal(result.status, expected, result.stdout + result.stderr);
  return result.stdout + result.stderr;
};
try {
  mkdirSync(bin, { recursive: true });
  const protectedPaths = ['.qwen/settings.json', '.qwen-air/settings.json', 'private npm/bin/qwen'];
  for (const path of protectedPaths) {
    mkdirSync(dirname(join(dir, path)), {recursive:true});
    writeFileSync(join(dir, path), 'untouched');
  }
  run('npm', ['install','--prefix',prefix,'-g','--offline','--ignore-scripts','--no-audit','--no-fund',current]);
  assert.equal(run(cli, ['--version']).trim(), version);
  assert.match(run(cli, ['--help']), /Usage: qwen-air/);
  assert.match(run(cli, ['update', current], 1), /Expected a version newer/);
  const next = version.replace(/\d+$/, v => String(Number(v) + 1));
  const stage = join(dir, 'package');
  mkdirSync(stage);
  const tgz = join(dir, 'update test.tgz');
  const make = name => {
    writeFileSync(join(stage, 'package.json'), JSON.stringify({name, version: next, bin:{'qwen-air':'cli-entry.js'}}));
    writeFileSync(join(stage, 'cli-entry.js'), '#!/usr/bin/env node\nconsole.log(' + JSON.stringify(next) + ')\n', {mode: 0o755});
    run('tar', ['-czf', tgz, 'package']);
  };
  make('unrelated-package');
  assert.match(run(cli, ['update',tgz], 1), /Expected a standalone/);
  make(pkg);
  writeFileSync(tgz + '.sha256', '00');
  assert.match(run(cli, ['update',tgz], 1), /SHA-256 mismatch/);
  assert.equal(run(cli, ['--version']).trim(), version);
  writeFileSync(tgz + '.sha256', createHash('sha256').update(readFileSync(tgz)).digest('hex'));
  assert.match(run(cli, ['update',tgz]), /Installed qwen-air/);
  assert.equal(run(cli, ['--version']).trim(), next);
  for (const path of protectedPaths) assert.equal(readFileSync(join(dir, path), 'utf8'), 'untouched');
  console.log('PASS offline install, same-version / wrong-package / checksum rejection, local fixture upgrade, both homes and old bin untouched');
} finally {
  rmSync(dir, {recursive:true,force:true});
}
