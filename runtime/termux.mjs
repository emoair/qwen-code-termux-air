// SPDX-License-Identifier: Apache-2.0
import { homedir } from 'node:os';
import { join } from 'node:path';
import { accessSync, constants } from 'node:fs';
import { atob, btoa } from 'node:buffer';

export function termuxBin(command) {
  const prefix = process.env.PREFIX?.startsWith('/') ? process.env.PREFIX : '/data/data/com.termux/files/usr';
  const path = join(prefix, 'bin', command);
  try {
    accessSync(path, constants.X_OK);
    return path;
  } catch {
    return null;
  }
}

export function initialize() {
  globalThis.atob ??= atob;
  globalThis.btoa ??= btoa;
  process.env.QWEN_HOME ||= join(homedir(), '.qwen-air');
  process.env.QWEN_RUNTIME_DIR ||= process.env.QWEN_HOME;
  if (process.platform === 'android') {
    process.env.SHELL ||= termuxBin('bash') ?? '/system/bin/sh';
    // Keep the Node/Ink renderer. Bun/OpenTUI has no Android build.
    process.env.QWEN_TUI_RENDERER = 'ink';
    process.env.QWEN_AIR_TTS_PATH = process.env.QWEN_AIR_TTS === '1'
      ? termuxBin('termux-tts-speak') ?? '' : '';
  } else {
    delete process.env.QWEN_AIR_TTS_PATH;
  }
}

export async function androidPty() {
  try {
    const { default: module } = await import('./vendor/node-pty-android-arm64/lib/index.js');
    if (typeof module.spawn !== 'function') throw new Error('Missing node-pty spawn');
    return { impl: { module, name: 'mmmbuto-android-arm64' }, loadError: null };
  } catch (error) {
    // The shell service must receive null to fall back to child_process.
    return { impl: null, loadError: error.message };
  }
}
