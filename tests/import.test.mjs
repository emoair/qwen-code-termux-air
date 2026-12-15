import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync,
  symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { PassThrough } from 'node:stream';
import { importLegacy, offerLegacyImport } from '../runtime/import.mjs';

function fixture(t) {
  const home = mkdtempSync(join(tmpdir(), 'air-import-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const old = join(home, '.qwen');
  const chats = join(old, 'projects', '-home', 'chats');
  mkdirSync(chats, { recursive: true });
  const settings = '{ "$version": 4, "model": { "name": "示例" }, "modelProviders": {"openai":[{"id":"示例","baseUrl":"http://localhost:9000/v1","envKey":"LOCAL_TOKEN"}]} }\n';
  writeFileSync(join(old, 'settings.json'), settings);
  writeFileSync(join(old, 'oauth_creds.json'), 'not for export');
  writeFileSync(join(chats, 'old.jsonl'), '{"text":"中文"}\n');
  utimesSync(join(chats, 'old.jsonl'), 1234567890, 1234567890);
  writeFileSync(join(chats, 'old.title.json'), '{}');
  writeFileSync(join(chats, 'old.runtime.json'), '{"pid":9}');
  return { home, old, chats, settings, air: join(home, '.qwen-air') };
}

test('first import preserves bytes and ordering, excludes live state and refuses to merge', async t => {
  const { home, chats, settings, air } = fixture(t);
  const result = await importLegacy(home);
  assert.equal(result.chats, 1);
  assert.equal(result.verifiedFiles, 3);
  assert.equal(readFileSync(join(air, 'settings.json'), 'utf8'), settings);
  assert.deepEqual(readdirSync(air).sort(), ['projects', 'settings.json']);
  const copy = join(air, 'projects', '-home', 'chats');
  assert.deepEqual(readdirSync(copy).sort(), ['old.jsonl', 'old.title.json']);
  assert.equal(statSync(join(copy, 'old.jsonl')).mtimeMs, 1234567890000);
  writeFileSync(join(copy, 'old.jsonl'), 'new messages');
  await assert.rejects(importLegacy(home), /already exists/);
  assert.equal(readFileSync(join(chats, 'old.jsonl'), 'utf8'), '{"text":"中文"}\n');
  assert.equal(readFileSync(join(copy, 'old.jsonl'), 'utf8'), 'new messages');
});

test('refuses linked files without leaving partial history', { skip: process.platform === 'win32' }, async t => {
  const { home, chats, old } = fixture(t);
  symlinkSync(join(old, 'oauth_creds.json'), join(chats, 'bad.jsonl'));
  await assert.rejects(importLegacy(home), /symlink/);
  assert.deepEqual(readdirSync(home), ['.qwen']);
});

async function prompt({ home, air }, answer, overrides = {}) {
  const input = Object.assign(new PassThrough(), { isTTY: true });
  const output = Object.assign(new PassThrough(), { isTTY: true });
  let text = '';
  output.on('data', chunk => {
    text += chunk;
    if (chunk.toString().includes('[y/N]')) {
      queueMicrotask(() => answer === null ? input.end() : input.write(answer));
    }
  });
  const result = await offerLegacyImport({
    home, env: { QWEN_HOME: air, QWEN_RUNTIME_DIR: air }, args: [],
    input, output, stdout: output, ...overrides,
  });
  return { result, text };
}

for (const answer of ['y', ' YES ']) {
  test('interactive opt-in imports only once: ' + answer, async t => {
    const f = fixture(t);
    const { result, text } = await prompt(f, answer + '\r');
    assert.equal(result, 'imported');
    assert.match(text, /1 个会话，复制约需 \d+ B/);
    assert.match(text, /密钥和钩子/);
    assert.match(text, /含模型配置/);
    assert.doesNotMatch(text, /LOCAL_TOKEN|localhost:9000/);
    assert.equal(readFileSync(join(f.air, 'settings.json'), 'utf8'), f.settings);
    assert.deepEqual(await prompt(f, 'y\r'), { result: undefined, text: '' });
  });
}

for (const answer of ['', 'n', 'maybe']) {
  test('no copy without explicit consent: ' + JSON.stringify(answer), async t => {
    const f = fixture(t);
    assert.equal((await prompt(f, answer + '\r')).result, 'declined');
    assert.deepEqual(readdirSync(f.home), ['.qwen']);
  });
}

for (const answer of ['\x03', '\x04', null]) {
  test('abort startup on interrupt or EOF: ' + JSON.stringify(answer), async t => {
    const f = fixture(t);
    assert.equal((await prompt(f, answer)).result, 'cancelled');
    assert.deepEqual(readdirSync(f.home), ['.qwen']);
  });
}

test('skips commands, redirected streams, custom data paths and absent legacy data', async t => {
  const f = fixture(t);
  for (const overrides of [
    { args: ['--version'] }, { args: ['--termux-doctor'] }, { args: ['-p', 'hi'] },
    { input: {} }, { output: {} }, { stdout: {} },
    { env: { QWEN_HOME: f.old, QWEN_RUNTIME_DIR: f.air } },
    { env: { QWEN_HOME: f.air, QWEN_RUNTIME_DIR: f.old } },
    { env: { QWEN_HOME: f.air, QWEN_RUNTIME_DIR: f.air, QWEN_CODE_RELAUNCH_ARGS: '[]' } },
  ]) assert.deepEqual(await prompt(f, 'y\r', overrides), { result: undefined, text: '' });
  rmSync(f.old, { recursive: true });
  assert.deepEqual(await prompt(f, 'y\r'), { result: undefined, text: '' });
  mkdirSync(f.old);
  assert.deepEqual(await prompt(f, 'y\r'), { result: undefined, text: '' });
  mkdirSync(f.air);
  writeFileSync(join(f.old, 'settings.json'), '{}');
  assert.deepEqual(await prompt(f, 'y\r'), { result: undefined, text: '' });
  assert.deepEqual(readdirSync(f.air), []);
});
