// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { termuxBin } from './termux.mjs';

function runPty(backend, bash) {
  return new Promise((resolve, reject) => {
    let text = '';
    const proc = backend.spawn(bash, ['--noprofile', '--norc', '-c',
      'test -t 0 && test -t 1 && printf "pty-ok\\n"'], { env: process.env, cwd: process.cwd() });
    const timer = setTimeout(() => {
      try { proc.kill(); } catch {}
      reject(new Error('PTY timeout'));
    }, 8000);
    proc.onData(data => { text += data; });
    proc.onExit(({ exitCode }) => {
      clearTimeout(timer);
      if (exitCode === 0 && text.includes('pty-ok')) resolve();
      else reject(new Error('TTY check failed (exit ' + exitCode + ')'));
    });
  });
}

export async function doctor() {
  const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));
  const info = {
    version, node: process.version, platform: process.platform, arch: process.arch,
    qwenHome: process.env.QWEN_HOME, bash: termuxBin('bash'), rg: termuxBin('rg'),
    speech: Boolean(process.env.QWEN_AIR_TTS_PATH), autoUpdate: false,
  };
  try {
    const addon = readFileSync(new URL('./vendor/node-pty-android-arm64/prebuilds/android-arm64/pty.node', import.meta.url));
    info.ptySha256 = createHash('sha256').update(addon).digest('hex');
    if (info.ptySha256 !== '__ADDON_HASH__') throw new Error('PTY binary damaged or missing');
    if (process.platform !== 'android' || process.arch !== 'arm64') {
      throw new Error('Native PTY test requires Android arm64');
    }
    if (!info.bash || spawnSync(info.bash, ['--noprofile','--norc','-c','exit 0']).status !== 0) {
      throw new Error('Termux bash unavailable');
    }
    const { loadPty } = await import('./chunks/__PTY_CHUNK__');
    const { impl, loadError } = await loadPty();
    if (!impl) throw new Error(loadError ?? 'No PTY backend');
    info.ptyBackend = impl.name;
    if (impl.name !== 'mmmbuto-android-arm64') throw new Error('Unexpected PTY backend');
    await runPty(impl.module, info.bash);
    info.tty = true;
  } catch (error) {
    info.error = error.message;
    process.exitCode = 1;
  }
  console.log(JSON.stringify(info, null, 2));
}
