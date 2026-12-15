import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createGreeting } from '../server/greeting.ts';

test('template RPC handler returns the greeting', () => {
  assert.deepEqual(createGreeting({ name: 'Paseo' }), { message: 'Hello, Paseo!' });
});

test('plugin identity and SDK baseline agree', () => {
  const manifest = JSON.parse(readFileSync('paseo-plugin.json'));
  const pkg = JSON.parse(readFileSync('package.json'));
  assert.equal(manifest.id, 'simple-git-sync');
  assert.equal(manifest.name, 'Simple Git Sync');
  assert.equal(manifest.requirements.paseo, '>=' + pkg.devDependencies['@getpaseo/plugin']);
});

test('npm artifact contains the complete template source', () => {
  const [pack] = JSON.parse(execFileSync(process.execPath, [
    process.env.npm_execpath, 'pack', '--dry-run', '--json', '--ignore-scripts'
  ], { encoding: 'utf8' }));
  const paths = pack.files.map(file => file.path);
  for (const path of ['paseo-plugin.json', 'OVERVIEW.md', 'index.client.tsx', 'index.server.ts',
    'client/web.ts', 'client/greeting.tsx', 'server/greeting.ts', 'shared/greeting.ts']) {
    assert.ok(paths.includes(path), path);
  }
  assert.ok(!paths.some(path => path.startsWith('dist/')));
});
