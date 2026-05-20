// Automated API Test Script
const http = require('http');

const API_BASE = 'http://localhost:3000';
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  reset: '\x1b[0m'
};

let passed = 0;
let failed = 0;

function makeRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, API_BASE);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function test(name, fn) {
  try {
    await fn();
    console.log(`${colors.green}✓${colors.reset} ${name}`);
    passed++;
  } catch (error) {
    console.log(`${colors.red}✗${colors.reset} ${name}`);
    console.log(`  ${colors.red}${error.message}${colors.reset}`);
    failed++;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function runTests() {
  console.log(`${colors.cyan}\n🧪 Running Productivity Hub Tests...${colors.reset}\n`);

  // Home Page Test
  await test('Home page is accessible', async () => {
    const res = await makeRequest('GET', '/');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  // Auth pages
  await test('Login page is accessible', async () => {
    const res = await makeRequest('GET', '/auth/login');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  await test('Register page is accessible', async () => {
    const res = await makeRequest('GET', '/auth/register');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  // Blog page
  await test('Blog page is accessible', async () => {
    const res = await makeRequest('GET', '/blog');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  // Weather page
  await test('Weather page is accessible', async () => {
    const res = await makeRequest('GET', '/weather');
    assert(res.status === 200, `Expected 200, got ${res.status}`);
  });

  // Summary
  console.log(`\n${colors.cyan}━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}`);
  console.log(`${colors.green}Passed: ${passed}${colors.reset}`);
  if (failed > 0) {
    console.log(`${colors.red}Failed: ${failed}${colors.reset}`);
  }
  console.log(`${colors.cyan}Total: ${passed + failed}${colors.reset}`);
  console.log(`${colors.cyan}━━━━━━━━━━━━━━━━━━━━━━━━━━━━${colors.reset}\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

// Check if server is running first
makeRequest('GET', '/')
  .then(() => runTests())
  .catch(() => {
    console.log(`${colors.red}❌ Error: Server is not running on ${API_BASE}${colors.reset}`);
    console.log(`${colors.yellow}Please start the server first:${colors.reset}`);
    console.log(`  npm start`);
    process.exit(1);
  });
