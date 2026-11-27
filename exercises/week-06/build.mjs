import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const [tools] = process.argv.slice(2);
assert.ok(tools, 'Pass the Week 6 tools directory');
const require = createRequire(pathToFileURL(resolve(tools, 'package.json')));
const { build } = require('esbuild');
const source = fileURLToPath(new URL('owner-lock.mjs', import.meta.url));
const result = await build({
  entryPoints: [source], bundle: true, write: false, platform: 'neutral',
  format: 'esm', target: 'es2022', external: ['@ckb-js-std/bindings'],
  nodePaths: [resolve(tools, 'node_modules')], minify: false, legalComments: 'none',
});
// Remove build-machine paths from esbuild's source-location comments.
const code = result.outputFiles[0].text.replace(/^\/\/ .*$/gm, '');
const output = new URL('owner-lock.js', import.meta.url);
await writeFile(output, code, 'utf8');
assert.ok((await readFile(output)).length > 0);
console.log(`Built owner-lock.js (${Buffer.byteLength(code)} bytes), esbuild ${require('esbuild/package.json').version}`);
