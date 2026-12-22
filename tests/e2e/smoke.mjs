// SPDX-License-Identifier: Apache-2.0
// Linux/WSL: node tests/e2e/smoke.mjs [path/to/trusted-archive.tgz]
// Run the shipped JS in a clean HOME. The ARM64 shared library cannot load on
// Linux, so this also exercises the fallback to a real child-process shell.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

assert.equal(process.platform, 'linux', 'Run this test on Linux or WSL with Node >= 22');
const root = fileURLToPath(new URL('../../', import.meta.url));
const read = file => readFileSync(file, 'utf8');
const version = JSON.parse(read(join(root, 'package.json'))).version;
const legacy = process.argv.includes('--legacy');
const archive = resolve(process.argv.slice(2).find(a => a !== '--legacy') ?? join(root, 'release', 'qwen-code-termux-air-' + version + '.tgz'));
const digest = createHash('sha256').update(readFileSync(archive)).digest('hex');
if (existsSync(archive + '.sha256')) assert.equal(read(archive + '.sha256').split(/\s/)[0], digest);
console.log('Testing SHA256', digest);

const base = mkdtempSync(join(tmpdir(), 'qwen-termux-e2e-'));
const cwd = join(base, 'project');
const home = join(base, 'home');
const old = join(home, '.qwen');
const air = join(home, '.qwen-air');
const bin = join(base, 'bin');
const token = 'ExpectedMatch-ROOTWATER';
let shell = false;
let grep = false;
let speechTool = false;
let calls = 0;
let resumed = false;
const legacyMessage = 'Remember the legacy marker: dragonfly-8137';
const newMessage = 'Continue the legacy conversation';

// The model only requests fixed, local operations. Check actual tool results
// from the next request rather than trusting CLI output or a model's reply.
const server = createServer(async (req, res) => {
  if (req.url !== '/v1/chat/completions' || ++calls > 10) {
    res.writeHead(404).end();
    return;
  }
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const data = JSON.parse(raw);
  const tools = (data.tools ?? []).map(t => t.function.name);
  if (tools.includes('tts_notification')) speechTool = true;
  const history = JSON.stringify(data.messages);
  if (history.includes(newMessage) && history.includes(legacyMessage) && history.includes('reply-5723')) resumed = true;
  const replies = data.messages.filter(m => m.role === 'tool');
  for (const reply of replies) {
    const text = JSON.stringify(reply.content);
    if (text.includes('TestShellPass') && text.includes('Exit Code: 0')) shell = true;
    if (text.includes(token) && text.includes('sample.txt')) grep = true;
  }
  let tool;
  if (legacy) {
    tool = undefined;
  } else if (!replies.length && tools.includes('run_shell_command')) {
    tool = ['run_shell_command', { command: 'printf "TestShell%s\\n" Pass' }];
  } else if (replies.length === 1 && tools.includes('grep_search')) {
    tool = ['grep_search', { pattern: 'ExpectedMatch' }];
  }
  const delta = { role: 'assistant', content: tool ? null : legacy ? 'reply-5723' : 'OK' };
  if (tool) {
    delta.tool_calls = [{ index: 0, id: 'call_' + calls, type: 'function',
      function: { name: tool[0], arguments: JSON.stringify(tool[1]) } }];
  }
  const body = { id: 'chatcmpl-test' + calls, model: data.model,
    created: Math.floor(Date.now() / 1000),
    usage: { prompt_tokens: 300, completion_tokens: 10, total_tokens: 310 } };
  const finish = tool ? 'tool_calls' : 'stop';
  if (data.stream) {
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (delta, finish_reason = null) => res.write('data: ' +
      JSON.stringify({ ...body, object: 'chat.completion.chunk',
        choices: [{ index: 0, delta, finish_reason }] }) + '\n\n');
    send(delta);
    send({}, finish);
    res.end('data: [DONE]\n\n');
  } else {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ...body, object: 'chat.completion',
      choices: [{ index: 0, message: delta, finish_reason: finish }] }));
  }
});

