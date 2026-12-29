// Linux only. Stand-ins check the arguments to phone utilities. No audio,
// browser or system clipboard is used.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = resolve(import.meta.dirname, '../..');
const version = JSON.parse(readFileSync(join(root, 'package.json'))).version;
const dir = mkdtempSync(join(tmpdir(), 'air-tools-'));
const bin = join(dir, 'bin');
const pkg = join(dir, 'package');
const load = file => import(pathToFileURL(join(pkg, file)));
try {
  execFileSync('tar', ['-xzf', join(root, 'release/qwen-code-termux-air-' + version + '.tgz'), '-C', dir]);
  const { changes } = JSON.parse(readFileSync(join(pkg, 'termux-build.json')));
  // Run the new backup command through the launcher, without a QWEN_HOME override.
  // A regression to the original CLI home would silently save the wrong context.
  const repo = join(dir, 'snapshots');
  const repositoryId = '1'.repeat(32);
  const restored = join(dir, 'restored');
  mkdirSync(repo);
  for (const home of ['.qwen', '.qwen-air']) {
    mkdirSync(join(dir, home));
    writeFileSync(join(dir, home, 'QWEN.md'), home);
    writeFileSync(join(dir, home, 'oauth_creds.json'), '{}');
  }
  const backup = (...args) => execFileSync(process.execPath, [
    '--require', join(import.meta.dirname, 'backup-stat.cjs'), join(pkg, 'cli-entry.js'),
    'backup', ...args, '--key-file', join(dir, 'key'), '--repository-id', repositoryId,
  ], {
    cwd: dir, encoding: 'utf8', timeout: 60000,
    env: { HOME: dir, PATH: process.env.PATH, QWEN_CODE_MODELS_DEV_REFRESH: 'off' },
  });
  backup('init', '--to', repo, '--generate-key');
  const { snapshotId } = JSON.parse(backup('create', '--to', repo));
  backup('restore', snapshotId, '--from', repo, '--to', restored);
  assert.deepEqual(readdirSync(restored), ['QWEN.md']);
  assert.equal(readFileSync(join(restored, 'QWEN.md'), 'utf8'), '.qwen-air');
  console.log('PASS local backup restores only the Air context and excludes credentials');

  await import('./backup-stat.cjs');
  const { createBackupScheduler } = await load(changes['backup-scheduled']);
  const air = join(dir, '.qwen-air');
  const scheduler = createBackupScheduler([{
    id: 'test', name: 'Test', type: 'directory', intervalMinutes: 60,
    directory: repo, repositoryId, includeSessions: false,
    loadRecoveryKey: async () => readFileSync(join(dir, 'key')),
  }], { qwenHome: air, runtimeRoot: air, memoryRoot: air });
  scheduler.start();
  assert.equal(scheduler.run('test'), 'accepted');
  await scheduler.close();
  assert.equal(scheduler.list()[0].status, 'idle');
  console.log('PASS scheduled local backup');

  const { Directories } = await load('chunks/air-backup.mjs');
  const { DirectoryBackupStorage } = await load(changes['backup-dirs']);
  const airDirs = new Directories();
  try {
    const storage = await DirectoryBackupStorage.open({ directory: repo, repositoryId, protectedRoots: [], airDirs });
    const snapshots = join(repo, 'qwen-code', repositoryId, 'snapshots');
    assert.equal((await storage.list('snapshots/')).keys.length, 2);
    renameSync(snapshots, snapshots + '-original');
    mkdirSync(snapshots);
    await assert.rejects(storage.list('snapshots/'), /Backup directory changed/);
    console.log('PASS replacing a pinned directory is still rejected');
  } finally {
    airDirs.close();
  }

  mkdirSync(bin);
  for (const [name, script] of [
    ['termux-tts-speak', '/bin/cat > "$HOME/spoken"'],
    ['termux-clipboard-set', '/bin/cat > "$HOME/copied"'],
    ['termux-open-url', 'printf "%s" "$1" > "$HOME/opened"'],
  ]) writeFileSync(join(bin, name), '#!/bin/sh\n' + script + '\n', { mode: 0o700 });
  symlinkSync('/bin/sh', join(bin,'sh'));
  process.env = { HOME: dir, PREFIX: dir, PATH: bin };
  const { initialize } = await load('termux.mjs');
  initialize();
  assert.equal(process.env.QWEN_AIR_TTS_PATH, '');
  process.env.QWEN_AIR_TTS = '1';
  initialize();
  assert.equal(process.env.QWEN_AIR_TTS_PATH, join(bin,'termux-tts-speak'));
  const { TtsNotificationTool } = await load('chunks/tts.mjs');
  const tool = new TtsNotificationTool();
  assert.throws(() => tool.build({message: 'x'.repeat(201)}));
  const message = '测试 "$HOME" and $(echo test) stay literal';
  const invocation = tool.build({message});
  assert.equal(await invocation.getDefaultPermission(), 'ask');
  const result = await invocation.execute(new AbortController().signal);
  assert.equal(result.error, undefined);
  assert.equal(readFileSync(join(dir, 'spoken'), 'utf8'), message + '\n');
  await (await load(changes.clipboard)).copyToClipboard(message);
  assert.equal(readFileSync(join(dir, 'copied'), 'utf8'), message);
  const url = 'https://example.invalid/?a=123&b=456';
  await (await load(changes.browser)).openBrowserSecurely(url);
  assert.equal(readFileSync(join(dir, 'opened'), 'utf8'), url);
  console.log('PASS opt-in TTS, literal stdin, clipboard and browser adapter stubs');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
