'use strict';

// Pure business modules are copied byte-for-byte outside OneDrive so unavailable cloud package metadata cannot prevent an offline test run.
// This does not replace the production Functions package or certify its SDK/runtime configuration.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os'),
  crypto = require('node:crypto'),
  cp = require('node:child_process');
const useEmulator = process.argv.includes('--with-emulator');
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST || '';
if (useEmulator && !/^(127\.0\.0\.1|localhost):\d{2,5}$/.test(emulatorHost)) throw Error('--with-emulator requires a localhost FIRESTORE_EMULATOR_HOST');
const root = path.resolve(__dirname, '..');
const dest = fs.mkdtempSync(path.join(os.tmpdir(), 'farad-offline-'));
const files = ['functions/index.js', 'functions/logistics/core.cjs', 'functions/logistics/usage.cjs', 'functions/logistics/credits.cjs', 'functions/logistics/credit-packs.json', 'functions/logistics/providers.cjs', 'functions/logistics/http.cjs', 'functions/logistics/plans.json', 'functions/logistics/countries.json', 'functions/logistics/countries.cjs', 'functions/logistics/coverage.cjs', 'tests/firestore.rules.test.cjs', 'firestore.rules', 'tests/logistics.test.cjs'];
const hashes = [];
for (const file of files) {
  const source = fs.readFileSync(path.join(root, file));
  const target = path.join(dest, file);
  fs.mkdirSync(path.dirname(target), {
    recursive: true
  });
  fs.writeFileSync(target, source);
  hashes.push({
    file,
    sha256: crypto.createHash('sha256').update(source).digest('hex')
  });
}
console.log(useEmulator ? 'Farad tests with the actual local demo Firestore emulator; no production services or real provider calls.' : 'Offline Farad tests; no production services or real provider calls.');
const r = cp.spawnSync(process.execPath, ['--test', path.join(dest, 'tests/logistics.test.cjs'), path.join(dest, 'tests/firestore.rules.test.cjs')], {
  cwd: dest,
  stdio: 'inherit',
  env: {
    ...process.env,
    FIRESTORE_EMULATOR_HOST: useEmulator ? emulatorHost : ''
  }
});
console.log(JSON.stringify({
  sourceHashes: hashes,
  isolatedDirectory: dest
}));
process.exitCode = r.status ?? 1;
