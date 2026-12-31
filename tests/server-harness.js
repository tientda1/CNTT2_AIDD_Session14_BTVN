import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const {port} = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

async function waitForServer(url, child, timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  let exited = false;
  child.once('exit', () => { exited = true; });
  while (Date.now() < deadline) {
    if (exited) throw new Error('Server exited before becoming ready');
    try {
      const res = await fetch(url + '/api/orders');
      if (res.ok) return;
    } catch (err) {
      // server not listening yet
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('Server did not start in time');
}

export async function startTestServer(options = {}) {
  const tempDir = options.dbPath ? null : mkdtempSync(join(tmpdir(), 'laundry-shop-test-'));
  const dbPath = options.dbPath || join(tempDir, 'test.db');
  const port = await getFreePort();
  const child = spawn(process.execPath, ['server.js'], {
    cwd: projectRoot,
    env: {...process.env, PORT: String(port), DB_PATH: dbPath},
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  const baseUrl = 'http://127.0.0.1:' + port;
  try {
    await waitForServer(baseUrl, child);
  } catch (err) {
    child.kill();
    throw new Error(err.message + (stderr ? ': ' + stderr : ''));
  }
  return {
    baseUrl,
    dbPath,
    tempDir,
    async stop() {
      child.kill();
      await new Promise((resolve) => {
        if (child.exitCode !== null) return resolve();
        const timer = setTimeout(resolve, 2000);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      if (tempDir) rmSync(tempDir, {recursive: true, force: true});
    },
  };
}
