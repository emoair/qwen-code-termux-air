/**
 * Copyright 2026 Qwen
 * Copyright 2026 Davide A. Guglielmi (Termux porting patches)
 * SPDX-License-Identifier: Apache-2.0
 * Adapted for Termux Air. Send text to stdin without a shell.
 */
import { spawn } from 'node:child_process';
import { termuxBin } from '../termux.mjs';
import { BaseDeclarativeTool, BaseToolInvocation } from './__BASE_TOOL__';

export class TtsNotificationTool extends BaseDeclarativeTool {
  constructor() {
    super('tts_notification', 'TtsNotification',
      'Speak a short notification aloud on this phone when the user requests it. Never read secrets.',
      'other', {
        type: 'object', required: ['message'], additionalProperties: false,
        properties: { message: { type: 'string', minLength: 1, maxLength: 200 } },
      });
  }
  createInvocation(params) { return new SpeechInvocation(params); }
}

class SpeechInvocation extends BaseToolInvocation {
  getDescription() { return 'Speak aloud: ' + this.params.message; }
  async getDefaultPermission() { return 'ask'; }
  async execute(signal) {
    const path = termuxBin('termux-tts-speak');
    try {
      if (!path || process.env.QWEN_AIR_TTS !== '1') throw new Error('Termux speech unavailable');
      await new Promise((resolve, reject) => {
        const child = spawn(path, [], { signal, timeout: 10000, stdio: ['pipe', 'ignore', 'ignore'] });
        child.once('error', reject);
        child.once('close', code => code === 0 ? resolve() : reject(new Error('Termux speech failed')));
        child.stdin.once('error', reject);
        child.stdin.end(this.params.message + '\n');
      });
      return { llmContent: 'Notification spoken', returnDisplay: 'Notification spoken' };
    } catch (e) {
      return { llmContent: e.message, returnDisplay: e.message, error: { message: e.message } };
    }
  }
}