try {
  execFileSync('tar', ['-xzf', archive, '-C', base]);
  const entry = join(base, 'package', 'cli-entry.js');
  const preload = join(base, 'android.cjs');
  copyFileSync(new URL('./android.cjs', import.meta.url), preload);
  for (const dir of [cwd, home, old, bin, join(base, 'tmp')]) mkdirSync(dir);
  if (!legacy) mkdirSync(air);
  // No git, rg or grep on PATH. A successful result must use JavaScript.
  for (const program of ['sh', 'bash']) symlinkSync('/bin/' + program, join(bin, program));
  symlinkSync(process.execPath, join(bin, 'node'));
  const original = '{ "$version": 4, "model": { "name": "untouched" } }\n';
  writeFileSync(join(old, 'settings.json'), original);
  writeFileSync(join(legacy ? old : air, 'settings.json'), JSON.stringify({
    $version: 4, security: { auth: { selectedType: 'openai' } },
    general: { enableAutoUpdate: false },
    privacy: { usageStatisticsEnabled: false }, model: { name: 'qwen-test' },
  }));
  writeFileSync(join(cwd, 'sample.txt'), token + '\n');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = String(server.address().port);
  const env = {
    HOME: home, PATH: bin, PREFIX: base, TERMUX_VERSION: 'test', SHELL: join(bin, 'bash'),
    TMPDIR: join(base, 'tmp'), LANG: 'C.UTF-8', NO_COLOR: '1',
    NODE_OPTIONS: '--require=' + JSON.stringify(preload), NODE_DISABLE_COMPILE_CACHE: '1',
    MOCK_PORT: port, OPENAI_MODEL: 'qwen-test', OPENAI_API_KEY: 'local-only',
    OPENAI_BASE_URL: 'http://127.0.0.1:' + port + '/v1', QWEN_CODE_MODELS_DEV_REFRESH: 'off',
  };
  async function run(cli, ...args) {
    const child = spawn(process.execPath, [cli, ...args], {
      cwd, env, stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000, killSignal: 'SIGKILL',
    });
    let output = '';
    child.stdout.on('data', b => output += b);
    child.stderr.on('data', b => output += b);
    const [code, signal] = await once(child, 'close');
    assert.equal(code, 0, (signal || 'CLI error') + '\n' + output);
    assert.doesNotMatch(output, /\[blocked connection\]/);
    return output;
  }
  if (legacy) {
    const tarball = resolve(process.env.QWEN_OLD_TARBALL ??
      join(root, '.cache/old/mmmbuto-qwen-code-termux-0.22.2-termux.tgz'));
    assert.equal(createHash('sha512').update(readFileSync(tarball)).digest('base64'),
      'sCyLmc89UIEakQw7HMeA5GOUlHU0j/FgocIeriVmM8yxU2J36hNj8rROJ0AMNkOnwwb5tSyMioGBR3qJsh0S7Q==');
    const prior = join(base, 'prior');
    mkdirSync(prior);
    execFileSync('tar', ['-xzf', tarball, '-C', prior]);
    const previous = join(prior, 'package/cli-entry.js');
    assert.match(await run(previous, '--version'), /0\.22\.2-termux/);
    assert.match(await run(previous, '--auth-type', 'openai', '-p', legacyMessage), /reply-5723/);
    const rel = readdirSync(old, { recursive: true }).find(f => f.includes('/chats/') && f.endsWith('.jsonl'));
    assert.ok(rel, 'Old CLI did not record the session');
    const id = rel.split('/').at(-1).slice(0, -6);
    const originalJsonl = read(join(old, rel));
    const settings = read(join(old, 'settings.json'));
    assert.ok(originalJsonl.includes(legacyMessage));
    console.log('0.22.2-termux recorded', id);
    // Match the documented distribution using synthetic copies. Keep the
    // original old-version transcript intact for the resume test.
    const otherProject = join(old, 'projects', '-some-other-project', 'chats');
    mkdirSync(otherProject, { recursive: true });
    for (let n = 1; n < 66; n++) {
      const copyId = randomUUID();
      const file = n < 60 ? join(old, rel.replace(id, copyId)) : join(otherProject, copyId + '.jsonl');
      writeFileSync(file, originalJsonl.replaceAll(id, copyId));
    }
    assert.match(await run(entry, '--termux-import'), /"chats": 66/);
    assert.equal(read(join(air, rel)), originalJsonl);
    assert.equal(read(join(air, 'settings.json')), settings);
    const listed = (await run(entry, 'sessions', 'list', '--json', '--limit', '128'))
      .split('\n').filter(line => line.startsWith('{')).map(line => JSON.parse(line).sessionId);
    assert.ok(listed.includes(id));
    assert.equal(new Set(listed).size, 60);
    await run(entry, '--auth-type', 'openai', '--resume', id, '-p', newMessage);
    assert.ok(resumed, 'Prior user and assistant turns not received');
    assert.ok(read(join(air, rel)).includes(newMessage));
    assert.equal(read(join(old, rel)), originalJsonl);
    assert.equal(read(join(old, 'settings.json')), settings);
    console.log('PASS old -> import 66 -> list 60 for cwd -> resume -> append, unchanged originals');
  } else {
    // Exercise registration through the bundled CLI as well as the adapter in integrations.mjs.
    writeFileSync(join(bin, 'termux-tts-speak'), '#!/bin/sh\nexit 1\n', { mode: 0o700 });
    env.QWEN_AIR_TTS = '1';
    const output = await run(entry, '--allowed-tools', 'run_shell_command',
      '--auth-type', 'openai', '-p', 'Check the test fixture');
    assert.match(output, /\bOK\b/);
    assert.ok(shell && grep, 'Failed tools ' + JSON.stringify({ calls, shell, grep, output }));
    assert.ok(speechTool, 'Opt-in TTS tool missing from the model request');
    assert.deepEqual(readdirSync(old), ['settings.json']);
    assert.equal(read(join(old, 'settings.json')), original);
    const chats = readdirSync(join(air, 'projects'), { recursive: true })
      .filter(f => f.includes('/chats/') && f.endsWith('.jsonl'));
    assert.ok(chats.some(f => read(join(air, 'projects', f)).includes('Check the test fixture')));
    console.log('PASS', { shell, grep, speechTool, calls, chats: chats.length, oldSettingsUnchanged: true });
  }
} finally {
  server.closeAllConnections();
  server.close();
  rmSync(base, { recursive: true, force: true });
}
