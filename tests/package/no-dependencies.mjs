// Runs against the installed package (scripts/check-package.mjs): the shared
// @oxog code (@oxog/emitter) is bundled, so nothing else is installed or imported.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const manifestPath = require.resolve('@oxog/pulse/package.json');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
assert.deepEqual(Object.keys(manifest.dependencies ?? {}), [], 'no runtime dependencies');
for (const name of ['@oxog/emitter', '@oxog/plugin', '@oxog/types']) {
  assert.throws(
    () => require.resolve(name),
    { code: 'MODULE_NOT_FOUND' },
    `${name} must not be installed`
  );
}

const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(c?js|d\.c?ts)$/.test(name)) files.push(path);
  }
};
walk(join(dirname(manifestPath), 'dist'));
for (const file of files) {
  // Code only: JSDoc examples mention '@oxog/pulse' itself
  const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(
    code,
    /from\s*['"]@oxog\/|require\(['"]@oxog\/|import\(['"]@oxog\//,
    `${file} imports an @oxog package`
  );
}

// The kernel's bundled event bus works in both module systems.
for (const { createPulse } of [await import('@oxog/pulse'), require('@oxog/pulse')]) {
  const kernel = createPulse();
  const seen = [];
  kernel.on('plugin:installed', (payload) => seen.push(payload));
  kernel.use({ name: 'noop', version: '1.0.0', install() {} });
  assert.deepEqual(seen, [{ name: 'noop' }]);
  kernel.dispose();
}
console.log(`No @oxog dependencies (${files.length} files checked)`);
