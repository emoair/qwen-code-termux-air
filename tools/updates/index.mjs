import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// The official package splits the CLI into content-hashed chunks. Use unique
// semantic anchors across those chunks and fail before writing on source drift.
const help = 'Install a newer local package with qwen-air update ./new-version.tgz';
const manual = 'Termux Air uses local archives. Run qwen-air update ./new-version.tgz or npm install -g --offline --ignore-scripts --no-audit ./new-version.tgz with your original prefix.';
const message = JSON.stringify(manual);
const edits = [
  ['launcher version', 'const relaunchArgs = process.env', `// Termux: version and entry point always come from this local package.
delete process.env.CLI_VERSION;
delete process.env.QWEN_CODE_STARTUP_VERSION;
const relaunchArgs = process.env`],
  ['launcher selection', 'function getManagedNpmPin() {', `// Termux: ignore inherited npm pins and ~/.qwen/updates/npm/active.json.
delete process.env.QWEN_CODE_MANAGED_NPM_UPDATE_VERSION;
delete process.env.QWEN_CODE_MANAGED_NPM_PIN;
delete process.env.QWEN_CODE_MANAGED_NPM_ROOT;
delete process.env.QWEN_CODE_LAUNCHER_PATH;
const standaloneShim = undefined;
process.env.QWEN_CODE_CLI = currentEntryPath;
const cliPath = join(__dirname, 'cli.js');
const packageJsonPath = join(__dirname, 'package.json');

`, '// Keep this separate from CLI_VERSION:'],
  ['managed subprocess', 'const managedUpdateVersion=process.env["QWEN_CODE_MANAGED_NPM_UPDATE_VERSION"];', 'delete process.env["QWEN_CODE_MANAGED_NPM_UPDATE_VERSION"];', 'const argv=normalizeServeFastPathArgv('],
  // A direct cli.js invocation bypasses the npm launcher. Do not lease an
  // inherited version, even when a parent process supplied a valid pin.
  // Keep the worker-specific compile cache setup immediately after the lease.
  ['managed lease', 'const managedNpmPin=process.env["QWEN_CODE_MANAGED_NPM_PIN"];',
    'delete process.env["QWEN_CODE_MANAGED_NPM_PIN"];delete process.env["QWEN_CODE_MANAGED_NPM_ROOT"];',
    'const isRuntimeWorker=route==="worker"&&normalizeServeFastPathArgv(argv)[0]==="managed-runtime-worker";'],
  // The daemon also uses this optional host for scheduled version pruning,
  // independently of its update controller.
  ['daemon update host', ',selfUpdate:cliSelfUpdateHost', ''],
  ['interactive startup', 'if(settings.merged.general?.enableAutoUpdate!==false&&process.env[SKIP_UPDATE_CHECK_ENV_VAR]', '', 'if(options.connectIde&&config'],
  ['daemon checks', 'const enabled=__name(async(force=false)=>{if(!deps.restartForUpdate||!getServeHost().selfUpdate||closed)return false;',
    'const enabled=__name(async()=>false,"enabled");', 'const unavailable=__name(()=>({state:"unavailable",currentVersion,canInstall:false})'],
  ['settings dialog', 'enableAutoUpdate:{type:"boolean",label:"Enable Auto Update",', 'enableAutoUpdate:{type:"boolean",label:"Enable Auto Update",category:"General",requiresRestart:false,default:false,description:"Local Termux packages only.",showInDialog:false},', 'batchAutoCollect:{'],
  ['registry checks', 'async function checkForUpdatesDetailed(', `async function checkForUpdatesDetailed(){return{status:"skipped",reason:${message}}}`, '__name(checkForUpdatesDetailed,'],
  ['auto update handler', 'async function handleAutoUpdate(', 'async function handleAutoUpdate(){return false}', '__name(handleAutoUpdate,'],
  ['managed installation', 'function prepareManagedNpmUpdate(', `function prepareManagedNpmUpdate(){throw new Error(${message})}`, '__name(prepareManagedNpmUpdate,'],
  ['CLI help', '["update","Check for Qwen Code updates and install if available"]', `["update","${help}"]`],
  ['command metadata', 'update:{command:"update",describe:"Check for Qwen Code updates and install if available"}', `update:{command:"update",describe:"${help}"}`],
  ['update command', 'var updateCommand={...commandMetadata.update,', `var updateCommand={...commandMetadata.update,builder:y=>y.option("target-version",{type:"string",hidden:true}),handler:async()=>{process.stderr.write(${message}+"\\n");process.exitCode=1}};`, 'export{updateCommand};'],
  ['slash update', 'var updateCommand={name:"update",get description(){', `var updateCommand={name:"update",description:"${help}",kind:"built-in",supportedModes:["interactive","non_interactive","acp"],action:async()=>({type:"message",messageType:"info",content:${message}})};`, 'var builtinDebugLogger='],
];

/** Patch only the staged, unpacked npm package. Never write to the user's home. */
export function disableUpstreamUpdates(packageDir) {
  const files = ['cli-entry.js', 'cli.js', ...readdirSync(join(packageDir, 'chunks'))
    .filter(file => /^(chunk|server|update|managed-npm-update)-[A-Z0-9]+\.js$/.test(file))
    .map(file => 'chunks/' + file)];
  const changed = new Map();
  const audit = {};
  for (const file of files) {
    const path = join(packageDir, file);
    let text = readFileSync(path, 'utf8');
    for (const [name, start, replacement, stop] of edits) {
      const begin = text.indexOf(start);
      if (begin === -1) continue;
      const after = begin + start.length;
      const end = stop ? text.indexOf(stop, after) : after;
      if (audit[name] || text.includes(start, after) || end === -1 || end - begin > 10000) {
        throw new Error(`Ambiguous update patch "${name}" in ${file}`);
      }
      text = text.slice(0, begin) + replacement + text.slice(end);
      changed.set(path, text);
      audit[name] = file;
    }
  }
  const missing = edits.filter(([name]) => !audit[name]).map(([name]) => name);
  if (missing.length) throw new Error('Missing update patches: ' + missing.join(', '));
  for (const [path, text] of changed) writeFileSync(path, text);
  return audit;
}
