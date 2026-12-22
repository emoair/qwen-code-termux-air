// SPDX-License-Identifier: Apache-2.0
import { readFileSync, readdirSync, writeFileSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { disableUpstreamUpdates } from './updates/index.mjs';

const runtime = name => new URL('../runtime/' + name, import.meta.url);
const read = path => readFileSync(path, 'utf8');
const notice = '// Modified by Termux Air for Android arm64 and offline updates.\n';

export function patchBundle(dir, pkg, version) {
  const updates = disableUpstreamUpdates(dir);
  const changes = {};
  const entry = join(dir, 'cli-entry.js');
  const header = `import { initialize as initializeTermux } from './termux.mjs';
initializeTermux();
if (process.argv.length === 4 && process.argv[2] === 'update' && process.argv[3].endsWith('.tgz')) {
  try {
    await (await import('./update.mjs')).updateLocal(process.argv[3]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0);
}
if (process.argv.length === 3 && process.argv[2] === '--termux-import') {
  try {
    const target = (await import('node:path')).join((await import('node:os')).homedir(), '.qwen-air');
    if (process.env.QWEN_HOME !== target || process.env.QWEN_RUNTIME_DIR !== target) {
      throw new Error('Custom QWEN_HOME or QWEN_RUNTIME_DIR. Import only supports ~/.qwen-air.');
    }
    const { importLegacy } = await import('./import.mjs');
    console.log(JSON.stringify(await importLegacy(), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
  process.exit(process.exitCode ?? 0);
}
if (process.argv.length === 3 && process.argv[2] === '--termux-doctor') {
  await (await import('./doctor.mjs')).doctor();
  process.exit(process.exitCode ?? 0);
}
if (process.argv.length === 2 && process.stdin.isTTY && process.stdout.isTTY && process.stderr.isTTY) {
  try {
    const { offerLegacyImport } = await import('./import.mjs');
    if (await offerLegacyImport() === 'cancelled') process.exit(130);
  } catch (error) {
    console.error('无法导入旧数据。' + error.message);
    process.exit(1);
  }
}
`;
  writeFileSync(entry, read(entry).replace(/^(#!.*\n)/, '$1' + header));
  const patches = [
    ['usage', 'Usage: qwen [options] [command]', 'Usage: qwen-air [options] [command]\\n       qwen-air --termux-doctor | --termux-import', true],
    ['pty', 'var loadPty=__name(async()=>{',
      'if(process.platform==="android"&&process.arch==="arm64")return (await import("../termux.mjs")).androidPty();'],
    ['shell', 'const shell="/bin/sh";const checkArgs=',
      'const shell=process.platform==="android"?(airBin("sh")??"/system/bin/sh"):"/bin/sh";const checkArgs=', true],
    ['browser', 'case"linux":case"freebsd":case"openbsd":command="xdg-open"',
      'case"android":command="termux-open-url";args=[url];break;case"linux":case"freebsd":case"openbsd":command="xdg-open"', true],
    ['clipboard', 'case"darwin":return run("pbcopy",[]);case"linux":',
      'case"darwin":return run("pbcopy",[]);case"android":try{await run("termux-clipboard-set",[],{timeout:5000})}catch(e){if(!writeOsc52(text))throw e}return;case"linux":', true],
    ['name', 'CRON_DELETE:"cron_delete",', 'TTS_NOTIFICATION:"tts_notification",'],
    ['label', 'CRON_DELETE:"CronDelete",', 'TTS_NOTIFICATION:"TtsNotification",'],
    // Share the upstream main-agent guard so the injected code needs no bundled variable name.
    ['tts', 'if(!options?.forSubAgent){await this.registerSessionSourceTool(registry)',
      ';if(!this.sdkMode&&process.env.QWEN_AIR_TTS_PATH){await registerLazy(ToolNames.TTS_NOTIFICATION,async()=>new (await import("./tts.mjs")).TtsNotificationTool())}'],
  ];
  const modified = new Set(Object.values(updates));
  const files = readdirSync(join(dir, 'chunks')).filter(f => f.endsWith('.js'));
  const toolSource = files.find(f => /^cron-delete-/.test(f));
  const base = read(join(dir, 'chunks', toolSource))
    .match(/import\{BaseDeclarativeTool,BaseToolInvocation\}from"\.\/(chunk-\w+\.js)"/)?.[1];
  if (!base) throw new Error('Missing tool base module');
  let versions = 0;
  for (const file of ['cli.js', 'cli-entry.js', ...files.map(f => 'chunks/' + f)]) {
    const path = join(dir, file);
    let source = read(path);
    if (source.includes('.scriptName("qwen")') || source.includes('qwen --resume') || source.includes('qwen --continue')) {
      source = source.replaceAll('.scriptName("qwen")', '.scriptName("qwen-air")')
        .replaceAll('qwen --resume', 'qwen-air --resume')
        .replaceAll('qwen --continue', 'qwen-air --continue');
      modified.add(file);
    }
    for (const [id, anchor, body, replace] of patches) {
      if (!source.includes(anchor)) continue;
      if (changes[id] || source.indexOf(anchor) !== source.lastIndexOf(anchor)) {
        throw new Error('Non-unique patch ' + id);
      }
      changes[id] = file;
      modified.add(file);
      source = source.replace(anchor, () => (replace ? '' : anchor) + body);
      if (id === 'shell') source += '\nimport {termuxBin as airBin} from "../termux.mjs";\n';
    }
    source = source.replaceAll(JSON.stringify(pkg.version), () => {
      versions++;
      modified.add(file);
      return JSON.stringify(version);
    });
    if (modified.has(file)) {
      const offset = source.startsWith('#!') ? source.indexOf('\n') + 1 : 0;
      writeFileSync(path, source.slice(0, offset) + notice + source.slice(offset));
    }
  }
  for (const [id] of patches) if (!changes[id]) throw new Error('Missing patch ' + id);
  if (versions !== 9) throw new Error('Unexpected number of compiled CLI versions: ' + versions);
  copyFileSync(runtime('termux.mjs'), join(dir,'termux.mjs'));
  copyFileSync(runtime('import.mjs'), join(dir,'import.mjs'));
  copyFileSync(runtime('update.mjs'), join(dir,'update.mjs'));
  writeFileSync(join(dir, 'chunks/tts.mjs'), read(runtime('tts.mjs')).replace('__BASE_TOOL__', base));
  const addon = readFileSync(join(dir, 'vendor/node-pty-android-arm64/prebuilds/android-arm64/pty.node'));
  writeFileSync(join(dir, 'doctor.mjs'), read(runtime('doctor.mjs'))
    .replace('__PTY_CHUNK__', changes.pty.split('/')[1])
    .replace('__ADDON_HASH__', createHash('sha256').update(addon).digest('hex')));
  return { changes, updates, versions, modified: [...modified] };
}
