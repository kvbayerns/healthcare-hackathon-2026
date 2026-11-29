'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const esbuild = require('esbuild');

const jar = process.env.OPENAPI_GENERATOR_JAR;
if (!jar || !path.isAbsolute(jar) || !fs.existsSync(jar)) {
  throw new Error('OPENAPI_GENERATOR_JAR must be the absolute path to openapi-generator-cli 7.28.0');
}
const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin', 'java') : 'java';
const version = execFileSync(java, ['-jar', jar, 'version'], { encoding: 'utf8' }).trim();
if (version !== '7.28.0') throw new Error(`OpenAPI Generator 7.28.0 required, got ${version}`);

const contract = path.resolve(__dirname, '../../contracts/operator-openapi.yaml');
const output = process.env.OPERATOR_CLIENT_OUTPUT || path.resolve(__dirname, '../status-backend/target/classes/META-INF/resources/operator-client.js');
if (!path.isAbsolute(output)) throw new Error('OPERATOR_CLIENT_OUTPUT must be an absolute path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'operator-client-'));
try {
  const generated = path.join(tmp, 'generated');
  execFileSync(java, ['-jar', jar, 'generate', '-i', contract, '-g', 'typescript-fetch', '-o', generated,
    '--additional-properties=typescriptThreePlus=true,supportsES6=true,hideGenerationTimestamp=true',
    '--global-property=apiTests=false,modelTests=false,apiDocs=false,modelDocs=false'], { stdio: 'inherit' });
  fs.mkdirSync(path.dirname(output), { recursive: true });
  esbuild.buildSync({
    entryPoints: [path.join(__dirname, 'src', 'index.ts')],
    alias: { '@generated': path.join(generated, 'index.ts') },
    outfile: output,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    minify: true,
    legalComments: 'none'
  });
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
