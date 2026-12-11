#!/usr/bin/env node
// 本地开发启动：先加载 .env / .env.local，再并发起 dev:server + dev:client。
const path = require('node:path');
const { spawn } = require('node:child_process');

process.chdir(path.resolve(__dirname, '..'));

const dotenv = require('dotenv');
dotenv.config({ path: '.env.local' });
dotenv.config({ path: '.env' });

const child = spawn(
  'npx',
  [
    '--no-install',
    'concurrently',
    '--names',
    'server,client',
    '--prefix-colors',
    'blue,green',
    '--kill-others-on-fail',
    'npm run dev:server',
    'npm run dev:client',
  ],
  { stdio: 'inherit', env: process.env },
);

child.on('exit', (code) => process.exit(code ?? 0));
child.on('error', (err) => {
  console.error(err);
  process.exit(1);
});
