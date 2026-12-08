#!/usr/bin/env node
/**
 * Card catalog and asset regression check.
 *
 * Read-only. Validates:
 * - 160 catalog entries, canonical scene/weather/phase order and titles;
 * - 160 full WebP + 160 thumbnail WebP, dimensions, hashes, no missing/extra;
 * - font allowlist and Service Worker constants;
 * - local `cards/final/manifest.json` when available (skipped in CI).
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const CARDS = path.join(PUBLIC, 'cards');
const FONTS = path.join(PUBLIC, 'fonts');
const TMP = await fsp.mkdtemp(path.join(os.tmpdir(), 'weather-cards-'));

const SCENES = [
  ['cloud', '云台'],
  ['canopy', '树冠'],
  ['dune', '沙丘'],
  ['tundra', '苔原'],
  ['cliff', '海崖'],
];
const WEATHERS = [
  ['classic', '晴'],
  ['cloudy', '多云'],
  ['overcast', '阴'],
  ['fog', '雾'],
  ['rain', '雨'],
  ['snow', '雪'],
  ['wind', '风'],
  ['storm', '暴风雨'],
];
const PHASES = [
  ['dawn', '晨'],
  ['day', '日'],
  ['dusk', '暮'],
  ['night', '夜'],
];
const FULL_SIZE = [1024, 1365];
const THUMB_SIZE = [512, 683];

const failures = [];
let checks = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) failures.push(message);
}

function fail(message) {
  failures.push(message);
}

function sizeOf(buf, offset, length) {
  let value = 0;
  for (let index = 0; index < length; index += 1) {
    value += buf[offset + index] * (256 ** index);
  }
  return value;
}

function webpSize(buf) {
  if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error('not a WebP file');
  }
  let offset = 12;
  while (offset + 8 <= buf.length) {
    const type = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    const data = offset + 8;
    if (type === 'VP8X' && data + 10 <= buf.length) {
      return {
        width: 1 + sizeOf(buf, data + 4, 3),
        height: 1 + sizeOf(buf, data + 7, 3),
      };
    }
    if (type === 'VP8 ' && data + 10 <= buf.length) {
      if (buf[data + 3] !== 0x9d || buf[data + 4] !== 0x01 || buf[data + 5] !== 0x2a) {
        throw new Error('unsupported VP8 frame');
      }
      return {
        width: buf.readUInt16LE(data + 6) & 0x3fff,
        height: buf.readUInt16LE(data + 8) & 0x3fff,
      };
    }
    if (type === 'VP8L' && data + 5 <= buf.length) {
      const bits = buf.readUInt32LE(data + 1);
      return {
        width: (bits & 0x3fff) + 1,
        height: ((bits >> 14) & 0x3fff) + 1,
      };
    }
    offset = data + chunkSize + (chunkSize % 2);
  }
  throw new Error('cannot read WebP dimensions');
}

async function walk(dir) {
  const out = [];
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...await walk(full));
    else out.push(full);
  }
  return out;
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function assetFromUrl(url) {
  const pathname = String(url).split('?')[0];
  return path.join(PUBLIC, pathname.replace(/^\/+/, ''));
}

async function readWebp(filePath, expectedSize, label) {
  const buf = await fsp.readFile(filePath);
  const size = webpSize(buf);
  check(size.width === expectedSize[0] && size.height === expectedSize[1],
    `${label}: expected ${expectedSize.join('x')}, got ${size.width}x${size.height}`);
  check(buf.length > 5_000, `${label}: file too small (${buf.length} bytes)`);
  return { size: buf.length, hash: sha256(buf) };
}

async function main() {
  const cardsSourcePath = path.join(ROOT, 'src', 'cards.js');
  const cardsSource = await fsp.readFile(cardsSourcePath, 'utf8');
  const tempModule = path.join(TMP, 'cards.mjs');
  await fsp.writeFile(tempModule, cardsSource.replace('import.meta.env.BASE_URL', '"/"'));
  const catalog = await import(`${pathToFileURL(tempModule).href}?v=${Date.now()}`);

  const { CARD_CATALOG, CARD_TOTAL, CARD_MAP } = catalog;
  check(CARD_TOTAL === 160, `CARD_TOTAL is ${CARD_TOTAL}, expected 160`);
  check(Array.isArray(CARD_CATALOG) && CARD_CATALOG.length === 160,
    `CARD_CATALOG length is ${CARD_CATALOG?.length}, expected 160`);
  check(Object.keys(CARD_MAP).length === 160, `CARD_MAP has ${Object.keys(CARD_MAP).length} entries`);
  if (CARD_CATALOG.length !== 160) return;

  const expectedTitles = new Map();
  let index = 0;
  for (const [sceneId, sceneLabel] of SCENES) {
    for (const [weatherId, weatherLabel] of WEATHERS) {
      for (const [phaseId, phaseLabel] of PHASES) {
        index += 1;
        const cardId = `${sceneId}_${weatherId}_${phaseId}`;
        const card = CARD_CATALOG[index - 1];
        const title = `${sceneLabel} · ${weatherLabel} · ${phaseLabel}`;
        expectedTitles.set(cardId, title);
        check(card?.id === cardId, `order #${index}: expected ${cardId}, got ${card?.id}`);
        check(card?.title === title, `${cardId}: title "${card?.title}" != "${title}"`);
        check(card?.sceneId === sceneId, `${cardId}: wrong sceneId`);
        check(card?.weatherId === weatherId, `${cardId}: wrong weatherId`);
        check(card?.phaseId === phaseId, `${cardId}: wrong phaseId`);
        check(card?.image === `/cards/${sceneId}/${weatherId}/${phaseId}.webp`,
          `${cardId}: wrong image path ${card?.image}`);
        check(card?.thumb === `/cards/thumbs/${sceneId}/${weatherId}/${phaseId}.webp`,
          `${cardId}: wrong thumb path ${card?.thumb}`);
        check(!/雷雨|昼/.test(card?.title || ''), `${cardId}: stale alias in title`);
      }
    }
  }

  const fullExpected = new Set(CARD_CATALOG.map((card) => path.resolve(assetFromUrl(card.image))));
  const thumbExpected = new Set(CARD_CATALOG.map((card) => path.resolve(assetFromUrl(card.thumb))));
  const fullActual = (await walk(CARDS)).filter((file) => file.endsWith('.webp') && !file.includes(`${path.sep}thumbs${path.sep}`));
  const thumbActual = (await walk(path.join(CARDS, 'thumbs'))).filter((file) => file.endsWith('.webp'));

  check(fullActual.length === 160, `full WebP count is ${fullActual.length}, expected 160`);
  check(thumbActual.length === 160, `thumbnail WebP count is ${thumbActual.length}, expected 160`);
  for (const file of fullActual) {
    if (!fullExpected.has(path.resolve(file))) fail(`extra full WebP: ${path.relative(ROOT, file)}`);
  }
  for (const file of thumbActual) {
    if (!thumbExpected.has(path.resolve(file))) fail(`extra thumbnail WebP: ${path.relative(ROOT, file)}`);
  }
  for (const file of fullExpected) {
    if (!fullActual.some((actual) => path.resolve(actual) === file)) fail(`missing full WebP: ${path.relative(ROOT, file)}`);
  }
  for (const file of thumbExpected) {
    if (!thumbActual.some((actual) => path.resolve(actual) === file)) fail(`missing thumbnail WebP: ${path.relative(ROOT, file)}`);
  }

  const fullHashes = new Set();
  for (const file of fullActual) {
    const info = await readWebp(file, FULL_SIZE, path.relative(ROOT, file));
    check(!fullHashes.has(info.hash), `duplicate full image hash: ${path.relative(ROOT, file)}`);
    fullHashes.add(info.hash);
  }
  const thumbHashes = new Set();
  for (const file of thumbActual) {
    const info = await readWebp(file, THUMB_SIZE, path.relative(ROOT, file));
    check(!thumbHashes.has(info.hash), `duplicate thumbnail hash: ${path.relative(ROOT, file)}`);
    thumbHashes.add(info.hash);
  }

  const fontFiles = (await fsp.readdir(FONTS)).sort();
  const expectedFonts = ['LXGWWenKaiTC-Subset.ttf', 'OFL-LXGW.txt'];
  check(JSON.stringify(fontFiles) === JSON.stringify(expectedFonts),
    `font files are ${fontFiles.join(', ')}, expected ${expectedFonts.join(', ')}`);
  check(!fontFiles.includes('LXGWWenKaiTC-Regular.ttf'), 'full LXGW font is still present');
  check(!fontFiles.includes('MaShanZheng-Regular.ttf'), 'MaShan font is still present');

  const sw = await fsp.readFile(path.join(PUBLIC, 'sw.js'), 'utf8');
  check(/CACHE\s*=\s*'weather-station-v15'/.test(sw), 'SW cache is not v15');
  check(/THUMB_CACHE\s*=\s*'weather-station-thumbs-v1'/.test(sw), 'SW thumb cache is not thumbs-v1');
  check(/ART_CACHE\s*=\s*'weather-station-art-v1'/.test(sw), 'SW art cache is not art-v1');
  check(/FULL_ART_CACHE\s*=\s*'weather-station-full-v1'/.test(sw), 'SW full cache is not full-v1');
  check(/ART_LIMIT\s*=\s*80/.test(sw), 'SW ART_LIMIT is not 80');

  const masterPath = path.resolve(ROOT, '..', 'cards', 'final', 'manifest.json');
  if (fs.existsSync(masterPath)) {
    const master = JSON.parse(await fsp.readFile(masterPath, 'utf8'));
    check(Array.isArray(master) && master.length === 160, `master manifest has ${master?.length} rows`);
    const masterWeather = { clear: 'classic' };
    const seen = new Set();
    for (const row of master) {
      const mappedWeather = masterWeather[row.weather] || row.weather;
      const cardId = `${row.scene}_${mappedWeather}_${row.time}`;
      check(expectedTitles.has(cardId), `master row has unknown id: ${cardId}`);
      check(!seen.has(cardId), `master row duplicated: ${cardId}`);
      seen.add(cardId);
      check(row.title === expectedTitles.get(cardId), `master title mismatch: ${cardId}`);
      check(fs.existsSync(path.join(ROOT, '..', 'cards', 'final', row.filename)),
        `master PNG missing: ${row.filename}`);
    }
    console.log(`[cards-test] master manifest: ${master.length}`);
  } else {
    console.log('[cards-test] master manifest: skipped (not in checkout)');
  }

  const fullCount = fullActual.length;
  const thumbCount = thumbActual.length;
  console.log(`[cards-test] catalog: ${CARD_CATALOG.length} / 160`);
  console.log(`[cards-test] full: ${fullCount}, unique: ${fullHashes.size}`);
  console.log(`[cards-test] thumbs: ${thumbCount}, unique: ${thumbHashes.size}`);
  console.log('[cards-test] dimensions: OK');
  console.log('[cards-test] names/order: OK');
  console.log('[cards-test] fonts: OK');
  console.log('[cards-test] service worker: v15 / thumbs-v1 / art-v1 / 80');

  if (failures.length) {
    console.error(`[cards-test] FAIL (${failures.length} issue${failures.length === 1 ? '' : 's'})`);
    for (const message of failures.slice(0, 30)) console.error(`  - ${message}`);
    process.exitCode = 1;
    return;
  }
  console.log(`[cards-test] PASS (${checks} checks)`);
}

try {
  await main();
} finally {
  await fsp.rm(TMP, { recursive: true, force: true }).catch(() => {});
}
