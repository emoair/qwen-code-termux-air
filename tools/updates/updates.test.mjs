// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { disableUpstreamUpdates } from './index.mjs';

const archive = process.env.QWEN_TARBALL
  ? resolve(process.env.QWEN_TARBALL)
  : resolve(import.meta.dirname, '../../.cache/official/qwen-code-qwen-code-0.34.0.tgz');
function fixture(t) {
  const cache = join(import.meta.dirname, '.cache');
  mkdirSync(cache, { recursive: true });
  const dir = mkdtempSync(join(cache, 'updates-'));
  t.after(() => {
    assert.equal(dirname(realpathSync(dir)), realpathSync(cache));
    rmSync(dir, { recursive: true, maxRetries: 3 });
  });
  return dir;
}

test('missing or ambiguous anchors leave the staged package untouched', t => {
  const dir = fixture(t);
  mkdirSync(join(dir, 'chunks'));
  const launcher = join(dir, 'cli-entry.js');
  const anchor = 'const relaunchArgs = process.env';
  writeFileSync(launcher, anchor);
  writeFileSync(join(dir, 'cli.js'), '');
  assert.throws(() => disableUpstreamUpdates(dir), /Missing update patches/);
  assert.equal(readFileSync(launcher, 'utf8'), anchor);
  writeFileSync(launcher, anchor.repeat(2));
  assert.throws(() => disableUpstreamUpdates(dir), /Ambiguous update patch/);
  assert.equal(readFileSync(launcher, 'utf8'), anchor.repeat(2));
});

