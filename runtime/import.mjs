// SPDX-License-Identifier: Apache-2.0
// Optional first-run import. Only reads the old tree, never merges histories.
import { constants, createReadStream } from 'node:fs';
import { chmod, copyFile, lstat, mkdir, mkdtemp, readdir, rename, rm, statfs, utimes } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';

async function info(path) {
  try {
    const stat = await lstat(path);
    if (stat.isSymbolicLink()) throw new Error('Refusing symlink: ' + path);
    return stat;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

async function sha256(path) {
  const hash = createHash('sha256');
  for await (const data of createReadStream(path)) hash.update(data);
  return hash.digest('hex');
}

async function inspectLegacy(home) {
  const src = join(home, '.qwen');
  if (!(await info(src))?.isDirectory()) return null;
  const files = [];
  let bytes = 0;
  let chats = 0;
  async function add(rel) {
    const file = await info(join(src, rel));
    if (!file?.isFile()) throw new Error('Expected regular file: ' + rel);
    files.push({ rel, file });
    bytes += file.size;
    if (rel.endsWith('.jsonl')) chats++;
  }
  if (await info(join(src, 'settings.json'))) await add('settings.json');
  const projects = join(src, 'projects');
  if ((await info(projects))?.isDirectory()) {
    for (const entry of await readdir(projects, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error('Symlink in legacy projects: ' + entry.name);
      if (!entry.isDirectory()) continue;
      const rel = join('projects', entry.name, 'chats');
      if (!(await info(join(src, rel)))?.isDirectory()) continue;
      for (const name of await readdir(join(src, rel))) {
        if (/\.jsonl?$/.test(name) && !name.endsWith('.runtime.json')) await add(join(rel, name));
      }
    }
  }
  return { src, files, bytes, chats };
}

export async function importLegacy(home = homedir(), signal) {
  const dest = join(home, '.qwen-air');
  if (await info(dest)) throw new Error('~/.qwen-air already exists. Nothing was overwritten.');
  const plan = await inspectLegacy(home);
  if (!plan) throw new Error('No ~/.qwen folder found');
  const { src, files, bytes, chats } = plan;
  if (!files.length) throw new Error('No legacy settings or chats found');
  signal?.throwIfAborted();
  const disk = await statfs(home);
  if (disk.bavail * disk.bsize < bytes) throw new Error('Insufficient storage for ' + bytes + ' bytes');
  const tmp = await mkdtemp(join(home, '.qwen-air-import-'));
  try {
    for (const { rel, file } of files) {
      signal?.throwIfAborted();
      const target = join(tmp, rel);
      await mkdir(dirname(target), { recursive: true, mode: 0o700 });
      await copyFile(join(src, rel), target, constants.COPYFILE_EXCL);
      await chmod(target, 0o600);
      if (await sha256(target) !== await sha256(join(src, rel))) throw new Error('Copy mismatch: ' + rel);
      // The session picker sorts chats by mtime.
      await utimes(target, file.atime, file.mtime);
    }
    if (await info(dest)) throw new Error('Destination appeared during import');
    signal?.throwIfAborted();
    await rename(tmp, dest);
    return { destination: dest, chats, verifiedFiles: files.length, bytes };
  } catch (error) {
    // This private staging directory is the only path removed on failure.
    await rm(tmp, { recursive: true, force: true });
    throw error;
  }
}

// Called after initialize() has set the default global and runtime directories.
export async function offerLegacyImport({
  home = homedir(), args = process.argv.slice(2), env = process.env,
  input = process.stdin, output = process.stderr, stdout = process.stdout,
} = {}) {
  const dest = join(home, '.qwen-air');
  if (args.length || env.QWEN_CODE_RELAUNCH_ARGS || !input.isTTY || !output.isTTY ||
      !stdout.isTTY || env.QWEN_HOME !== dest || env.QWEN_RUNTIME_DIR !== dest) return;
  if (await lstat(dest).catch(error => {
    if (error.code !== 'ENOENT') throw error;
  })) return;
  let plan;
  try {
    plan = await inspectLegacy(home);
  } catch {
    // A legacy project can be a symlink or unreadable. Never let that break
    // a normal fresh startup, and never follow it to copy files.
    output.write('无法安全读取旧数据，已跳过导入。 / Cannot safely read legacy data. Import skipped.\n');
    return;
  }
  if (!plan?.files.length) return;
  const settings = plan.files.some(({ rel }) => rel === 'settings.json');
  const size = plan.bytes < 1024 ? plan.bytes + ' B' : plan.bytes < 1048576
    ? Math.ceil(plan.bytes / 1024) + ' KiB' : (plan.bytes / 1048576).toFixed(1) + ' MiB';
  output.write('检测到 ~/.qwen 中的' + (settings ? '旧设置（含模型配置）和 ' : '') +
    plan.chats + ' 个会话，复制约需 ' + size + '。原文件会保留。\n');
  output.write('Found ' + (settings ? 'settings (including models) and ' : '') +
    plan.chats + ' chat(s) in ~/.qwen (' + size + '). Originals will be kept.\n');
  if (settings) output.write('设置可能含密钥和钩子，请确认来源可信。 / Settings may contain keys and hooks. Only import trusted files.\n');
  const answer = await new Promise(resolve => {
    const rl = createInterface({ input, output, terminal: true, historySize: 0 });
    rl.once('close', () => resolve(null));
    rl.once('SIGINT', () => rl.close());
    rl.question('是否迁移？ / Copy to ~/.qwen-air? [y/N] ', value => {
      resolve(value.trim().toLowerCase());
      rl.close();
    });
  });
  if (answer === null) {
    output.write('\n已取消启动。 / Startup cancelled.\n');
    return 'cancelled';
  }
  if (answer !== 'y' && answer !== 'yes') return 'declined';
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.on('SIGINT', cancel);
  try {
    // Recheck for links and destination conflicts after waiting for user input.
    const result = await importLegacy(home, controller.signal);
    output.write('已复制并校验 ' + result.verifiedFiles + ' 个文件。 / Files copied and verified.\n');
    return 'imported';
  } catch (error) {
    if (!controller.signal.aborted) throw error;
    output.write('\n已取消导入。 / Import cancelled.\n');
    return 'cancelled';
  } finally {
    process.off('SIGINT', cancel);
  }
}
