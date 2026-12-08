#!/usr/bin/env node
/**
 * Safari Service Worker regression test.
 *
 * Requires macOS Safari with:
 *   Safari > Settings > Advanced > Show features for web developers
 *   Develop > Allow Remote Automation
 *
 * Usage:
 *   npm run test:sw
 *   npm run test:sw -- --quick     # skip the 85-image limit check
 */
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DRIVER_PORT = Number(process.env.SAFARI_DRIVER_PORT || 4455);
const DRIVER_BASE = `http://127.0.0.1:${DRIVER_PORT}`;
const QUICK = process.argv.includes('--quick');
const TMP = await fsp.mkdtemp(path.join(os.tmpdir(), 'weather-sw-'));

let server = null;
let driver = null;
let sessionId = '';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

function log(message) {
  console.log(`[sw-test] ${message}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function waitFor(fn, timeoutMs, label) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const value = await fn();
      if (value) return value;
    } catch {
      // Retry while the driver is starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function startStaticServer(dir) {
  return new Promise((resolve, reject) => {
    const srv = http.createServer(async (req, res) => {
      try {
        const url = new URL(req.url, 'http://127.0.0.1');
        let filePath = path.join(dir, decodeURIComponent(url.pathname));
        if (!filePath.startsWith(dir)) {
          res.writeHead(403).end('forbidden');
          return;
        }
        let stat = await fsp.stat(filePath).catch(() => null);
        if (stat?.isDirectory()) {
          filePath = path.join(filePath, 'index.html');
          stat = await fsp.stat(filePath).catch(() => null);
        }
        if (!stat?.isFile()) {
          res.writeHead(404).end('not found');
          return;
        }
        res.writeHead(200, {
          'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
          'Cache-Control': 'no-store',
        });
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.writeHead(500).end('server error');
      }
    });
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

async function wd(method, endpoint, body, timeoutMs = 60000) {
  const response = await fetch(DRIVER_BASE + endpoint, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = payload?.value?.message || response.statusText;
    throw new Error(`${method} ${endpoint} failed: ${detail}`);
  }
  return payload.value;
}

async function executeAsync(script, timeoutMs = 180000) {
  const value = await wd('POST', `/session/${sessionId}/execute/async`, {
    script,
    args: [],
  }, timeoutMs);
  if (value?.error) throw new Error(value.error);
  return value;
}

async function stopServer() {
  if (!server) return;
  const srv = server;
  server = null;
  await new Promise((resolve) => srv.close(resolve));
}

async function cleanup() {
  if (sessionId) {
    await wd('DELETE', `/session/${sessionId}`).catch(() => {});
    sessionId = '';
  }
  if (driver) {
    driver.kill('SIGTERM');
    driver = null;
  }
  await stopServer();
  await fsp.rm(TMP, { recursive: true, force: true }).catch(() => {});
}

try {
  log(`building production bundle into ${TMP}`);
  execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', [
    'run', 'build', '--', '--outDir', TMP,
  ], { cwd: ROOT, stdio: 'inherit' });

  await fsp.writeFile(path.join(TMP, 'sw-test.html'), `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><title>SW TEST</title><body>
<script>
(async () => {
  try {
    const old = await caches.open('weather-station-v13');
    await old.put('/old-cache-probe', new Response('old'));
  } catch (e) {}
  try {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
  } catch (e) {
    document.body.textContent = 'SW ERROR: ' + e;
  }
})();
</script></body></html>`);

  server = await startStaticServer(TMP);
  const origin = `http://127.0.0.1:${server.address().port}`;
  log(`serving ${origin}`);

  driver = spawn('safaridriver', ['-p', String(DRIVER_PORT)], { stdio: 'ignore' });
  driver.once('error', (error) => {
    log(`safaridriver error: ${error.message}`);
  });
  await waitFor(async () => {
    const response = await fetch(`${DRIVER_BASE}/status`, { signal: AbortSignal.timeout(1500) });
    return (await response.json())?.value?.ready;
  }, 20000, 'Safari WebDriver');

  const session = await wd('POST', '/session', {
    capabilities: { alwaysMatch: { browserName: 'safari' } },
  }, 60000);
  sessionId = session.sessionId;
  log(`Safari ${session.capabilities?.browserVersion || ''} session ready`);

  await wd('POST', `/session/${sessionId}/timeouts`, {
    script: 240000,
    pageLoad: 60000,
    implicit: 0,
  });
  await wd('POST', `/session/${sessionId}/url`, { url: `${origin}/sw-test.html` }, 60000);

  const state = await executeAsync(`const done = arguments[arguments.length - 1];
(async () => {
  try {
    await navigator.serviceWorker.ready;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    done({
      controller: Boolean(navigator.serviceWorker.controller),
      keys: await caches.keys(),
    });
  } catch (error) {
    done({ error: String(error) });
  }
})();`);
  assert(state.controller, 'Safari page is not controlled by a Service Worker');
  log('controller: true');

  const online = await executeAsync(`const done = arguments[arguments.length - 1];
(async () => {
  try {
    const thumb = await fetch('/cards/thumbs/cloud/classic/dawn.webp', { cache: 'no-store' });
    const full = await fetch('/cards/cloud/classic/dawn.webp', { cache: 'no-store' });
    await new Promise((resolve) => setTimeout(resolve, 600));
    const out = {};
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      out[name] = (await cache.keys()).map((request) => new URL(request.url).pathname);
    }
    done({ thumb: thumb.status, full: full.status, hasOld: await caches.has('weather-station-v13'), out });
  } catch (error) {
    done({ error: String(error) });
  }
})();`);
  assert(online.thumb === 200, `thumbnail fetch returned ${online.thumb}`);
  assert(online.full === 200, `full image fetch returned ${online.full}`);
  assert(!online.hasOld, 'weather-station-v13 still exists');
  assert(online.out['weather-station-thumbs-v1']?.includes('/cards/thumbs/cloud/classic/dawn.webp'), 'thumbnail not cached in thumbs-v1');
  assert(online.out['weather-station-art-v1']?.includes('/cards/cloud/classic/dawn.webp'), 'full image not cached in art-v1');
  log('cache partition: v15 app / thumbs-v1 / art-v1');

  let offlineFull = '/cards/cloud/classic/dawn.webp';
  if (!QUICK) {
    const limit = await executeAsync(`const done = arguments[arguments.length - 1];
(async () => {
  try {
    const scenes = ['cloud', 'canopy', 'dune', 'tundra', 'cliff'];
    const weathers = ['classic', 'cloudy', 'overcast', 'fog', 'rain', 'snow', 'wind', 'storm'];
    const phases = ['dawn', 'day', 'dusk', 'night'];
    const urls = [];
    for (const scene of scenes) for (const weather of weathers) for (const phase of phases) {
      urls.push('/cards/' + scene + '/' + weather + '/' + phase + '.webp?sw-test=1');
    }
    for (let index = 0; index < 85; index += 5) {
      await Promise.all(urls.slice(index, index + 5).map((url) =>
        fetch(url, { cache: 'no-store' }).then((response) => response.arrayBuffer())
      ));
    }
    await new Promise((resolve) => setTimeout(resolve, 800));
    const cache = await caches.open('weather-station-art-v1');
    const keys = await cache.keys();
    const cachedUrl = keys[0]?.url || '';
    done({ requested: 85, cached: keys.length, cachedUrl, matched: Boolean(await cache.match(cachedUrl)) });
  } catch (error) {
    done({ error: String(error) });
  }
})();`, 240000);
    assert(limit.cached === 80, `art cache limit is ${limit.cached}, expected 80`);
    offlineFull = limit.cachedUrl;
    log('art cache limit: 85 requested -> 80 cached');
    log('offline target cached: ' + limit.matched);
  }

  await stopServer();
  await new Promise((resolve) => setTimeout(resolve, 400));

  const offline = await executeAsync(`const done = arguments[arguments.length - 1];
(async () => {
  const target = ${JSON.stringify(offlineFull)};
  const out = {};
  for (const [name, url] of [
    ['thumb', '/cards/thumbs/cloud/classic/dawn.webp'],
    ['full', target],
  ]) {
    try {
      const response = await fetch(url);
      out[name] = response.status;
    } catch (error) {
      out[name] = 'ERR:' + error;
    }
  }
  done(out);
})();`);
  assert(offline.thumb === 200, `offline thumbnail returned ${offline.thumb}`);
  assert(offline.full === 200, `offline full image returned ${offline.full}`);
  log('offline cached images: 200 / 200');

  log('PASS');
} catch (error) {
  console.error(`[sw-test] FAIL: ${error.message}`);
  process.exitCode = 1;
} finally {
  await cleanup();
}