test('cached official package rejects stale update pointers and npm upgrades', {
  skip: !existsSync(archive) && 'Run npm run build to cache the official tarball',
}, t => {
  const dir = fixture(t);
  assert.equal(createHash('sha512').update(readFileSync(archive)).digest('base64'),
    'APGGt3T2iHlf9Tov/sfLG73NLInu4yagMzkVepmUxzC7jWhlMbylQSzqoJA/2JEla4J83lljR3x9UVvK5VBjLw==');
  execFileSync('tar', ['-xzf', archive, '-C', dir, '--strip-components=1',
    'package/cli.js', 'package/cli-entry.js', 'package/package.json', 'package/chunks']);
  const audit = disableUpstreamUpdates(dir);
  const cli = readFileSync(join(dir, 'cli.js'), 'utf8');
  assert.doesNotMatch(cli, /\.ensureProcessManagedNpmVersionLease\(/);
  assert.match(cli, /const isRuntimeWorker=.*?await enableEntryCompileCache\(!isRuntimeWorker\)/);
  const home = join(dir, 'home');
  const qwen = join(home, '.qwen');
  const bootstrap = realpathSync(join(dir, 'cli-entry.js'));
  const hash = createHash('sha256').update(bootstrap).digest('hex').slice(0, 16);
  const updateRoot = join(qwen, 'updates', 'npm');
  const launcher = join(updateRoot, hash);
  const version = '99.0.0';
  const stale = join(launcher, 'versions', version, 'node_modules', '@qwen-code', 'qwen-code');
  const { version: baseVersion } = JSON.parse(readFileSync(join(dir, 'package.json')));
  mkdirSync(stale, { recursive: true });
  writeFileSync(join(stale, 'package.json'), JSON.stringify({ name: '@qwen-code/qwen-code', version }));
  writeFileSync(join(stale, 'cli.js'), 'throw Error("Stale CLI selected");');
  const pointer = JSON.stringify({
    version, bootstrap, baseVersion, bootstrapCtimeMs: statSync(bootstrap).ctimeMs,
  });
  writeFileSync(join(launcher, 'active.json'), pointer);
  writeFileSync(join(qwen, 'settings.json'), '{"general":{"enableAutoUpdate":true}}');
  const run = (args, env = {}, expected = 0) => {
    const result = spawnSync(process.execPath, args, {
      cwd: dir, encoding: 'utf8', timeout: 30000,
      env: {
        ...process.env, HOME: home, USERPROFILE: home, QWEN_HOME: qwen,
        npm_config_offline: 'true', npm_config_cache: join(home, '.npm'),
        QWEN_CODE_MANAGED_NPM_UPDATE_VERSION: 'invalid', ...env,
      },
    });
    assert.ifError(result.error);
    assert.equal(result.status, expected, result.stderr);
    return result;
  };
  assert.equal(run([bootstrap, '--version']).stdout.trim(), baseVersion);
  const inherited = {
    CLI_VERSION: version, QWEN_CODE_STARTUP_VERSION: version,
    QWEN_CODE_MANAGED_NPM_PIN: JSON.stringify({ bootstrap, updateRoot, version }),
  };
  assert.equal(run([bootstrap, '--version'], inherited).stdout.trim(), baseVersion);
  assert.match(run([bootstrap, 'update'], inherited, 1).stderr, /--offline/);
  assert.match(run(['cli.js', 'update', '--target-version', version], inherited, 1).stderr, /--offline/);
  assert.equal(readFileSync(join(launcher, 'active.json'), 'utf8'), pointer);

  // Exercise the shared entry points, including a caller with auto-updates enabled.
  const chunks = readdirSync(join(dir, 'chunks'));
  const imported = prefix => JSON.stringify('./chunks/' + chunks.find(f => f.startsWith(prefix + '-')));
  // Expose internal entry points only in this disposable copy of the bundle.
  appendFileSync(join(dir, 'cli.js'), '\nexport { cliServeHost };\n');
  run(['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { cliServeHost, runCliEntry } from './cli.js';
    assert.equal(cliServeHost.selfUpdate, undefined);
    assert.equal(typeof cliServeHost.loadExtensionManagerFactory, 'function');
    await runCliEntry(['--help']);
    assert.equal(process.env.QWEN_CODE_MANAGED_NPM_PIN, undefined);
    assert.equal(process.env.QWEN_CODE_MANAGED_NPM_ROOT, undefined);
  `], { ...inherited, QWEN_CODE_MANAGED_NPM_ROOT: updateRoot });
  const daemon = audit['daemon checks'];
  const slash = audit['slash update'];
  appendFileSync(join(dir, daemon), '\nexport { createUpdateController };\n');
  appendFileSync(join(dir, slash), '\nexport { updateCommand as airUpdateCommand };\n');
  run(['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { createUpdateController } from ${JSON.stringify('./' + daemon)};
    import { airUpdateCommand } from ${JSON.stringify('./' + slash)};
    import { checkForUpdatesDetailed } from ${imported('updateCheck')};
    import { handleAutoUpdate } from ${imported('handleAutoUpdate')};
    import { prepareManagedNpmUpdate } from ${JSON.stringify('./' + audit['managed installation'])};
    const forbidden = () => assert.fail('Unexpected registry lookup or install');
    // The two callbacks cover the npm registry and upstream AOT previews.
    assert.equal((await checkForUpdatesDetailed(forbidden, forbidden)).status, 'skipped');
    assert.match((await airUpdateCommand.action()).content, /qwen-air update .*tgz/);
    assert.equal(await handleAutoUpdate({}, { merged: { general: { enableAutoUpdate: true } } }, '.', forbidden), false);
    assert.throws(() => prepareManagedNpmUpdate('99.0.0'), /--offline/);
    const currentVersion = ${JSON.stringify(baseVersion)};
    const controller = createUpdateController({ currentVersion, restartForUpdate: forbidden });
    const unavailable = { state: 'unavailable', currentVersion, canInstall: false };
    assert.deepEqual(await controller.check(true), unavailable);
    controller.invalidateSettings();
    assert.deepEqual(await controller.prepare(), unavailable);
    assert.deepEqual(await controller.reserveRestart(), { status: unavailable });
    await controller.cleanup();
  `]);
  assert.equal(readFileSync(join(launcher, 'active.json'), 'utf8'), pointer);
  assert.deepEqual(readdirSync(launcher).sort(), ['active.json', 'versions']);
});
