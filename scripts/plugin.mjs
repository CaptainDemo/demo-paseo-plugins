import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../plugins/', import.meta.url));
const dirs = readdirSync(root, { withFileTypes: true })
  .filter(d => d.isDirectory() && !d.name.startsWith('.')).map(d => d.name).sort();
const json = path => JSON.parse(readFileSync(path, 'utf8'));
const [action, ...args] = process.argv.slice(2);
const has = flag => args.includes(flag);
const ids = args.filter(s => !s.startsWith('--'));
const cli = ['install', 'reload'].includes(action);
const all = ['list', 'check-all'].includes(action);
const flags = cli ? ['--dry-run'] : action.startsWith('check') ? ['--ci'] : [];
if (!dirs.length || (!cli && !all && action !== 'check') ||
    ids.length !== (all ? 0 : 1) || args.some(a => a.startsWith('--') && !flags.includes(a))) {
  throw Error('Expected list | check <id> [--ci] | check-all [--ci] | install/reload <id> [--dry-run]');
}

function run(command, params, cwd) {
  const result = spawnSync(command, params, { cwd, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

for (const id of all ? dirs : ids) {
  if (!dirs.includes(id) || !/^[a-z0-9][a-z0-9-]*$/.test(id)) throw Error('Invalid plugin ID');
  const cwd = join(root, id);
  const manifest = json(join(cwd, 'paseo-plugin.json'));
  const pkg = json(join(cwd, 'package.json'));
  if (manifest.id !== id || !existsSync(join(cwd, 'package-lock.json'))) {
    throw Error(id + ': check manifest ID and lockfile');
  }
  console.log(id, pkg.version, manifest.name ?? id);
  if (action === 'list') continue;
  if (cli) {
    // Use "." from the plugin directory to keep paths out of cmd.exe syntax.
    const params = ['plugin', action, action === 'install' ? '.' : id];
    console.log('paseo', ...params);
    if (has('--dry-run')) continue;
    if (process.platform === 'win32') {
      const bin = join(process.env.ProgramFiles, 'Paseo/resources/bin');
      if (existsSync(join(bin, 'paseo.cmd'))) process.env.PATH = bin + ';' + process.env.PATH;
      run('cmd.exe', ['/d', '/c', 'paseo', ...params], cwd);
    } else run('paseo', params, cwd);
    continue;
  }
  const npm = (...args) => run(process.execPath, [process.env.npm_execpath, ...args], cwd);
  if (has('--ci')) npm('ci', '--ignore-scripts', '--no-audit', '--no-fund');
  for (const script of ['typecheck', 'build', 'test']) npm('run', script);
}
