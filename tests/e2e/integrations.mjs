// Linux only. Stand-ins check the arguments to phone utilities. No audio,
// browser or system clipboard is used.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import os from 'node:os';

const root = resolve(import.meta.dirname, '../..');
const version = JSON.parse(readFileSync(join(root, 'package.json'))).version;
const dir = mkdtempSync(join(tmpdir(), 'air-tools-'));
const bin = join(dir, 'bin');
const pkg = join(dir, 'package');
const load = file => import(pathToFileURL(join(pkg, file)));
try {
  execFileSync('tar', ['-xzf', join(root, 'release/qwen-code-termux-air-' + version + '.tgz'), '-C', dir]);
  const { changes } = JSON.parse(readFileSync(join(pkg, 'termux-build.json')));
  mkdirSync(bin);
  for (const [name, script] of [
    ['termux-tts-speak', '/bin/cat > "$HOME/spoken"'],
    ['termux-clipboard-set', '/bin/cat > "$HOME/copied"'],
    ['termux-open-url', 'printf "%s" "$1" > "$HOME/opened"'],
  ]) writeFileSync(join(bin, name), '#!/bin/sh\n' + script + '\n', { mode: 0o700 });
  symlinkSync('/bin/sh', join(bin,'sh'));
  process.env = { HOME: dir, PREFIX: dir, PATH: bin };
  Object.defineProperty(process, 'platform', { value: 'android' });
  os.platform = () => 'android';
  syncBuiltinESMExports();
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
