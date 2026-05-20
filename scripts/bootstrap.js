#!/usr/bin/env node
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const services = [
  'microservices/api-service',
  'microservices/ws-service',
  'microservices/worker',
  'microservices/auth-service'
];

function runCmd(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: 'inherit', shell: true, ...opts });
    p.on('close', (code) => code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}`)));
  });
}

async function main() {
  for (const svc of services) {
    const svcPath = path.join(root, svc);
    if (!fs.existsSync(svcPath)) {
      console.warn(`Skipping missing service: ${svc}`);
      continue;
    }
    console.log(`Installing dependencies in ${svc}`);
    await runCmd('npm', ['install'], { cwd: svcPath });
  }

  const doDocker = process.argv.includes('--docker');
  if (doDocker) {
    console.log('Building docker images...');
    await runCmd('docker', ['compose', '-f', 'docker-compose.micro.yml', 'build'], { cwd: root });
  }
}

main().catch((err) => { console.error(err); process.exit(1); });
