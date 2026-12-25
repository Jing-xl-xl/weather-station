import * as THREE from 'three';
import { buildCanopyScene } from './scenes/canopy.js';
import { buildDuneScene } from './scenes/dune.js';
import { buildTundraScene } from './scenes/tundra.js';
import { buildCliffScene } from './scenes/cliff.js';
import { interpretMood, weatherForMood, EMOTION_LIST, getAIConfig, saveAIConfig, clearAIConfig, getAIMode, testAIConnection, generateReportNarrative, hydrateAIConfig, bindingMatches, analysisTokenValid } from './aiClient.js';
import { CARD_CATALOG, CARD_MAP, CARD_SCENES, CARD_WEATHERS, CARD_PHASES, CARD_TOTAL, cardIdFor, cardFor } from './cards.js';
import { persistSnapshot, hydratePrimaryData, requestPersistentStorage, currentSnapshot, saveCurrentView, loadCurrentView, viewFromEntry, editIdentityUnchanged, KEYS as STORAGE_KEYS } from './storage.js';

const IS_DEMO = new URLSearchParams(location.search).has('demo');

// T8: one consistent line-icon set (1.8 stroke, round joins, 24 grid).
const UI_ICONS = {
  close: 'M6 6l12 12M18 6L6 18',
  'chevron-down': 'M6 9l6 6 6-6',
  'chevron-left': 'M15 6l-6 6 6 6',
  'chevron-right': 'M9 6l6 6-6 6',
  home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z',
  volume: 'M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  plus: 'M12 5v14M5 12h14',
};
function uiIcon(name) {
  const d = UI_ICONS[name] || UI_ICONS.close;
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
}

const app = document.querySelector('#app');
// ---------- Variants ----------
const VARIANTS = {
  classic: {
    label: '晴',
    hudTag: '晴 · 青绿 / 蜜桃',
    colors: {
      cream: '#f8ecda', cream2: '#f2dfc6', sand: '#e9cdb1', peach: '#e8b296',
      coral: '#cf7464', mint: '#cfe4d7', sage: '#8fb8a6', teal: '#3d7c77',
      tealDark: '#244f4c', gold: '#d6a552', goldLight: '#edc77d', shadow: '#5b4a3e', water: '#4f9c9a', sun: '#f0c46a',
    },
    bgTop: '#2e6b68', bgMid: '#6fa9a1', bgBottom: '#dcebe2',
    glow: 'rgba(255,238,208,0.42)', fog: '#5e9a93',
    key: '#ffe2bc', fill: '#a8c8d8', rim: '#ffd2a0', exposure: 0.95,
    sun: true, rain: false, snow: false, fogWeather: false, storm: false, garden: false,
  },
  garden: {
    label: '花园',
    hudTag: '花园 · 鼠尾草 / 奶油',
    colors: {
      cream: '#f7edd7', cream2: '#ecdfc2', sand: '#dcc8a6', peach: '#e6b9a0',
      coral: '#c97a66', mint: '#c3dfc9', sage: '#7fab8f', teal: '#3b7a6e',
      tealDark: '#244f46', gold: '#cfa75a', goldLight: '#e6c98a', shadow: '#4d4a3a', water: '#6aa89a', sun: '#f0cf7a',
    },
    bgTop: '#376f64', bgMid: '#7fb39f', bgBottom: '#e6efdc',
    glow: 'rgba(255,242,214,0.38)', fog: '#6f9f8e',
    key: '#ffe8c8', fill: '#b6d6c6', rim: '#e8d6a8', exposure: 0.98,
    sun: true, rain: false, snow: false, fogWeather: false, storm: false, garden: true,
  },
  rain: {
    label: '雨',
    hudTag: '雨 · 蓝 / 琥珀',
    colors: {
      cream: '#d8c9b6', cream2: '#c2b29f', sand: '#a99682', peach: '#b78d78',
      coral: '#b85f55', mint: '#9cbcb2', sage: '#6f9486', teal: '#3f6f70',
      tealDark: '#1d3b40', gold: '#b98d4f', goldLight: '#d6b678', shadow: '#2a3236', water: '#3f6f70', sun: '#9fb8c0',
    },
    bgTop: '#172b3a', bgMid: '#2f4b58', bgBottom: '#7d9a9a',
    glow: 'rgba(160,200,210,0.18)', fog: '#2f4b58',
    key: '#b8d4e0', fill: '#6f93a8', rim: '#d8b48a', exposure: 0.9,
    sun: false, rain: true, snow: false, fogWeather: false, storm: false, garden: false,
  },
  fog: {
    label: '雾',
    hudTag: '雾 · 薄雾 / 石板',
    colors: {
      cream: '#d9d4c4', cream2: '#c8c2b2', sand: '#b8b09c', peach: '#c2a692',
      coral: '#b9786a', mint: '#c2d0c6', sage: '#8fa39a', teal: '#5f7f7b',
      tealDark: '#344b49', gold: '#b89a62', goldLight: '#d6c090', shadow: '#4a4a42', water: '#8fa8a2', sun: '#d8d0b0',
    },
    bgTop: '#5f7474', bgMid: '#9fb0aa', bgBottom: '#dde2d8',
    glow: 'rgba(240,242,230,0.22)', fog: '#8b9d99',
    key: '#e8eee6', fill: '#9bb6b4', rim: '#d8d2b8', exposure: 0.9,
    sun: false, rain: false, snow: false, fogWeather: true, storm: false, garden: false,
  },
  snow: {
    label: '雪',
    hudTag: '雪 · 冰蓝 / 奶油',
    colors: {
      cream: '#e6e3d8', cream2: '#d2d0c4', sand: '#bcc0b8', peach: '#c9b7a8',
      coral: '#b96e63', mint: '#d5e4e6', sage: '#8fb0ad', teal: '#577f82',
      tealDark: '#2e4a50', gold: '#c9a660', goldLight: '#e6d2a4', shadow: '#3f4b50', water: '#8ec6cc', sun: '#e6f2f4',
    },
    bgTop: '#2f4d62', bgMid: '#7f9fac', bgBottom: '#e6eef2',
    glow: 'rgba(235,246,250,0.30)', fog: '#8ea9b4',
    key: '#e8f2f6', fill: '#9fbfd0', rim: '#d8e6ea', exposure: 0.95,
    sun: false, rain: false, snow: true, fogWeather: false, storm: false, garden: false,
  },
  cloudy: {
    label: '多云',
    hudTag: '多云 · 柔和 / 奶油',
    colors: {
      cream: '#f3ead9', cream2: '#e4d8c3', sand: '#cfc0a7', peach: '#d8b39e',
      coral: '#c57b68', mint: '#c7d8ce', sage: '#88a69a', teal: '#4d7775',
      tealDark: '#2d4e4d', gold: '#c9a45e', goldLight: '#e2c98f', shadow: '#4f4a40', water: '#6b9b95', sun: '#e8d39a',
    },
    bgTop: '#4f7b78', bgMid: '#8cafa6', bgBottom: '#e5e9db',
    glow: 'rgba(238,239,219,0.28)', fog: '#789b91',
    key: '#f4ecd8', fill: '#a6c4bf', rim: '#d9c99f', exposure: 0.92,
    sun: false, rain: false, snow: false, fogWeather: false, storm: false, garden: false,
  },
  overcast: {
    label: '阴',
    hudTag: '阴 · 石色 / 鼠尾草',
    colors: {
      cream: '#d5cfc2', cream2: '#bfb8aa', sand: '#aaa397', peach: '#b69b8c',
      coral: '#a86c60', mint: '#b3c3b8', sage: '#7f958b', teal: '#527373',
      tealDark: '#314846', gold: '#a98d58', goldLight: '#cbb680', shadow: '#464740', water: '#668b86', sun: '#c9c3a8',
    },
    bgTop: '#3a5154', bgMid: '#6f8583', bgBottom: '#c4ccc3',
    glow: 'rgba(220,226,214,0.20)', fog: '#728480',
    key: '#d8ded5', fill: '#8da9a9', rim: '#c2b89a', exposure: 0.82,
    sun: false, rain: false, snow: false, fogWeather: false, storm: false, garden: false,
  },
  wind: {
    label: '风',
    hudTag: '风 · 鼠尾草 / 奶油',
    colors: {
      cream: '#f2ead8', cream2: '#dfd0b6', sand: '#c8b596', peach: '#d8ae94',
      coral: '#c17a64', mint: '#c3d9cc', sage: '#82a89a', teal: '#456f6d',
      tealDark: '#294846', gold: '#c59e59', goldLight: '#e0c68c', shadow: '#4d483e', water: '#6f9d96', sun: '#e5cf94',
    },
    bgTop: '#3f716d', bgMid: '#83aba0', bgBottom: '#e4eadb',
    glow: 'rgba(236,239,216,0.26)', fog: '#73978e',
    key: '#f3ecd8', fill: '#a9c7bd', rim: '#d8c79a', exposure: 0.92,
    sun: true, rain: false, snow: false, fogWeather: false, storm: false, garden: false,
  },
  storm: {
    label: '雷雨',
    hudTag: '雷雨 · 夜色 / 琥珀',
    colors: {
      cream: '#b9b2a4', cream2: '#a49d90', sand: '#8f887b', peach: '#9f7f70',
      coral: '#a85b52', mint: '#8aa8a4', sage: '#5f7f78', teal: '#3d6467',
      tealDark: '#172c33', gold: '#a07c48', goldLight: '#c9a970', shadow: '#1f2b30', water: '#2f4f55', sun: '#c0a070',
    },
    bgTop: '#101e2a', bgMid: '#273b47', bgBottom: '#5f747c',
    glow: 'rgba(160,190,200,0.12)', fog: '#273b47',
    key: '#9fc4d4', fill: '#5f8098', rim: '#c09a6a', exposure: 0.82,
    sun: false, rain: true, snow: false, fogWeather: false, storm: true, garden: false,
  },
};
const WEATHER_IDS = ['classic', 'cloudy', 'overcast', 'rain', 'storm', 'fog', 'snow', 'wind'];
const TIME_PHASES = {
  dawn: { label: '晨' },
  day: { label: '日' },
  dusk: { label: '暮' },
  night: { label: '夜' },
};
function localMinutes(date = new Date()) {
  return date.getHours() * 60 + date.getMinutes();
}
function timePhaseFor(minutes) {
  if (minutes >= 300 && minutes < 420) return 'dawn';
  if (minutes >= 420 && minutes < 1050) return 'day';
  if (minutes >= 1050 && minutes < 1170) return 'dusk';
  return 'night';
}
function formatClock(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
const timeState = {
  mode: 'auto',
  minutes: localMinutes(),
  phase: timePhaseFor(localMinutes()),
};

const PARAMS = new URLSearchParams(location.search);
const VARIANT_ID = PARAMS.get('variant') || 'classic';
const MODULE_OPTIONS = {
  tower: PARAMS.get('tower') || 'dome',
  gate: PARAMS.get('gate') || 'single',
  bridge: PARAMS.get('bridge') || 'arch',
};
const P = VARIANTS[VARIANT_ID] || VARIANTS.classic;
const C = P.colors;

function setCssPalette(palette, top = palette.bgTop, mid = palette.bgMid, bottom = palette.bgBottom, glow = palette.glow) {
  const root = document.documentElement;
  root.style.setProperty('--bg-top', top);
  root.style.setProperty('--bg-mid', mid);
  root.style.setProperty('--bg-bottom', bottom);
  root.style.setProperty('--glow', glow);
}
setCssPalette(P);

// Fixed framework for this scene; variants only swap modules / palette / weather.
const BASE_SPEC = {
  tiers: [
    { w: 3.8, h: 0.4, d: 3.0, x: 0, y: 0, z: 0, color: C.cream, corniceY: 0.43, corniceColor: C.cream2 },
    { w: 3.0, h: 0.4, d: 2.4, x: 0, y: 0.4, z: -0.05, color: C.sand, corniceY: 0.83, corniceColor: C.cream },
    { w: 2.2, h: 0.36, d: 1.8, x: 0, y: 0.78, z: 0, color: C.cream2, corniceY: 1.19, corniceColor: C.cream2 },
    { w: 1.5, h: 0.34, d: 1.25, x: 0.05, y: 1.14, z: 0.08, color: C.mint, corniceY: 1.51, corniceColor: C.cream },
    { w: 0.9, h: 0.28, d: 0.8, x: 0.05, y: 1.46, z: 0, color: C.cream, corniceY: 1.79, corniceColor: C.cream2 },
  ],
  axis: {
    stairMain: { x: 0.05, y: 0.4, z: 1.45, w: 0.58, d: 0.24, steps: 5, stepH: 0.08, color: C.cream2 },
    stairUpper: { x: 0.05, y: 0.8, z: 0.65, w: 0.5, d: 0.22, steps: 5, stepH: 0.072, color: C.cream },
    sideStair: { x: -0.62, y: 1.16, z: -0.15, w: 0.34, d: 0.2, steps: 4, stepH: 0.08, color: C.cream2 },
    gate: { x: 0.05, y: 0.8, z: 0.92, w: 1.05, h: 0.85, d: 0.2, color: C.cream2 },
    mainTower: { x: 0.05, y: 1.48, z: -0.12, r: 0.24, h: 1.15, color: C.cream, domeColor: C.coral, roof: MODULE_OPTIONS.tower },
    sideTower: { x: -0.88, y: 1.14, z: -0.18, r: 0.17, h: 0.52, color: C.cream2, domeColor: C.mint, roof: 'dome' },
  },
};

let weatherBlend = null;
const WEATHER_BLEND_MS = {
  classic: 850,
  cloudy: 850,
  overcast: 850,
  rain: 950,
  snow: 950,
  wind: 950,
  fog: 1050,
  storm: 1150,
};
let autoWeather = false;
let autoTimer = 0;
const WEATHER_CYCLE = ['classic', 'cloudy', 'overcast', 'rain', 'storm', 'fog', 'snow', 'wind'];
const WEATHER_LIGHTS = {
  classic: { key: 2.2, hemi: 0.72, fill: 0.58, rim: 0.42 },
  garden: { key: 2.1, hemi: 0.78, fill: 0.58, rim: 0.42 },
  cloudy: { key: 1.55, hemi: 0.86, fill: 0.5, rim: 0.3 },
  overcast: { key: 1.0, hemi: 1.0, fill: 0.42, rim: 0.2 },
  rain: { key: 1.0, hemi: 0.65, fill: 0.5, rim: 0.24 },
  storm: { key: 0.8, hemi: 0.55, fill: 0.4, rim: 0.2 },
  fog: { key: 1.2, hemi: 0.9, fill: 0.55, rim: 0.28 },
  snow: { key: 1.1, hemi: 0.85, fill: 0.6, rim: 0.3 },
  wind: { key: 1.8, hemi: 0.8, fill: 0.58, rim: 0.35 },
};
const WEATHER_CONTROLS = {
  classic: [
    { id: 'sun', label: '阳光', value: 0.72 },
    { id: 'haze', label: '雾霭', value: 0.28 },
  ],
  garden: [
    { id: 'bloom', label: '花开', value: 0.65 },
    { id: 'wind', label: '风力', value: 0.25 },
  ],
  cloudy: [
    { id: 'cloud', label: '云量', value: 0.58 },
    { id: 'soft', label: '柔和', value: 0.52 },
  ],
  overcast: [
    { id: 'gloom', label: '阴郁', value: 0.64 },
    { id: 'haze', label: '雾霭', value: 0.42 },
  ],
  wind: [
    { id: 'wind', label: '风力', value: 0.62 },
    { id: 'gust', label: '阵风', value: 0.45 },
  ],
  rain: [
    { id: 'rain', label: '雨量', value: 0.82 },
    { id: 'wet', label: '湿度', value: 0.72 },
    { id: 'wind', label: '风力', value: 0.28 },
    { id: 'mist', label: '水汽', value: 0.32 },
  ],
  fog: [
    { id: 'density', label: '浓度', value: 0.72 },
    { id: 'height', label: '高度', value: 0.48 },
    { id: 'drift', label: '漂移', value: 0.28 },
  ],
  snow: [
    { id: 'snow', label: '雪量', value: 0.84 },
    { id: 'accum', label: '积雪', value: 0.78 },
    { id: 'wind', label: '风力', value: 0.22 },
  ],
  storm: [
    { id: 'rain', label: '雨量', value: 0.9 },
    { id: 'wind', label: '风力', value: 0.62 },
    { id: 'lightning', label: '闪电', value: 0.66 },
    { id: 'thunder', label: '雷声', value: 0.7 },
  ],
};
const weatherValues = {};
for (const [key, controls] of Object.entries(WEATHER_CONTROLS)) {
  weatherValues[key] = {};
  for (const control of controls) weatherValues[key][control.id] = control.value;
}
function currentWeatherValue(id, fallback = 0.6) {
  const values = weatherValues[state.weather];
  return values && typeof values[id] === 'number' ? values[id] : fallback;
}
function weatherValue(weatherId, id, fallback = 0.6) {
  const values = weatherValues[weatherId];
  return values && typeof values[id] === 'number' ? values[id] : fallback;
}

const state = {
  weather: VARIANT_ID,
  scene: 'cloud',
  garden: P.garden,
  tower: MODULE_OPTIONS.tower,
  gate: MODULE_OPTIONS.gate,
  bridge: MODULE_OPTIONS.bridge,
};

const weatherStateEl = document.querySelector('#weather-state');
const weatherProgressLabel = document.querySelector('#weather-progress-label');
const weatherProgressBar = document.querySelector('#weather-progress-bar');
const weatherControlsEl = document.querySelector('#weather-controls');
const weatherAutoBtn = document.querySelector('.weather-auto:not(.weather-strike)');
const weatherStrikeBtn = document.querySelector('.weather-strike');

let renderedControlWeather = null;
function renderWeatherControls() {
  if (!weatherControlsEl) return;
  const controls = WEATHER_CONTROLS[state.weather] || [];
  weatherControlsEl.innerHTML = '';
  for (const control of controls) {
    const row = document.createElement('div');
    row.className = 'weather-control-row';
    const head = document.createElement('div');
    head.className = 'weather-control-head';
    const label = document.createElement('span');
    label.textContent = control.label;
    const value = document.createElement('span');
    const current = weatherValues[state.weather][control.id];
    value.textContent = `${Math.round(current * 100)}%`;
    head.append(label, value);
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'weather-slider';
    input.min = '0';
    input.max = '1';
    input.step = '0.01';
    input.value = String(current);
    input.setAttribute('aria-label', control.label);
    input.dataset.weatherControl = control.id;
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      weatherValues[state.weather][control.id] = v;
      // T3: a hand-dragged weather slider marks hand-ownership of the weather dimension.
      userWeatherPick = state.weather;
      value.textContent = `${Math.round(v * 100)}%`;
      syncWeatherControlInputs(control.id, v);
      applyWeatherControls();
    });
    row.append(head, input);
    weatherControlsEl.appendChild(row);
  }
  renderedControlWeather = state.weather;
}

function updateWeatherUI() {
  if (!weatherStateEl) return;
  const label = VARIANTS[state.weather].label;
  weatherStateEl.textContent = label;
  if (weatherProgressBar) weatherProgressBar.style.width = `${weatherBlend ? Math.round(weatherBlend.t * 100) : 100}%`;
  if (weatherProgressLabel) weatherProgressLabel.textContent = weatherBlend ? `${Math.round(weatherBlend.t * 100)}%` : '稳定';
  if (weatherStrikeBtn) weatherStrikeBtn.classList.toggle('is-hidden', state.weather !== 'storm');
  if (renderedControlWeather !== state.weather) renderWeatherControls();
  if (weatherAutoBtn) {
    weatherAutoBtn.textContent = autoWeather ? '自动开' : '自动关';
    weatherAutoBtn.classList.toggle('is-on', autoWeather);
    weatherAutoBtn.setAttribute('aria-pressed', String(autoWeather));
  }
}

function syncUI() {
  document.querySelectorAll(".variant-link").forEach((a) => {
    a.classList.toggle("is-active", a.dataset.variant === state.weather);
  });
  document.body.dataset.variant = state.weather;
  document.querySelectorAll(".module-link").forEach((a) => {
    const url = new URL(location.href);
    url.searchParams.set(a.dataset.key, state[a.dataset.key]);
    a.href = url.toString();
    a.classList.toggle("is-active", state[a.dataset.key] === a.dataset.value);
  });
  const tagEl = document.querySelector(".tag");
  if (tagEl) tagEl.textContent = VARIANTS[state.weather].hudTag;
  updateWeatherUI();
}
syncUI();

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: false,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = P.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x000000, 0);
app.appendChild(renderer.domElement);

// ---------- Scene & camera ----------
const scene = new THREE.Scene();
scene.background = null;
scene.fog = new THREE.FogExp2(P.fog, P.fogWeather ? 0.02 : P.storm ? 0.008 : 0.0045);

const camera = new THREE.OrthographicCamera(-4.5, 4.5, 4.5, -4.5, 0.1, 100);
camera.position.set(14, 12, 14);
camera.lookAt(0, 0.55, 0);
camera.zoom = 1;

// ---------- Helpers ----------
function makeBackdrop(palette) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, palette.bgTop);
  g.addColorStop(0.48, palette.bgMid);
  g.addColorStop(1, palette.bgBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);

  const glow = ctx.createRadialGradient(512, 420, 40, 512, 420, 560);
  glow.addColorStop(0, palette.glow);
  glow.addColorStop(0.55, 'rgba(255,244,226,0.10)');
  glow.addColorStop(1, 'rgba(255,244,226,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const materialCache = new Map();
const allMaterials = [];
const weatherUniforms = {
  wetness: { value: 0 },
  snow: { value: 0 },
  fogColor: { value: new THREE.Color('#819b91') },
  fogAmount: { value: 0 },
};
function mat(color, extra = {}) {
  const key = color + '|' + JSON.stringify(extra);
  if (!materialCache.has(key)) {
    const material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(color),
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
      ...extra,
    });
    // 3-band diffuse ramp; keep gold/water smooth by skipping metallic/roughness overrides.
    if (extra.metalness === undefined && extra.roughness === undefined) {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uWetness = weatherUniforms.wetness;
        shader.uniforms.uSnowCover = weatherUniforms.snow;
        shader.uniforms.uFogColor = weatherUniforms.fogColor;
        shader.uniforms.uFogAmount = weatherUniforms.fogAmount;
        shader.vertexShader = shader.vertexShader.replace(
          'void main() {',
          `varying vec3 vWeatherWorld;
          void main() {`
        );
        shader.vertexShader = shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vWeatherWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          'void main() {',
          `uniform float uWetness;
          uniform float uSnowCover;
          uniform vec3 uFogColor;
          uniform float uFogAmount;
          varying vec3 vWeatherWorld;
          void main() {`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          diffuseColor.rgb *= mix(1.0, 0.78, uWetness);`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
          vec3 weatherUpDir = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          float weatherUp = smoothstep(0.35, 0.82, dot(normalize(normal), weatherUpDir));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 0.97), weatherUp * uSnowCover * 0.92);`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.48, uWetness);`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <fog_fragment>',
          `#include <fog_fragment>
          float heightFog = smoothstep(1.45, 0.35, vWeatherWorld.y);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, uFogAmount * heightFog);`
        );
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          float toneLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
          float toneBand = floor(toneLum * 3.0 + 0.5) / 3.0;
          reflectedLight.directDiffuse *= mix(1.0, toneBand / max(toneLum, 0.001), 0.55);`
        );
      };
      material.customProgramCacheKey = () => 'tone3-weather';
    }
    const role = Object.keys(C).find((k) => C[k].toLowerCase() === color.toLowerCase());
    material.userData.paletteRole = role || null;
    allMaterials.push(material);
    materialCache.set(key, material);
  }
  return materialCache.get(key);
}

const goldMat = mat(C.gold, { roughness: 0.4, metalness: 0.45 });

function addMesh(parent, geometry, material, position) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function box(parent, w, h, d, color, x, y, z, extra = {}) {
  return addMesh(parent, new THREE.BoxGeometry(w, h, d), mat(color, extra), [x, y, z]);
}
function cylinder(parent, rt, rb, h, seg, color, x, y, z, extra = {}) {
  return addMesh(parent, new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, extra), [x, y, z]);
}
function cone(parent, r, h, seg, color, x, y, z, extra = {}) {
  return addMesh(parent, new THREE.ConeGeometry(r, h, seg), mat(color, extra), [x, y, z]);
}
function torus(parent, r, tube, color, x, y, z, extra = {}) {
  const m = addMesh(parent, new THREE.TorusGeometry(r, tube, 8, 32), mat(color, extra), [x, y, z]);
  m.rotation.x = Math.PI / 2;
  return m;
}

function makePatternTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(214,165,82,0.65)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 224, 224);
  ctx.strokeStyle = 'rgba(61,124,119,0.45)';
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const cx = 44 + i * 56;
      const cy = 44 + j * 56;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 12);
      ctx.lineTo(cx + 12, cy);
      ctx.lineTo(cx, cy + 12);
      ctx.lineTo(cx - 12, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const patternTex = makePatternTexture();
const patternMat = new THREE.MeshBasicMaterial({
  map: patternTex,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
  side: THREE.DoubleSide,
});

function patternPanel(parent, w, h, x, y, z, rotY = 0) {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patternMat);
  p.position.set(x, y, z);
  p.rotation.y = rotY;
  parent.add(p);
}

function terraceBorder(parent, w, d, x, y, z) {
  const t = 0.008;
  const inset = 0.09;
  box(parent, w - inset * 2, t, 0.018, C.gold, x, y, z - d / 2 + inset);
  box(parent, w - inset * 2, t, 0.018, C.gold, x, y, z + d / 2 - inset);
  box(parent, 0.018, t, d - inset * 2, C.gold, x - w / 2 + inset, y, z);
  box(parent, 0.018, t, d - inset * 2, C.gold, x + w / 2 - inset, y, z);
}

function stairs(parent, { x, y, z, w, d, steps, stepH, color = C.cream2 }) {
  for (let i = 0; i < steps; i++) {
    const h = stepH * (i + 1);
    box(parent, w, h, d, color, x, y + h / 2, z - i * d);
  }
}

function arch(parent, { x, y, z, w = 1.0, h = 0.9, d = 0.22, rotY = 0, color = C.cream2 }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);

  box(g, w, h, d, color, 0, h / 2, -d / 2);
  const pw = 0.15;
  box(g, pw, h * 0.78, d * 1.16, color, -w * 0.35, h * 0.39, 0.02);
  box(g, pw, h * 0.78, d * 1.16, color, w * 0.35, h * 0.39, 0.02);

  const top = new THREE.Mesh(new THREE.TorusGeometry(w * 0.35, 0.065, 8, 16, Math.PI), mat(color));
  top.position.set(0, h * 0.78, 0.02);
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const dark = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.58, h * 0.7),
    new THREE.MeshBasicMaterial({ color: C.tealDark })
  );
  dark.position.set(0, h * 0.37, -0.01);
  g.add(dark);

  box(g, w * 0.74, 0.032, d * 1.18, C.gold, 0, h * 0.78 + 0.07, 0.02);
  box(g, pw * 1.3, 0.045, d * 1.2, C.gold, -w * 0.35, h * 0.78, 0.02);
  box(g, pw * 1.3, 0.045, d * 1.2, C.gold, w * 0.35, h * 0.78, 0.02);
  return g;
}

function tower(parent, { x, y, z, r = 0.24, h = 0.9, color = C.cream, domeColor = C.coral, roof = 'dome' }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);

  cylinder(g, r * 1.34, r * 1.44, 0.06, 8, C.cream2, 0, 0.03, 0);
  cylinder(g, r, r * 1.08, h, 8, color, 0, h / 2, 0);
  cylinder(g, r * 1.2, r * 1.28, 0.07, 8, C.gold, 0, 0.035, 0);
  cylinder(g, r * 1.34, r * 1.34, 0.04, 8, C.cream, 0, h * 0.71, 0);
  torus(g, r * 1.16, 0.016, C.gold, 0, h * 0.73, 0, { roughness: 0.35, metalness: 0.45 });

  const winMat = new THREE.MeshBasicMaterial({ color: C.tealDark });
  g.userData.windows = winMat;
  g.userData.windowsOn = false;
  for (const [wx, wz] of [[0, r * 0.98], [r * 0.98, 0], [-r * 0.98, 0]]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.16), winMat);
    win.position.set(wx, h * 0.48, wz);
    win.lookAt(wx * 2, h * 0.48, wz * 2);
    g.add(win);
  }
  if (h > 0.8) {
    for (const [wx, wz] of [[0, r * 0.98], [r * 0.98, 0]]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.13), winMat);
      win.position.set(wx, h * 0.88, wz);
      win.lookAt(wx * 2, h * 0.88, wz * 2);
      g.add(win);
    }
  }

  if (roof === 'spire') {
    const spire = new THREE.Mesh(new THREE.ConeGeometry(r * 1.28, h * 0.58, 8), mat(domeColor));
    spire.position.y = h + h * 0.29;
    spire.castShadow = true;
    spire.receiveShadow = true;
    g.add(spire);
    torus(g, r * 1.08, 0.016, C.gold, 0, h, 0, { roughness: 0.35, metalness: 0.45 });
    cylinder(g, 0.02, 0.02, 0.22, 6, C.gold, 0, h + h * 0.58 + 0.08, 0);
  } else {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(r * 1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(domeColor)
    );
    dome.position.y = h;
    torus(g, r * 1.05, 0.015, C.gold, 0, h, 0, { roughness: 0.35, metalness: 0.45 });
    if (h > 0.8) {
      for (let i = 0; i < 3; i++) {
        torus(g, r * (1.02 - i * 0.14), 0.009, C.gold, 0, h + 0.06 + i * 0.075, 0, {
          roughness: 0.35,
          metalness: 0.45,
        });
      }
    }
    dome.castShadow = true;
    dome.receiveShadow = true;
    g.add(dome);
    cylinder(g, 0.018, 0.018, 0.18, 6, C.gold, 0, h + r * 0.72, 0);
  }
  return g;
}

function obelisk(parent, { x, y, z, h = 0.9, color = C.cream }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  cylinder(g, 0.022, 0.08, h, 4, color, 0, h / 2, 0);
  box(g, 0.13, 0.03, 0.13, C.gold, 0, h, 0);
  box(g, 0.18, 0.04, 0.18, C.gold, 0, 0.02, 0);
}

function column(parent, { x, y, z, h = 0.5, r = 0.05, color = C.cream }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  box(g, r * 2.5, 0.04, r * 2.5, C.cream2, 0, 0.02, 0);
  cylinder(g, r * 0.85, r, h, 8, color, 0, h / 2, 0);
  box(g, r * 2.5, 0.035, r * 2.5, C.gold, 0, h, 0);
  return g;
}

function tree(parent, { x, y, z, s = 1, round = false }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  cylinder(g, 0.05 * s, 0.075 * s, 0.38 * s, 5, '#8a6a4f', 0, 0.19 * s, 0);
  if (round) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28 * s, 0), mat(C.sage));
    crown.position.y = 0.56 * s;
    crown.castShadow = true;
    crown.receiveShadow = true;
    g.add(crown);
    const top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17 * s, 0), mat(C.mint));
    top.position.y = 0.75 * s;
    top.castShadow = true;
    g.add(top);
  } else {
    cone(g, 0.27 * s, 0.66 * s, 6, C.sage, 0, 0.58 * s, 0);
    cone(g, 0.2 * s, 0.48 * s, 6, C.mint, 0, 0.9 * s, 0);
    cone(g, 0.12 * s, 0.3 * s, 6, C.mint, 0, 1.13 * s, 0);
  }
  windSwayTargets.push({ object: g, phase: Math.random() * Math.PI * 2 });
}

function cactus(parent, { x, y, z, s = 1 }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  cylinder(g, 0.06 * s, 0.075 * s, 0.32 * s, 6, C.sage, 0, 0.16 * s, 0);
  const armL = cylinder(g, 0.035 * s, 0.045 * s, 0.18 * s, 6, C.sage, -0.09 * s, 0.2 * s, 0);
  armL.rotation.z = 0.7;
  const armR = cylinder(g, 0.035 * s, 0.045 * s, 0.15 * s, 6, C.sage, 0.09 * s, 0.17 * s, 0);
  armR.rotation.z = -0.8;
  const flower = new THREE.Mesh(new THREE.SphereGeometry(0.04 * s, 6, 4), mat(C.coral));
  flower.position.set(0, 0.35 * s, 0);
  g.add(flower);
  windSwayTargets.push({ object: g, phase: Math.random() * Math.PI * 2 });
}

function lantern(parent, { x, y, z, s = 1 }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  box(g, 0.12 * s, 0.03 * s, 0.12 * s, C.gold, 0, 0.015 * s, 0);
  box(g, 0.025 * s, 0.18 * s, 0.025 * s, C.gold, 0, 0.12 * s, 0);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(0.09 * s, 0.11 * s, 0.09 * s),
    new THREE.MeshStandardMaterial({
      color: '#ffd27a',
      emissive: '#ff9a3c',
      emissiveIntensity: 1.4,
      roughness: 0.4,
    })
  );
  glow.position.y = 0.17 * s;
  g.userData.glow = glow;
  g.userData.lanternOn = true;
  g.add(glow);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.09 * s, 0.07 * s, 4), mat(C.gold));
  roof.position.y = 0.26 * s;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  return g;
}

function niche(parent, x, y, z, w = 0.22, h = 0.26) {
  const f = 0.035;
  box(parent, w + 0.07, f, 0.03, C.cream2, x, y + h / 2 + 0.02, z);
  box(parent, w + 0.07, f, 0.03, C.cream2, x, y - h / 2 - 0.02, z);
  box(parent, f, h + 0.07, 0.03, C.cream2, x - w / 2 - 0.02, y, z);
  box(parent, f, h + 0.07, 0.03, C.cream2, x + w / 2 + 0.02, y, z);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: C.tealDark }));
  dark.position.set(x, y, z + 0.02);
  parent.add(dark);

  // arched hood + sill + keystone
  const hood = new THREE.Mesh(
    new THREE.TorusGeometry(w * 0.52, 0.018, 6, 14, Math.PI),
    mat(C.cream2)
  );
  hood.position.set(x, y + h / 2, z + 0.03);
  hood.castShadow = true;
  parent.add(hood);
  box(parent, 0.035, 0.045, 0.03, C.gold, x, y + h / 2 + 0.015, z + 0.035);
  box(parent, w + 0.1, 0.025, 0.045, C.gold, x, y - h / 2 - 0.035, z + 0.01);
}

// ---------- Island ----------
const island = new THREE.Group();
island.position.y = 0.1;
const windSwayTargets = [];
const initialYaw = parseFloat(PARAMS.get("yaw") || "0");
island.rotation.y = Number.isFinite(initialYaw) ? initialYaw : 0;
scene.add(island);

// ---------- Canopy scene ----------
const canopyScene = buildCanopyScene();
canopyScene.group.visible = false;
scene.add(canopyScene.group);
const duneScene = buildDuneScene();
duneScene.group.visible = false;
scene.add(duneScene.group);
const tundraScene = buildTundraScene();
tundraScene.group.visible = false;
scene.add(tundraScene.group);
const cliffScene = buildCliffScene();
cliffScene.group.visible = false;
scene.add(cliffScene.group);
let activeSceneGroup = island;
canopyScene.group.position.y = 0.1;
const SCENES = {
  cloud: { label: '云台', available: true, group: island, zoom: 0.9, scale: 1 },
  canopy: { label: '树冠', available: true, group: canopyScene.group, zoom: 0.86, scale: 0.84 },
  tundra: { label: '苔原', available: true, group: tundraScene.group, zoom: 0.86, scale: 0.95 },
  cliff: { label: '海崖', available: true, group: cliffScene.group, zoom: 0.84, scale: 0.9 },
  dune: { label: '沙丘', available: true, group: duneScene.group, zoom: 0.88, scale: 0.9 },
};
// Shared low-poly surface finish: keep all five scenes in the same material family.
const materialRoots = [island, canopyScene.group, duneScene.group, tundraScene.group, cliffScene.group];
for (const root of materialRoots) {
  root.traverse((object) => {
    if (!object.isMesh) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material || !material.isMeshStandardMaterial) continue;
      material.flatShading = true;
      material.roughness = Math.min(0.94, Math.max(0.78, material.roughness ?? 0.86));
      material.metalness = Math.min(0.12, material.metalness ?? 0);
      material.needsUpdate = true;
    }
  });
}

const sceneModuleTray = document.querySelector('#scene-module-tray');
const SCENE_MODULE_KEY = 'weather-station.scene-modules.v1';
const sceneModuleInstances = new Map();
let sceneSlotRings = [];
let pendingSceneModule = null;

function createRainChainModule() {
  const g = new THREE.Group();
  cylinder(g, 0.018, 0.018, 0.9, 5, '#9c8a6b', 0, 0.45, 0);
  for (let i = 0; i < 5; i++) {
    const ring = torus(g, 0.055, 0.012, '#c9a45e', 0, 0.82 - i * 0.14, 0);
    ring.rotation.y = i * 0.45;
  }
  cylinder(g, 0.1, 0.13, 0.16, 8, '#8e7a5b', 0, 0.08, 0);
  cylinder(g, 0.09, 0.09, 0.025, 8, '#86b8b0', 0, 0.17, 0);
  return g;
}
function createWindmillModule() {
  const g = new THREE.Group();
  cylinder(g, 0.16, 0.24, 0.65, 6, '#d2b78f', 0, 0.33, 0);
  cone(g, 0.24, 0.16, 6, '#8f6c4d', 0, 0.72, 0);
  const hub = new THREE.Group();
  hub.position.y = 0.72;
  for (let i = 0; i < 4; i++) {
    const blade = box(hub, 0.06, 0.55, 0.025, '#d9c39b', 0, 0.25, 0);
    blade.rotation.z = i * Math.PI / 2;
  }
  g.add(hub);
  g.userData.windmill = hub;
  return g;
}
function createGeothermalModule() {
  const g = new THREE.Group();
  cylinder(g, 0.46, 0.52, 0.08, 16, '#6f7469', 0, 0.04, 0);
  cylinder(g, 0.36, 0.38, 0.045, 16, '#72b1aa', 0, 0.09, 0);
  cylinder(g, 0.28, 0.3, 0.02, 16, '#bfe2d7', 0, 0.115, 0);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09 + (i % 2) * 0.03, 0), mat(i % 2 ? '#8b8a78' : '#6f7469'));
    stone.position.set(Math.cos(a) * 0.56, 0.03, Math.sin(a) * 0.56);
    stone.castShadow = true;
    g.add(stone);
  }
  const steam = [];
  for (let i = 0; i < 4; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: fogTexture, color: '#e5f2e8', transparent: true, opacity: 0, depthWrite: false }));
    sprite.position.set((i - 1.5) * 0.08, 0.25 + i * 0.1, 0.05);
    sprite.scale.set(0.4, 0.6, 1);
    g.add(sprite);
    steam.push(sprite);
  }
  g.userData.steam = steam;
  return g;
}
function createDockModule() {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    box(g, 0.08, 0.035, 0.9, i % 2 ? '#b79a72' : '#a88a65', -0.35 + i * 0.14, 0.03, 0);
  }
  for (const x of [-0.38, 0.38]) {
    for (const z of [-0.35, 0.35]) {
      cylinder(g, 0.026, 0.032, 0.55, 6, '#6f5a42', x, -0.18, z);
    }
  }
  const boat = new THREE.Group();
  box(boat, 0.34, 0.08, 0.18, '#c96f5c', 0, 0.04, 0);
  const sail = box(boat, 0.02, 0.32, 0.22, '#f3e5c8', 0, 0.24, 0);
  sail.rotation.z = -0.12;
  boat.position.set(0.75, 0.02, 0.1);
  g.add(boat);
  g.userData.boat = boat;
  return g;
}
function createBirdhouseModule() {
  const g = new THREE.Group();
  cylinder(g, 0.025, 0.035, 0.62, 5, '#7d5b42', 0, 0.31, 0);
  box(g, 0.24, 0.22, 0.2, '#c9a77f', 0, 0.68, 0);
  cone(g, 0.19, 0.16, 4, '#8a5b49', 0, 0.87, 0);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.045, 8), new THREE.MeshBasicMaterial({ color: '#273b35' }));
  hole.position.set(0, 0.7, 0.105);
  g.add(hole);
  box(g, 0.1, 0.018, 0.02, '#7d5b42', 0, 0.61, 0.13);
  return g;
}
function createAwningModule() {
  const g = new THREE.Group();
  for (const x of [-0.46, 0.46]) for (const z of [-0.3, 0.3]) {
    cylinder(g, 0.022, 0.03, 0.55, 5, '#7f5f43', x, 0.28, z);
  }
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.035, 0.72), mat('#c47b63'));
  cloth.position.y = 0.57;
  cloth.rotation.z = 0.035;
  cloth.castShadow = true;
  g.add(cloth);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.54), new THREE.MeshBasicMaterial({ color: '#b97f66', transparent: true, opacity: 0.55 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.03;
  g.add(rug);
  g.userData.cloth = cloth;
  return g;
}
function createSledModule() {
  const g = new THREE.Group();
  for (const x of [-0.2, 0.2]) {
    box(g, 0.045, 0.04, 0.78, '#5f4937', x, 0.06, 0);
    box(g, 0.035, 0.035, 0.84, '#c59b5d', x, 0.02, 0);
  }
  for (let i = 0; i < 4; i++) box(g, 0.42, 0.035, 0.1, '#a9794e', 0, 0.1, -0.28 + i * 0.19);
  box(g, 0.055, 0.045, 0.5, '#7d5b42', 0.2, 0.18, 0);
  box(g, 0.055, 0.045, 0.5, '#7d5b42', -0.2, 0.18, 0);
  return g;
}
function createTidePoolModule() {
  const g = new THREE.Group();
  cylinder(g, 0.48, 0.54, 0.05, 16, '#6d7168', 0, 0.025, 0);
  cylinder(g, 0.38, 0.42, 0.035, 16, '#78aaa4', 0, 0.055, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + (i % 2) * 0.02, 0), mat(i % 2 ? '#8b8a78' : '#626b65'));
    stone.position.set(Math.cos(a) * 0.52, 0.05, Math.sin(a) * 0.52);
    stone.scale.y = 0.5;
    stone.castShadow = true;
    g.add(stone);
  }
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), new THREE.MeshBasicMaterial({ color: i % 2 ? '#c9836b' : '#d6a25d' }));
    arm.position.set(Math.cos(a) * 0.12, 0.085, Math.sin(a) * 0.12);
    arm.scale.set(1.8, 0.35, 0.7);
    g.add(arm);
  }
  g.userData.pool = g.children[1];
  return g;
}
function createHammockModule() {
  const g = new THREE.Group();
  for (const x of [-0.62, 0.62]) {
    cylinder(g, 0.028, 0.035, 0.68, 5, '#72543e', x, 0.34, 0);
    box(g, 0.14, 0.035, 0.14, '#6b4d38', x, 0.02, 0);
  }
  const cloth = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.025, 0.36), mat('#c98e72'));
  cloth.position.y = 0.55;
  cloth.castShadow = true;
  g.add(cloth);
  for (let i = 0; i < 5; i++) {
    box(g, 0.018, 0.18, 0.018, '#c9a45e', -0.5 + i * 0.25, 0.65, -0.15);
    box(g, 0.018, 0.18, 0.018, '#c9a45e', -0.5 + i * 0.25, 0.65, 0.15);
  }
  g.userData.cloth = cloth;
  return g;
}
function createSundialModule() {
  const g = new THREE.Group();
  cylinder(g, 0.28, 0.34, 0.08, 12, '#8b7b61', 0, 0.04, 0);
  cylinder(g, 0.23, 0.25, 0.035, 12, '#c7a86f', 0, 0.09, 0);
  box(g, 0.035, 0.3, 0.035, '#a77d47', 0, 0.24, 0);
  box(g, 0.16, 0.022, 0.022, '#a77d47', 0.07, 0.36, 0);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    box(g, 0.012, 0.09, 0.012, '#c7a86f', Math.cos(a) * 0.27, 0.11, Math.sin(a) * 0.27).rotation.y = -a;
  }
  g.userData.dial = g.children[2];
  return g;
}
function createSnowLanternModule() {
  const g = new THREE.Group();
  const snow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 4), mat('#dce7e5'));
  snow.scale.y = 0.3;
  snow.position.y = 0.04;
  g.add(snow);
  box(g, 0.16, 0.2, 0.16, '#efe7d1', 0, 0.22, 0);
  box(g, 0.12, 0.12, 0.12, '#ffd88d', 0, 0.22, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.12, 4), mat('#d9d2bd'));
  roof.position.y = 0.38;
  g.add(roof);
  const glow = new THREE.PointLight('#ffd28a', 0.65, 2.0, 2);
  glow.position.set(0, 0.25, 0);
  g.add(glow);
  g.userData.lantern = g.children[2];
  return g;
}
function createSignalFlagModule() {
  const g = new THREE.Group();
  cylinder(g, 0.022, 0.03, 0.9, 6, '#6d573f', 0, 0.45, 0);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.28), new THREE.MeshBasicMaterial({ color: '#c47b63', side: THREE.DoubleSide, transparent: true, opacity: 0.9 }));
  cloth.position.set(0.25, 0.72, 0);
  g.add(cloth);
  box(g, 0.11, 0.04, 0.11, '#6d573f', 0, 0.02, 0);
  g.userData.flag = cloth;
  return g;
}
const SCENE_SLOTS = {
  canopy: [[1.55, 0.35, 1.0], [-1.35, 0.35, 1.05], [-1.65, 0.35, -0.6]],
  dune: [[0.95, 0.31, 1.55], [-0.2, 0.31, 1.65], [0.2, 0.31, -1.2]],
  tundra: [[-1.55, 0.3, -0.85], [-0.5, 0.3, 1.5], [1.55, 0.3, 1.1]],
  cliff: [[1.7, -0.18, 1.0], [-1.55, 0.3, -0.85], [0.3, -0.15, -1.0]],
};
const SCENE_EXCLUSIONS = {
  canopy: [
    { label: '主树', x: -0.04, z: 0.02, r: 1.0 },
    { label: '树屋', x: 0.96, z: 0.22, r: 0.75 },
  ],
  dune: [
    { label: '塔', x: 0.92, z: 0.18, r: 0.9 },
    { label: '凉亭', x: -1.12, z: 0.42, r: 0.85 },
    { label: '营地', x: -1.55, z: 1.22, r: 0.65 },
    { label: '绿洲', x: 1.32, z: -0.72, r: 0.55 },
    { label: '遗迹', x: -1.3, z: -1.45, r: 0.7 },
  ],
  tundra: [
    { label: '石屋', x: -1.1, z: 0.45, r: 0.75 },
    { label: '桅杆', x: 0.9, z: 0.02, r: 0.55 },
    { label: '冻湖', x: 1.22, z: -0.72, r: 0.55 },
  ],
  cliff: [
    { label: '灯塔', x: 0.72, z: 0.05, r: 0.7 },
    { label: '小屋', x: -1.12, z: 0.44, r: 0.75 },
    { label: '潮池', x: 1.2, z: -0.78, r: 0.55 },
  ],
};
const SCENE_BOUNDS = { canopy: 2.3, dune: 2.4, tundra: 2.5, cliff: 2.2 };
function slotPosition(sceneId, slot, option) {
  const p = (SCENE_SLOTS[sceneId] || [[0, 0.2, 0]])[slot];
  if (!p) return [0, 0.2, 0];
  if (option?.placement === 'ground' && SCENES[sceneId]?.groundHeightAt) {
    return [p[0], SCENES[sceneId].groundHeightAt(p[0], p[2]) + 0.02, p[2]];
  }
  return p;
}
function checkSceneModulePlacement(sceneId, slot, option) {
  if (!option) return { ok: false, reason: '没有选择模块' };
  const pos = slotPosition(sceneId, slot, option);
  const r = option.footprint || 0.3;
  if (option.placement !== 'water' && Math.hypot(pos[0], pos[2]) + r * 0.5 > (SCENE_BOUNDS[sceneId] || 2.4)) {
    return { ok: false, reason: '太靠近岛边缘' };
  }
  for (const zone of SCENE_EXCLUSIONS[sceneId] || []) {
    if (Math.hypot(pos[0] - zone.x, pos[2] - zone.z) < r + zone.r) {
      return { ok: false, reason: `会碰到${zone.label}` };
    }
  }
  for (const item of sceneModuleInstances.values()) {
    if (item.sceneId !== sceneId || item.slot === slot) continue;
    const other = item.group.position;
    if (Math.hypot(pos[0] - other.x, pos[2] - other.z) < r + (item.option.footprint || 0.3)) {
      return { ok: false, reason: '会和已有组件重叠' };
    }
  }
  return { ok: true, reason: '' };
}
const SCENE_MODULES = {
  canopy: [
    { id: 'rain-chain', label: '雨链', desc: '雨天滴水 · 风天轻响', footprint: 0.16, placement: 'hanging', create: createRainChainModule },
    { id: 'birdhouse', label: '鸟屋', desc: '白天有鸟停靠', footprint: 0.28, placement: 'ground', create: createBirdhouseModule },
    { id: 'hammock', label: '吊床', desc: '风天轻轻摆动', footprint: 0.55, placement: 'ground', create: createHammockModule },
  ],
  dune: [
    { id: 'windmill', label: '风车', desc: '风越大转得越快', footprint: 0.42, placement: 'ground', create: createWindmillModule },
    { id: 'awning', label: '绿洲纱帐', desc: '风天轻轻飘动', footprint: 0.6, placement: 'ground', create: createAwningModule },
    { id: 'sundial', label: '日晷', desc: '随时间移动的影子', footprint: 0.28, placement: 'ground', create: createSundialModule },
  ],
  tundra: [
    { id: 'geothermal', label: '地热池', desc: '雪地里的暖光与蒸汽', footprint: 0.52, placement: 'ground', create: createGeothermalModule },
    { id: 'sled', label: '雪橇', desc: '停在石屋旁', footprint: 0.42, placement: 'ground', create: createSledModule },
    { id: 'snow-lantern', label: '雪灯', desc: '夜里的一点暖光', footprint: 0.24, placement: 'ground', create: createSnowLanternModule },
  ],
  cliff: [
    { id: 'dock', label: '小码头', desc: '小船随浪轻晃', footprint: 0.52, placement: 'water', create: createDockModule },
    { id: 'tide-pool', label: '潮池', desc: '退潮时露出的小生命', footprint: 0.52, placement: 'ground', create: createTidePoolModule },
    { id: 'signal-flag', label: '信号旗', desc: '风天快速飘动', footprint: 0.2, placement: 'ground', create: createSignalFlagModule },
  ],
};

function loadSceneModuleState() {
  try {
    const raw = localStorage.getItem(SCENE_MODULE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) { return {}; }
}
function saveSceneModuleState() {
  if (IS_DEMO) return;
  const stateMap = {};
  for (const { sceneId, option, slot } of sceneModuleInstances.values()) {
    if (!stateMap[sceneId]) stateMap[sceneId] = [];
    stateMap[sceneId].push({ id: option.id, slot });
  }
  try { localStorage.setItem(SCENE_MODULE_KEY, JSON.stringify(stateMap)); persistSnapshot().catch(() => {}); } catch (e) {}
}
function sceneModuleCount(sceneId) {
  return [...sceneModuleInstances.values()].filter((item) => item.sceneId === sceneId).length;
}
function firstFreeSlot(sceneId) {
  const occupied = new Set([...sceneModuleInstances.values()].filter((item) => item.sceneId === sceneId).map((item) => item.slot));
  return [0, 1, 2].find((slot) => !occupied.has(slot));
}
function findValidSlot(sceneId, option) {
  const occupied = new Set([...sceneModuleInstances.values()].filter((item) => item.sceneId === sceneId).map((item) => item.slot));
  let fallback = null;
  for (const slot of [0, 1, 2]) {
    if (occupied.has(slot)) continue;
    const check = checkSceneModulePlacement(sceneId, slot, option);
    if (check.ok) return { slot, check };
    if (!fallback) fallback = { slot, check };
  }
  return fallback;
}
function clearSceneSlotRings() {
  for (const ring of sceneSlotRings) {
    if (ring.parent) ring.parent.remove(ring);
    ring.geometry.dispose();
    ring.material.dispose();
  }
  sceneSlotRings = [];
}
function showSceneSlotRings() {
  clearSceneSlotRings();
  if (!SCENE_SLOTS[activeSceneId]) return;
  const occupied = new Set([...sceneModuleInstances.values()].filter((item) => item.sceneId === activeSceneId).map((item) => item.slot));
  SCENE_SLOTS[activeSceneId].forEach((pos, index) => {
    if (occupied.has(index)) return;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.23, 24),
      new THREE.MeshBasicMaterial({ color: '#e2b96b', transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos[0], pos[1] + 0.02, pos[2]);
    activeSceneGroup.add(ring);
    sceneSlotRings.push(ring);
  });
}
function updateSceneModuleCountUI() {
  const addButton = document.querySelector('.add-btn');
  if (!addButton) return;
  if (activeSceneId === 'cloud') addButton.textContent = '+ ADD';
  else addButton.textContent = `+ 布置 ${sceneModuleCount(activeSceneId)}/3`;
}
function clearPendingSceneModule() {
  if (!pendingSceneModule) return;
  const { group } = pendingSceneModule;
  if (group.parent) group.parent.remove(group);
  group.traverse((object) => {
    if (!object.isMesh) return;
    if (object.geometry) object.geometry.dispose();
    if (object.material) object.material.dispose();
  });
  pendingSceneModule = null;
}
function previewSceneModule(option) {
  if (!option || activeSceneId === 'cloud') return;
  const placement = findValidSlot(activeSceneId, option);
  if (!placement) { showToast('这个场景的 3 个位置已经放满了'); return; }
  const free = placement.slot;
  const check = placement.check;
  clearPendingSceneModule();
  clearSceneSlotRings();
  const group = option.create();
  const pos = slotPosition(activeSceneId, free, option);
  group.position.set(pos[0], pos[1], pos[2]);
  group.scale.setScalar(1.0);
  group.traverse((object) => {
    if (!object.isMesh) return;
    object.material = Array.isArray(object.material)
      ? object.material.map((material) => material && material.clone())
      : object.material && object.material.clone();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material) continue;
      material.transparent = true;
      material.opacity = check.ok ? 0.48 : 0.28;
      material.depthWrite = false;
      if (!check.ok && material.color) material.color.set('#b86458');
    }
  });
  activeSceneGroup.add(group);
  pendingSceneModule = { option, group, slot: free, valid: check.ok, reason: check.reason };
  showTrayElement(sceneModuleTray);
  sceneModuleTray.innerHTML = `
    <div class="scene-module-preview-title">${escapeHtml(option.label)} · ${check.ok ? '可放置' : '不可放置'}</div>
    <div class="scene-module-preview-desc">${escapeHtml(check.ok ? (option.desc || '') : check.reason)}</div>
    <button class="scene-module-confirm" type="button" ${check.ok ? '' : 'disabled'}>${check.ok ? `放置到槽位 ${free + 1}` : '位置不可用'}</button>
    <button class="scene-module-cancel" type="button">取消</button>`;
  sceneModuleTray.querySelector('.scene-module-confirm')?.addEventListener('click', confirmSceneModule);
  sceneModuleTray.querySelector('.scene-module-cancel')?.addEventListener('click', () => {
    clearPendingSceneModule();
    updateSceneModuleTray();
    showSceneSlotRings();
  });
}
function confirmSceneModule() {
  if (!pendingSceneModule || !pendingSceneModule.valid) return;
  const { option, slot } = pendingSceneModule;
  clearPendingSceneModule();
  addSceneModule(option, { slotIndex: slot });
}
function updateSceneModuleTray() {
  if (!sceneModuleTray) return;
  if (activeSceneId === 'cloud') { hideTrayElement(sceneModuleTray); return; }
  const options = SCENE_MODULES[activeSceneId] || [];
  const free = firstFreeSlot(activeSceneId);
  const placedOptions = new Set([...sceneModuleInstances.values()].filter((item) => item.sceneId === activeSceneId).map((item) => item.option.id));
  sceneModuleTray.innerHTML = '';
  for (const option of options) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'scene-module-card';
    button.innerHTML = `<b>${escapeHtml(option.label)}</b><span>${escapeHtml(option.desc || '')}</span>`;
    button.disabled = free === undefined || placedOptions.has(option.id);
    button.addEventListener('click', () => previewSceneModule(option));
    sceneModuleTray.appendChild(button);
  }
  if (free === undefined) {
    const full = document.createElement('div');
    full.className = 'scene-module-full';
    full.textContent = '这个场景的 3 个位置已经放满了';
    sceneModuleTray.appendChild(full);
  }
}
function toggleSceneModuleTray() {
  if (!sceneModuleTray) return;
  if (activeSceneId === 'cloud') return;
  const isOpen = sceneModuleTray.classList.contains('is-open');
  if (!isOpen) {
    updateSceneModuleTray();
    showSceneSlotRings();
    showTrayElement(sceneModuleTray);
  } else {
    clearSceneSlotRings();
    clearPendingSceneModule();
    hideTrayElement(sceneModuleTray);
  }
}
function addSceneModule(option, { restore = false, slotIndex = null } = {}) {
  if (!option || activeSceneId === 'cloud') return;
  const sceneId = activeSceneId;
  if (!restore && [...sceneModuleInstances.values()].some((item) => item.sceneId === sceneId && item.option.id === option.id)) {
    showToast('这个场景已经有这个模块了');
    return;
  }
  const slot = slotIndex === null ? firstFreeSlot(sceneId) : slotIndex;
  if (slot === undefined) { showToast('这个场景已经放满了'); return; }
  const key = `${sceneId}:${slot}`;
  if (sceneModuleInstances.has(key)) return;
  if (!restore) {
    const check = checkSceneModulePlacement(sceneId, slot, option);
    if (!check.ok) { showToast(check.reason); return; }
  }
  const group = option.create();
  const pos = slotPosition(sceneId, slot, option);
  group.position.set(pos[0], pos[1], pos[2]);
  group.scale.setScalar(1.0);
  group.userData.sceneModuleLabel = option.label;
  SCENES[sceneId].group.add(group);
  sceneModuleInstances.set(key, { sceneId, group, option, slot });
  saveSceneModuleState();
  if (!restore) {
    clearSceneSlotRings();
    hideTrayElement(sceneModuleTray);
    updateSceneModuleCountUI();
    updateSceneUI();
    showToast(`${option.label} · 已放入${SCENES[sceneId].label}`);
    sfxChime();
    focusSceneModule(group);
  }
}
function focusSceneModule(group) {
  const startZoom = camera.zoom;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.25, 0.31, 32),
    new THREE.MeshBasicMaterial({ color: '#e8c47e', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(group.position);
  ring.position.y += 0.02;
  activeSceneGroup.add(ring);
  tween(620, (e) => {
    camera.zoom = startZoom + Math.sin(e * Math.PI) * 0.07;
    camera.updateProjectionMatrix();
    ring.scale.setScalar(0.8 + e * 0.5);
    ring.material.opacity = 0.9 * (1 - e);
  }, () => {
    camera.zoom = startZoom;
    camera.updateProjectionMatrix();
    if (ring.parent) ring.parent.remove(ring);
    ring.geometry.dispose();
    ring.material.dispose();
  }, easeOutCubic);
}
function restoreSceneModules() {
  const data = loadSceneModuleState();
  for (const [sceneId, items] of Object.entries(data)) {
    const options = SCENE_MODULES[sceneId] || [];
    for (const item of items) {
      const option = options.find((entry) => entry.id === item.id);
      if (!option) continue;
      const previousScene = activeSceneId;
      activeSceneId = sceneId;
      addSceneModule(option, { restore: true, slotIndex: item.slot });
      activeSceneId = previousScene;
    }
  }
  updateSceneModuleCountUI();
}
function removeSceneModule(instance) {
  if (!instance) return;
  const key = `${instance.sceneId}:${instance.slot}`;
  if (instance.group.parent) instance.group.parent.remove(instance.group);
  instance.group.traverse((object) => {
    if (!object.isMesh) return;
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach((material) => material && material.dispose());
    }
  });
  sceneModuleInstances.delete(key);
  saveSceneModuleState();
  hideTrayElement(sceneModuleTray);
  updateSceneModuleCountUI();
  updateSceneUI();
  showToast(`${instance.option.label} · 已移除`);
}
function openSceneModuleActions(instance) {
  if (!instance) return;
  const { option } = instance;
  showTrayElement(sceneModuleTray);
  sceneModuleTray.innerHTML = `
    <div class="scene-module-preview-title">${escapeHtml(option.label)}</div>
    <div class="scene-module-preview-desc">这个位置已经放置</div>
    <button class="scene-module-cancel" type="button">替换</button>
    <button class="scene-module-remove" type="button">移除</button>`;
  sceneModuleTray.querySelector('.scene-module-cancel')?.addEventListener('click', () => {
    removeSceneModule(instance);
    updateSceneModuleTray();
    showSceneSlotRings();
  });
  sceneModuleTray.querySelector('.scene-module-remove')?.addEventListener('click', () => removeSceneModule(instance));
}
function updateSceneModules(dt, t) {
  sceneSlotRings.forEach((ring, index) => {
    const pulse = 1 + Math.sin(t * 3 + index) * 0.08;
    ring.scale.setScalar(pulse);
    ring.material.opacity = 0.45 + Math.sin(t * 3 + index) * 0.15;
  });
  for (const { sceneId, group, option } of sceneModuleInstances.values()) {
    if (sceneId !== activeSceneId) continue;
    if (option.id === 'windmill' && group.userData.windmill) {
      const wind = currentWeatherValue('wind', 0.3);
      group.userData.windmill.rotation.z += dt * (0.35 + wind * 1.8);
    }
    if (option.id === 'geothermal') {
      for (let i = 0; i < (group.userData.steam || []).length; i++) {
        const sprite = group.userData.steam[i];
        sprite.position.y = 0.24 + ((t * 0.08 + i * 0.22) % 1) * 0.7;
        sprite.material.opacity = 0.08 + Math.sin(t * 1.3 + i) * 0.03;
      }
    }
    if (option.id === 'awning' && group.userData.cloth) {
      const wind = currentWeatherValue('wind', 0.3);
      group.userData.cloth.rotation.z = 0.035 + Math.sin(t * 1.8) * 0.025 * (0.4 + wind);
      group.userData.cloth.rotation.x = Math.sin(t * 1.3) * 0.01 * (0.3 + wind);
    }
    if (option.id === 'hammock' && group.userData.cloth) {
      const wind = currentWeatherValue('wind', 0.3);
      group.userData.cloth.rotation.z = Math.sin(t * 1.7) * 0.035 * (0.4 + wind);
    }
    if (option.id === 'signal-flag' && group.userData.flag) {
      const wind = currentWeatherValue('wind', 0.3);
      group.userData.flag.rotation.y = Math.sin(t * 2.3) * 0.35 * (0.3 + wind);
      group.userData.flag.rotation.z = Math.sin(t * 1.5) * 0.04;
    }
    if (option.id === 'snow-lantern' && group.userData.lantern) {
      group.userData.lantern.material.opacity = 0.7 + Math.sin(t * 2.1) * 0.08;
    }
    if (option.id === 'sundial' && group.userData.dial) {
      group.userData.dial.rotation.y = (timeState.minutes / 1440) * Math.PI * 2;
    }
    if (option.id === 'tide-pool' && group.userData.pool) {
      const wet = currentWeatherValue('rain', 0) + currentWeatherValue('mist', 0);
      group.userData.pool.material.opacity = 0.45 + Math.min(0.35, wet * 0.35);
      group.userData.pool.scale.set(1 + Math.sin(t * 1.5) * 0.015, 1, 1 + Math.sin(t * 1.5) * 0.015);
    }
    if (option.id === 'dock' && group.userData.boat) {
      group.userData.boat.position.y = 0.02 + Math.sin(t * 0.9) * 0.025;
      group.userData.boat.rotation.z = Math.sin(t * 0.7) * 0.03;
    }
  }
}

const SCENE_EXPOSURE = {
  cloud: 1.0,
  canopy: 1.04,
  dune: 1.0,
  tundra: 1.02,
  cliff: 1.04,
};
function sceneExposure(base) {
  return base * (SCENE_EXPOSURE[state.scene] || 1);
}

const sceneVeil = document.querySelector('#scene-veil');
const scenePicker = document.querySelector('#scene-picker');
const sceneCurrent = document.querySelector('#scene-current');
const sceneCurrentLabel = document.querySelector('#scene-current-label');
const sceneMenu = document.querySelector('#scene-menu');
const sceneMenuBackdrop = document.querySelector('#scene-menu-backdrop');
const sceneMenuClose = document.querySelector('#scene-menu-close');
const sceneOptions = [...document.querySelectorAll('.scene-option')];
let activeSceneId = 'cloud';
let sceneTransitioning = false;
function sceneZoomForViewport(base = SCENES[activeSceneId]?.zoom || 1) {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const boost = aspect < 0.7 ? 1.16 : aspect < 1 ? 1.08 : 1;
  return base * boost;
}

function updateSceneUI() {
  const scene = SCENES[activeSceneId];
  document.body.dataset.scene = activeSceneId;
  const addButton = document.querySelector('.add-btn');
  const addTray = document.querySelector('.add-tray');
  const cloudOnly = activeSceneId === 'cloud';
  if (addButton) {
    addButton.disabled = false;
    addButton.classList.remove('is-unavailable');
    addButton.title = cloudOnly ? '添加小物件' : '布置场景模块';
  }
  if (addTray && !cloudOnly) hideTrayElement(addTray);
  if (sceneModuleTray) hideTrayElement(sceneModuleTray);
  clearSceneSlotRings();
  clearPendingSceneModule();
  updateSceneModuleCountUI();
  if (sceneCurrentLabel) sceneCurrentLabel.textContent = scene.label;
  if (sceneCurrent) {
    const activeOption = sceneOptions.find((option) => option.dataset.scene === activeSceneId);
    const icon = activeOption && activeOption.querySelector('.scene-icon');
    const currentIcon = sceneCurrent.querySelector('.scene-icon');
    if (icon && currentIcon) currentIcon.innerHTML = icon.innerHTML;
  }
  sceneOptions.forEach((option) => {
    const isActive = option.dataset.scene === activeSceneId;
    option.classList.toggle('is-active', isActive);
    option.setAttribute('aria-current', isActive ? 'true' : 'false');
  });
}
function closeSceneMenu() {
  if (!sceneMenu) return;
  sceneMenu.classList.remove('is-open');
  if (sceneCurrent) sceneCurrent.setAttribute('aria-expanded', 'false');
  if (sceneMenuBackdrop) sceneMenuBackdrop.hidden = true;
  document.body.classList.remove('scene-menu-open');
}
function toggleSceneMenu() {
  if (!sceneMenu) return;
  const next = !sceneMenu.classList.contains('is-open');
  sceneMenu.classList.toggle('is-open', next);
  if (sceneCurrent) sceneCurrent.setAttribute('aria-expanded', String(next));
  if (sceneMenuBackdrop) sceneMenuBackdrop.hidden = !next;
  document.body.classList.toggle('scene-menu-open', next);
  // T9 I4: the menu grows out of the scene button, not from a generic corner.
  if (next && sceneCurrent && sceneMenu && sceneMenu.animate && !reducedMotion) {
    const btn = sceneCurrent.getBoundingClientRect();
    const menu = sceneMenu.getBoundingClientRect();
    sceneMenu.style.transformOrigin = `${Math.round(btn.left - menu.left + 12)}px ${Math.round(btn.bottom - menu.top)}px`;
    sceneMenu.animate(
      [{ opacity: 0, transform: 'scale(0.9)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 170, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }
}
function cleanSceneQuery() {
  try {
    const url = new URL(location.href);
    if (!url.searchParams.has('scene')) return;
    url.searchParams.delete('scene');
    const next = url.pathname + (url.search ? url.search : '') + url.hash;
    history.replaceState({}, '', next);
  } catch (e) {}
}
function switchScene(id, { instant = false } = {}) {
  if (!SCENES[id] || !SCENES[id].available || id === activeSceneId || sceneTransitioning) return;
  if (!instant && window.matchMedia('(prefers-reduced-motion: reduce)').matches) instant = true;
  const previous = SCENES[activeSceneId];
  const next = SCENES[id];
  const go = () => {
    const yaw = previous.group.rotation.y;
    next.group.position.y = 0.1;
    next.group.scale.setScalar(next.scale || 1);
    next.group.rotation.y = yaw;
    next.group.visible = true;
    previous.group.visible = false;
    activeSceneGroup = next.group;
    activeSceneId = id;
    state.scene = id;
    renderer.toneMappingExposure = sceneExposure(VARIANTS[state.weather].exposure);
    zoomTarget = sceneZoomForViewport(next.zoom || 1);
    zoomCurrent = zoomTarget;
    camera.zoom = zoomCurrent;
    camera.updateProjectionMatrix();
    updateSceneUI();
    closeSceneMenu();
    cleanSceneQuery();
    // T9 I4: the picker itself changes form first — no per-step toast.
  };
  if (instant) { go(); return; }
  sceneTransitioning = true;
  if (sceneVeil) sceneVeil.classList.add('is-on');
  setTimeout(go, 120);
  setTimeout(() => { if (sceneVeil) sceneVeil.classList.remove('is-on'); }, 240);
  setTimeout(() => { sceneTransitioning = false; }, 420);
}
updateSceneUI();


// faceted floating rock base
cylinder(island, 1.85, 0.2, 1.35, 6, C.tealDark, 0, -0.92, 0);
for (let i = 0; i < 3; i++) {
  const a = (i / 3) * Math.PI * 2 + 0.3;
  const chunk = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + i * 0.03, 0), mat(C.teal));
  chunk.position.set(Math.cos(a) * 1.1, -1.35 - i * 0.08, Math.sin(a) * 0.95);
  chunk.castShadow = true;
  island.add(chunk);
}

// terraces from BASE_SPEC
function cornice(w, d, x, y, z, color = C.cream2) {
  box(island, w + 0.05, 0.04, d + 0.05, color, x, y, z);
  box(island, w + 0.015, 0.012, d + 0.015, '#3d5f5a', x, y - 0.026, z);
}
for (const tier of BASE_SPEC.tiers) {
  box(island, tier.w, tier.h, tier.d, tier.color, tier.x, tier.y, tier.z);
}
for (const tier of BASE_SPEC.tiers) {
  cornice(tier.w, tier.d, tier.x, tier.corniceY, tier.z, tier.corniceColor);
}

// grand stair: two flights
stairs(island, BASE_SPEC.axis.stairMain);
stairs(island, BASE_SPEC.axis.stairUpper);
stairs(island, BASE_SPEC.axis.sideStair);

for (let i = 0; i < 5; i++) {
  const h = 0.12 + 0.08 * (i + 1);
  const z = 1.45 - i * 0.24;
  for (const x of [-0.29, 0.39]) {
    box(island, 0.065, h, 0.22, C.cream2, x, 0.4 + h / 2, z);
    box(island, 0.078, 0.015, 0.23, C.gold, x, 0.4 + h, z);
  }
}

box(island, 0.7, 0.055, 0.38, C.cream2, 0.05, 0.805, 0.6);
box(island, 0.74, 0.012, 0.03, C.gold, 0.05, 0.835, 0.41);

// gateway: single arch and 3-arch arcade, prebuilt and toggled
const gateVariants = {
  single: new THREE.Group(),
  arcade: new THREE.Group(),
};
island.add(gateVariants.single);
island.add(gateVariants.arcade);
arch(gateVariants.single, BASE_SPEC.axis.gate);
gateVariants.single.userData = { moduleId: 'gate', label: '门廊' };
for (const dx of [-0.38, 0, 0.38]) {
  arch(gateVariants.arcade, { x: 0.05 + dx, y: 0.8, z: 0.92, w: 0.32, h: 0.72, d: 0.18, color: C.cream2 });
}
gateVariants.arcade.userData = { moduleId: 'gate', label: '三拱门廊' };
for (const [key, group] of Object.entries(gateVariants)) {
  group.visible = key === state.gate;
  group.userData.baseY = 0;
}

// back arcade
arch(island, { x: -1.0, y: 0.8, z: -0.82, w: 0.5, h: 0.55, d: 0.16, color: C.cream });
arch(island, { x: -0.42, y: 0.8, z: -0.82, w: 0.5, h: 0.55, d: 0.16, color: C.cream });
arch(island, { x: 0.16, y: 0.8, z: -0.82, w: 0.5, h: 0.55, d: 0.16, color: C.cream });

// towers: dome / spire prebuilt, side tower fixed
const towerVariants = {
  dome: tower(island, { ...BASE_SPEC.axis.mainTower, roof: 'dome' }),
  spire: tower(island, { ...BASE_SPEC.axis.mainTower, roof: 'spire' }),
};
for (const [key, group] of Object.entries(towerVariants)) {
  group.userData = { moduleId: 'main-tower', label: key === 'dome' ? '主塔 · 穹顶' : '主塔 · 尖顶', baseY: group.position.y };
  group.visible = key === state.tower;
}
const sideTower = tower(island, BASE_SPEC.axis.sideTower);
sideTower.userData = { moduleId: 'side-tower', label: '侧塔' };
// a small weather vane on the main observatory
const cloudVane = new THREE.Group();
cloudVane.position.set(0.05, 2.72, -0.12);
island.add(cloudVane);
cylinder(cloudVane, 0.012, 0.018, 0.34, 5, C.gold, 0, 0.17, 0);
box(cloudVane, 0.32, 0.022, 0.022, C.gold, 0, 0.34, 0);
box(cloudVane, 0.045, 0.09, 0.13, C.gold, -0.13, 0.34, 0);
const vaneBall = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), mat(C.goldLight));
vaneBall.position.set(0, 0.34, 0);
cloudVane.add(vaneBall);

// obelisks
obelisk(island, { x: -1.5, y: 0.4, z: 0.5, h: 0.95, color: C.cream });
obelisk(island, { x: 1.38, y: 0.4, z: -0.5, h: 0.8, color: C.cream2 });

// trees / cacti
tree(island, { x: -1.72, y: 0.4, z: 1.2, s: 1.0 });
tree(island, { x: -1.08, y: 1.14, z: -0.42, s: 0.78 });
tree(island, { x: 1.25, y: 0.8, z: 1.18, s: 0.9 });
tree(island, { x: 1.0, y: 1.14, z: 0.08, s: 0.78, round: true });
cactus(island, { x: -0.4, y: 0.4, z: 1.16, s: 1.0 });
cactus(island, { x: 0.5, y: 0.4, z: 1.2, s: 0.8 });
cactus(island, { x: -0.55, y: 1.48, z: 0.25, s: 0.7 });

if (P.garden) {
  tree(island, { x: 1.55, y: 0.4, z: 0.1, s: 0.72, round: true });
  tree(island, { x: 0.92, y: 1.14, z: -0.52, s: 0.62 });
  cactus(island, { x: 1.55, y: 0.4, z: 0.35, s: 0.65 });
}

// pool + bridge + waterfall
const water = new THREE.Mesh(
  new THREE.CylinderGeometry(0.62, 0.62, 0.045, 24),
  new THREE.MeshStandardMaterial({ color: C.water, roughness: 0.2, metalness: 0.08 })
);
water.position.set(-0.82, 0.42, 0.72);
water.receiveShadow = true;
water.material.userData.paletteRole = 'water';
allMaterials.push(water.material);
island.add(water);
torus(island, 0.64, 0.025, C.cream, -0.82, 0.445, 0.72);
box(island, 0.95, 0.05, 0.18, C.cream, -0.82, 0.55, 0.72);
const bridgeArchGroup = new THREE.Group();
island.add(bridgeArchGroup);
for (const dx of [-0.22, 0.22]) {
  const a = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 6, 12, Math.PI), mat(C.cream));
  a.position.set(-0.82 + dx, 0.44, 0.72);
  a.castShadow = true;
  bridgeArchGroup.add(a);
}
bridgeArchGroup.visible = state.bridge === 'arch';
bridgeArchGroup.userData = { moduleId: 'bridge', label: '桥拱', baseY: 0 };
const bridgeFlatGroup = new THREE.Group();
bridgeFlatGroup.visible = state.bridge === 'flat';
island.add(bridgeFlatGroup);

const moduleGroups = {
  tower: towerVariants,
  gate: gateVariants,
  bridge: { arch: bridgeArchGroup, flat: bridgeFlatGroup },
};
const currentModules = { tower: state.tower, gate: state.gate, bridge: state.bridge };

function swapModule(key, value) {
  if (!moduleGroups[key] || !moduleGroups[key][value] || state[key] === value) return;
  const oldGroup = moduleGroups[key][currentModules[key]];
  const newGroup = moduleGroups[key][value];
  state[key] = value;
  currentModules[key] = value;
  syncUI();
  if (trayKey) refreshTrayActive();
  const url = new URL(location.href);
  url.searchParams.set(key, value);
  history.replaceState(null, "", url);
  if (!oldGroup || oldGroup === newGroup) return;

  const oldY = oldGroup.userData.baseY ?? oldGroup.position.y;
  const newY = newGroup.userData.baseY ?? newGroup.position.y;
  if (selectionRing) {
    island.remove(selectionRing);
    selectionRing = null;
  }
  tween(120, (e) => {
    oldGroup.scale.setScalar(1 - 0.06 * e);
    oldGroup.position.y = oldY + 0.02 * e;
  }, () => { oldGroup.visible = false; }, easeOutCubic);

  newGroup.visible = true;
  newGroup.scale.setScalar(0.86);
  newGroup.position.y = newY + 0.06;
  setTimeout(() => {
    tween(320, (e) => {
      newGroup.scale.setScalar(0.86 + 0.14 * e);
      newGroup.position.y = newY + 0.06 * (1 - e);
    }, () => {
      newGroup.scale.setScalar(1);
      newGroup.position.y = newY;
    }, easeOutBack);
  }, 90);
}

document.querySelectorAll(".module-link").forEach((a) => {
  a.addEventListener("click", (event) => {
    event.preventDefault();
    swapModule(a.dataset.key, a.dataset.value);
  });
});

function showTrayElement(el) {
  if (!el) return;
  clearTimeout(el._trayHideTimer);
  const wasHidden = el.hidden;
  el.hidden = false;
  if (!wasHidden) {
    el.classList.add('is-open');
    return;
  }
  el.classList.remove('is-open');
  void el.offsetWidth;
  requestAnimationFrame(() => el.classList.add('is-open'));
}

function hideTrayElement(el) {
  if (!el) return;
  el.classList.remove('is-open');
  clearTimeout(el._trayHideTimer);
  el._trayHideTimer = setTimeout(() => {
    el.hidden = true;
  }, 200);
}

const MODULE_TRAY = {
  tower: { title: "塔楼", options: [["dome", "圆顶"], ["spire", "尖顶"]], actions: [["窗灯", () => toggleTowerWindows()]] },
  gate: { title: "院门", options: [["single", "单门"], ["arcade", "拱廊"]], actions: [["传送门", () => { playPortal(); sfxPortal(); }]] },
  bridge: { title: "桥", options: [["arch", "拱桥"], ["flat", "平桥"]], actions: [] },
};
const trayEl = document.querySelector("#module-tray");
const trayTitle = document.querySelector("#tray-title");
const trayOptions = document.querySelector("#tray-options");
let trayKey = null;

function refreshTrayActive() {
  if (!trayOptions || !trayKey) return;
  trayOptions.querySelectorAll(".tray-option").forEach((btn) => {
    btn.classList.toggle("is-active", state[trayKey] === btn.dataset.value);
  });
}

function openModuleTray(key) {
  if (!trayEl || !MODULE_TRAY[key]) return;
  trayKey = key;
  trayTitle.textContent = MODULE_TRAY[key].title;
  trayOptions.innerHTML = "";
  for (const [value, label] of MODULE_TRAY[key].options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tray-option";
    btn.dataset.value = value;
    btn.textContent = label;
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      swapModule(key, value);
      refreshTrayActive();
      sfxClick();
    });
    trayOptions.appendChild(btn);
  }
  for (const [label, fn] of MODULE_TRAY[key].actions || []) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tray-option tray-action";
    btn.textContent = label;
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      fn();
    });
    trayOptions.appendChild(btn);
  }
  refreshTrayActive();
  showTrayElement(trayEl);
}
function closeModuleTray() {
  if (trayEl) hideTrayElement(trayEl);
  trayKey = null;
}
document.querySelector(".tray-close")?.addEventListener("click", closeModuleTray);
window.addEventListener("keydown", (event) => {
  const tag = event.target && event.target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return;
  if (event.key === "Escape") {
    closeModuleTray();
    closeAddTray?.();
  } else if (event.key === "l" || event.key === "L") {
    toggleLantern(frontLantern);
  } else if (event.key === "t" || event.key === "T") {
    openModuleTray("tower");
  } else if (event.key === "g" || event.key === "G") {
    openModuleTray("gate");
  } else if (event.key === "b" || event.key === "B") {
    openModuleTray("bridge");
  } else if (event.key === "r" || event.key === "R") {
    triggerRipple();
  }
});
box(island, 0.18, 0.38, 0.03, '#9ed8d2', -0.82, 0.62, 1.02);

// niches on the facades
niche(island, -1.5, 0.2, 1.51, 0.24, 0.28);
niche(island, -0.7, 0.2, 1.51, 0.24, 0.28);
niche(island, 1.2, 0.2, 1.51, 0.24, 0.28);
niche(island, 1.68, 0.2, 1.51, 0.24, 0.28);
niche(island, -1.1, 0.6, 1.21, 0.22, 0.24);
niche(island, 1.0, 0.6, 1.21, 0.22, 0.24);

// rear + left facade detail for free 360° rotation
for (const x of [-1.15, 1.15]) {
  arch(island, { x, y: 0.4, z: -1.52, w: 0.32, h: 0.38, d: 0.12, rotY: Math.PI, color: C.cream2 });
}
arch(island, { x: -1.52, y: 0.4, z: 0.25, w: 0.3, h: 0.36, d: 0.12, rotY: -Math.PI / 2, color: C.cream });
arch(island, { x: -1.52, y: 0.4, z: -0.25, w: 0.3, h: 0.36, d: 0.12, rotY: -Math.PI / 2, color: C.cream });
const rearLantern = lantern(island, { x: 0, y: 0.4, z: -1.35, s: 0.8 });
patternPanel(island, 0.8, 0.14, 0, 0.21, -1.515, Math.PI);

// shallow facade pilasters between windows
for (const x of [-1.1, 0.28, 1.44]) {
  box(island, 0.07, 0.3, 0.04, C.cream2, x, 0.2, 1.512);
  box(island, 0.1, 0.025, 0.05, C.gold, x, 0.36, 1.515);
}

// pattern panels
patternPanel(island, 0.8, 0.2, -0.2, 0.21, 1.515);
patternPanel(island, 0.7, 0.18, 0.7, 0.61, 1.215);
patternPanel(island, 0.82, 0.14, 0.05, 1.57, 0.95);

// lanterns
const frontLantern = lantern(island, { x: 0.04, y: 0.8, z: 1.12, s: 1.0 });
const upperLantern = lantern(island, { x: 0.55, y: 1.48, z: 0.5, s: 0.8 });
const lanterns = [rearLantern, frontLantern, upperLantern];
const lanternLight = new THREE.PointLight('#ffb36b', P.rain ? 0.85 : 0.45, 2.2, 2);
lanternLight.position.set(0.04, 1.05, 1.12);
island.add(lanternLight);

// bird: tiny swallow-like silhouette, not a gold duck
const bird = new THREE.Group();
bird.position.set(2.05, 1.55, 0.55);
bird.scale.setScalar(0.82);
island.add(bird);
const birdBody = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(C.tealDark));
birdBody.scale.set(1.45, 0.85, 0.82);
bird.add(birdBody);
const birdHead = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mat(C.cream));
birdHead.position.set(0.075, 0.025, 0);
bird.add(birdHead);
const birdBeak = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.045, 4), mat(C.coral));
birdBeak.rotation.z = -Math.PI / 2;
birdBeak.position.set(0.12, 0.024, 0);
bird.add(birdBeak);
const birdTail = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.08, 4), mat(C.tealDark));
birdTail.rotation.z = Math.PI / 2;
birdTail.position.set(-0.1, 0.01, 0);
bird.add(birdTail);

const wingGeo = new THREE.BoxGeometry(0.075, 0.008, 0.055);
const wingL = new THREE.Group();
wingL.position.set(0, 0.025, 0.045);
const wingLMesh = new THREE.Mesh(wingGeo, mat(C.cream2));
wingLMesh.position.z = 0.045;
wingL.add(wingLMesh);
bird.add(wingL);
const wingR = new THREE.Group();
wingR.position.set(0, 0.025, -0.045);
const wingRMesh = new THREE.Mesh(wingGeo, mat(C.cream2));
wingRMesh.position.z = -0.045;
wingR.add(wingRMesh);
bird.add(wingR);

wingL.name = 'wingL';
wingR.name = 'wingR';
bird.userData = { moduleId: 'bird', label: '燕子 1' };
bird.traverse((o) => {
  if (o.isMesh) {
    o.castShadow = false;
    o.receiveShadow = false;
  }
});

// additional swallows: clones with different scales / paths
const bird2 = bird.clone(true);
bird2.scale.setScalar(0.72);
bird2.position.set(2.15, 1.7, -0.55);
bird2.userData = { moduleId: 'bird-2', label: '燕子 2' };
island.add(bird2);
const bird3 = bird.clone(true);
bird3.scale.setScalar(0.64);
bird3.position.set(-2.0, 1.6, 0.8);
bird3.userData = { moduleId: 'bird-3', label: '燕子 3' };
island.add(bird3);
const bird4 = bird.clone(true);
bird4.scale.setScalar(0.58);
bird4.position.set(1.85, 2.15, 1.2);
bird4.userData = { moduleId: 'bird-4', label: '燕子 4' };
island.add(bird4);
const bird5 = bird.clone(true);
bird5.scale.setScalar(0.68);
bird5.position.set(-1.7, 1.7, -1.1);
bird5.userData = { moduleId: 'bird-5', label: '燕子 5' };
island.add(bird5);
const swallowGroups = [bird, bird2, bird3, bird4, bird5];

// gold duck: static ornament, kept from the earlier scene
const goldDuck = new THREE.Group();
goldDuck.position.set(1.4, 0.89, 0.7);
goldDuck.rotation.y = -0.5;
goldDuck.scale.setScalar(0.9);
island.add(goldDuck);
const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), goldMat);
duckBody.scale.set(1.35, 0.9, 0.9);
goldDuck.add(duckBody);
const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), goldMat);
duckHead.position.set(0.12, 0.1, 0);
goldDuck.add(duckHead);
const duckBeak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 4), goldMat);
duckBeak.rotation.z = -Math.PI / 2;
duckBeak.position.set(0.2, 0.09, 0);
goldDuck.add(duckBeak);
const duckTail = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.15, 4), goldMat);
duckTail.rotation.x = Math.PI / 2;
duckTail.position.set(-0.12, 0.02, 0.02);
goldDuck.add(duckTail);
goldDuck.userData = { moduleId: 'gold-duck', label: '金鸭' };
goldDuck.traverse((o) => {
  if (o.isMesh) {
    o.castShadow = false;
    o.receiveShadow = false;
  }
});

// walker: tiny elf who climbs the stair and enters the gate
const walker = new THREE.Group();
walker.position.set(0.05, 0.4, 1.62);
walker.scale.setScalar(0.42);
island.add(walker);
const walkerCloak = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.17, 6), mat(C.coral));
walkerCloak.position.y = 0.115;
walker.add(walkerCloak);
const walkerHead = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mat(C.cream));
walkerHead.position.y = 0.225;
walkerHead.castShadow = true;
walker.add(walkerHead);
const walkerHat = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.09, 6), mat(C.tealDark));
walkerHat.position.y = 0.30;
walkerHat.castShadow = true;
walker.add(walkerHat);
const walkerOrb = new THREE.Mesh(
  new THREE.SphereGeometry(0.018, 6, 4),
  new THREE.MeshBasicMaterial({ color: C.mint })
);
walkerOrb.position.set(0.035, 0.15, 0.06);
walker.add(walkerOrb);
const walkerLegL = box(walker, 0.024, 0.11, 0.026, C.tealDark, -0.025, 0.055, 0);
const walkerLegR = box(walker, 0.024, 0.11, 0.026, C.tealDark, 0.025, 0.055, 0);
const walkerArmL = box(walker, 0.02, 0.08, 0.022, C.cream2, -0.062, 0.16, 0);
const walkerArmR = box(walker, 0.02, 0.08, 0.022, C.cream2, 0.062, 0.16, 0);
walker.userData = { moduleId: 'walker', label: '小精灵' };

// cape: three-segment spring chain, hangs behind to knee height
const capeRoot = new THREE.Group();
capeRoot.position.set(0, 0.20, -0.065);
walker.add(capeRoot);
const capeSegments = [];
let capeParent = capeRoot;
for (let i = 0; i < 3; i++) {
  const seg = new THREE.Group();
  seg.position.y = i === 0 ? 0 : -0.045;
  seg.rotation.x = -0.12;
  capeParent.add(seg);
  const width = 0.105 - i * 0.012;
  box(seg, width, 0.05, 0.012, i === 2 ? C.tealDark : C.coral, 0, -0.026, 0);
  capeSegments.push(seg);
  capeParent = seg;
}
const capeVelocity = [0, 0, 0];
function updateCape(dt, speed, lift) {
  const target = -0.12 - speed * 0.38 + lift * 0.55;
  for (let i = 0; i < capeSegments.length; i++) {
    const seg = capeSegments[i];
    const laggedTarget = target - i * 0.035;
    capeVelocity[i] += (laggedTarget - seg.rotation.x) * 42 * dt;
    capeVelocity[i] *= Math.exp(-dt * 6.5);
    seg.rotation.x += capeVelocity[i] * dt;
    seg.rotation.z = Math.sin(performance.now() * 0.002 + i) * 0.02;
  }
}

// give the elf independent materials so it can dissolve without affecting props
const walkerMaterials = [];
walker.traverse((o) => {
  if (!o.isMesh) return;
  const source = o.material;
  const clone = source.clone();
  clone.transparent = true;
  clone.opacity = 1;
  const role = source.userData ? source.userData.paletteRole : null;
  if (role) {
    clone.userData.paletteRole = role;
    allMaterials.push(clone);
  }
  o.material = clone;
  walkerMaterials.push(clone);
});

// portal effect at the gate threshold
const portal = new THREE.Group();
portal.position.set(0.05, 0.80, 1.08);
portal.visible = false;
island.add(portal);
const portalRing = new THREE.Mesh(
  new THREE.RingGeometry(0.13, 0.19, 40),
  new THREE.MeshBasicMaterial({ color: C.mint, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
);
portal.add(portalRing);
const portalRing2 = new THREE.Mesh(
  new THREE.RingGeometry(0.075, 0.10, 6),
  new THREE.MeshBasicMaterial({ color: C.goldLight, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
);
portalRing2.rotation.z = Math.PI / 6;
portal.add(portalRing2);
const portalCore = new THREE.Mesh(
  new THREE.CircleGeometry(0.11, 32),
  new THREE.MeshBasicMaterial({ color: C.cream, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
);
portal.add(portalCore);
const portalGlowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(220,255,240,0.95)');
  g.addColorStop(0.35, 'rgba(159,216,200,0.55)');
  g.addColorStop(1, 'rgba(159,216,200,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();
const portalGlow = new THREE.Sprite(
  new THREE.SpriteMaterial({ map: portalGlowTex, color: C.mint, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
);
portalGlow.scale.setScalar(0.45);
portal.add(portalGlow);
const portalLight = new THREE.PointLight(C.mint, 0, 2.2, 2);
portal.add(portalLight);

const sparkCount = 36;
const sparkPositions = new Float32Array(sparkCount * 3);
const sparkVelocities = new Float32Array(sparkCount * 3);
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPositions, 3));
const sparkMat = new THREE.PointsMaterial({
  color: C.mint,
  size: 0.03,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const portalSparks = new THREE.Points(sparkGeo, sparkMat);
portal.add(portalSparks);
let sparkLife = 0;

function resetSparks() {
  for (let i = 0; i < sparkCount; i++) {
    const a = (i / sparkCount) * Math.PI * 2;
    const r = 0.08 + Math.random() * 0.04;
    sparkPositions[i * 3] = Math.cos(a) * r;
    sparkPositions[i * 3 + 1] = Math.sin(a) * r;
    sparkPositions[i * 3 + 2] = 0;
    sparkVelocities[i * 3] = Math.cos(a) * (0.16 + Math.random() * 0.12);
    sparkVelocities[i * 3 + 1] = Math.sin(a) * (0.16 + Math.random() * 0.12);
    sparkVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkMat.opacity = 1;
  sparkLife = 0.9;
}

function updatePortal(dt) {
  if (sparkLife <= 0) return;
  sparkLife -= dt;
  for (let i = 0; i < sparkCount; i++) {
    sparkPositions[i * 3] += sparkVelocities[i * 3] * dt;
    sparkPositions[i * 3 + 1] += sparkVelocities[i * 3 + 1] * dt;
    sparkPositions[i * 3 + 2] += sparkVelocities[i * 3 + 2] * dt;
    sparkVelocities[i * 3] *= 0.98;
    sparkVelocities[i * 3 + 1] *= 0.98;
  }
  sparkGeo.attributes.position.needsUpdate = true;
  sparkMat.opacity = Math.max(0, sparkLife / 0.9);
}

function playPortal() {
  portal.visible = true;
  portalRing.material.opacity = 0;
  portalRing2.material.opacity = 0;
  portalCore.material.opacity = 0;
  portalGlow.material.opacity = 0;
  portalLight.intensity = 0;
  portalRing.scale.setScalar(0.25);
  portalRing2.scale.setScalar(0.25);
  portalCore.scale.setScalar(0.25);
  portalGlow.scale.setScalar(0.3);
  resetSparks();
  sfxPortal();
  tween(820, (e) => {
    portalRing.material.opacity = 1 - e;
    portalRing2.material.opacity = 0.9 * (1 - e);
    portalCore.material.opacity = 0.85 * (1 - e);
    portalGlow.material.opacity = 0.9 * (1 - e);
    portalRing.scale.setScalar(0.25 + e * 1.8);
    portalRing2.scale.setScalar(0.25 + e * 1.3);
    portalRing2.rotation.z += 0.04;
    portalCore.scale.setScalar(0.25 + e * 1.4);
    portalGlow.scale.setScalar(0.3 + e * 1.1);
    portalLight.intensity = 2.6 * (1 - e);
  }, () => { portal.visible = false; portalLight.intensity = 0; }, easeOutCubic);
}

let walkerPaused = false;
let walkerLook = 0;
let walkerPhase = 0;
let walkerState = 'idle';
let walkerWait = 1.2;

// explicit stair waypoints: approach → step up → walk → step up → stop before gate
const WALKER_PATH = [
  new THREE.Vector3(0.05, 0.40, 1.62),
  new THREE.Vector3(0.05, 0.40, 1.57),
  new THREE.Vector3(0.05, 0.48, 1.56),
  new THREE.Vector3(0.05, 0.48, 1.34),
  new THREE.Vector3(0.05, 0.56, 1.33),
  new THREE.Vector3(0.05, 0.56, 1.14),
  new THREE.Vector3(0.05, 0.56, 1.13),
];
let walkerPathIndex = 0;

function resetWalker() {
  walker.position.copy(WALKER_PATH[0]);
  walker.scale.setScalar(0.12);
  walkerMaterials.forEach((m) => { m.opacity = 1; });
  walker.visible = true;
  walkerPathIndex = 0;
  walkerState = 'idle';
  walkerWait = 1.0;
  tween(320, (e) => {
    walker.scale.setScalar(0.12 + 0.30 * e);
  }, () => {
    walker.scale.setScalar(0.42);
  }, easeOutCubic);
}

function groundHeightAt(x, z) {
  if (Math.abs(x - 0.05) < 0.34) {
    if (z <= 1.57 && z >= 0.37) {
      const step = Math.floor((1.57 - z) / 0.24);
      return 0.4 + THREE.MathUtils.clamp(step + 1, 1, 5) * 0.08;
    }
    if (z <= 0.65 && z >= -0.23) {
      const step = Math.floor((0.65 - z) / 0.22);
      return 0.8 + THREE.MathUtils.clamp(step + 1, 1, 5) * 0.072;
    }
  }
  return terraceTopAt(x, z);
}

// loose rock: click / event triggers a drop
const looseRock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.105, 0), mat(C.sage));
looseRock.position.set(1.35, 1.58, 0.28);
looseRock.castShadow = false;
looseRock.receiveShadow = false;
looseRock.userData = { moduleId: "loose-rock", label: "落石" };
island.add(looseRock);
let rockDrop = null;

// sun
const sun = new THREE.Mesh(
  new THREE.CircleGeometry(0.28, 40),
  new THREE.MeshBasicMaterial({ color: C.sun, transparent: true, opacity: 0.95 })
);
sun.position.set(1.55, 2.25, -1.4);
sun.lookAt(camera.position);
sun.visible = true;
sun.material.opacity = P.sun ? 0.95 : 0;
sun.material.userData.paletteRole = 'sun';
allMaterials.push(sun.material);
scene.add(sun);

// moon and stars, driven by the time system
const moon = new THREE.Mesh(
  new THREE.CircleGeometry(0.2, 28),
  new THREE.MeshBasicMaterial({ color: '#e9f0df', transparent: true, opacity: 0 })
);
moon.position.set(-1.8, 2.4, -1.6);
scene.add(moon);
const starCount = 90;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const a = (i / starCount) * Math.PI * 2;
  const r = 4.8 + (i % 7) * 0.55;
  starPositions[i * 3] = Math.cos(a) * r * 0.9;
  starPositions[i * 3 + 1] = 1.4 + (i % 11) * 0.22;
  starPositions[i * 3 + 2] = Math.sin(a) * r * 0.8 - 2.0;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starMat = new THREE.PointsMaterial({
  color: '#e6efe9',
  size: 0.028,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  sizeAttenuation: true,
});
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

// floating rocks
const rocks = [];
for (let i = 0; i < 8; i++) {
  const r = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.09 + Math.random() * 0.08, 0),
    mat(i % 2 === 0 ? C.mint : C.sage)
  );
  const a = (i / 8) * Math.PI * 2 + 0.4;
  r.position.set(Math.cos(a) * (2.0 + Math.random() * 0.35), 0.1 + Math.random() * 1.75, Math.sin(a) * (1.55 + Math.random() * 0.35));
  r.userData.baseY = r.position.y;
  r.castShadow = false;
  island.add(r);
  rocks.push(r);
}

// ---------- Modules & slots (for this scene only) ----------
const SCENE_SPEC = {
  slots: {
    sideArcade: { position: [1.48, 0.8, -0.15], rotationY: Math.PI / 2, allowed: ["arcade-low"] },
    gardenBeds: { position: [1.42, 0.8, 0.1], rotationY: Math.PI / 2, allowed: ["garden-beds"] },
    waterDetail: { position: [-0.82, 0.42, 0.72], rotationY: 0, allowed: ["water-detail"] },
  },
  modules: [
    { slot: "sideArcade", type: "arcade-low" },
    { slot: "gardenBeds", type: "garden-beds" },
    { slot: "waterDetail", type: "water-detail" },
  ],
};

const MODULES = {
  "arcade-low": (slot) => {
    const g = new THREE.Group();
    g.position.set(...slot.position);
    g.rotation.y = slot.rotationY;
    island.add(g);
    arch(g, { x: 0, y: 0, z: -0.22, w: 0.42, h: 0.42, d: 0.12, color: C.cream });
    arch(g, { x: 0, y: 0, z: 0.22, w: 0.42, h: 0.42, d: 0.12, color: C.cream });
    column(g, { x: 0, y: 0, z: -0.44, h: 0.42, r: 0.04 });
    column(g, { x: 0, y: 0, z: 0, h: 0.42, r: 0.04 });
    column(g, { x: 0, y: 0, z: 0.44, h: 0.42, r: 0.04 });
    g.userData = { moduleId: "arcade-low", slotId: "sideArcade", label: "侧拱廊", interactive: true };
    return g;
  },
  "gate-columns": (slot) => {
    const g = new THREE.Group();
    g.position.set(...slot.position);
    island.add(g);
    column(g, { x: -0.67, y: 0, z: 0, h: 0.6, r: 0.052, color: C.cream2 });
    column(g, { x: 0.77, y: 0, z: 0, h: 0.6, r: 0.052, color: C.cream2 });
    g.userData = { moduleId: "gate-columns", slotId: "gateColumns", interactive: true };
    return g;
  },
  "garden-beds": (slot) => {
    const g = new THREE.Group();
    g.position.set(...slot.position);
    g.rotation.y = slot.rotationY;
    island.add(g);
    for (let i = 0; i < 3; i++) {
      const z = -0.28 + i * 0.28;
      cylinder(g, 0.11, 0.13, 0.11, 8, C.cream2, 0, 0.055, z);
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), mat(C.sage));
      bush.position.set(0, 0.2, z);
      bush.castShadow = true;
      bush.receiveShadow = true;
      g.add(bush);
      cone(g, 0.075, 0.18, 5, C.mint, 0, 0.31, z);
    }
    box(g, 0.04, 0.2, 0.86, C.gold, -0.16, 0.1, 0);
    g.userData = { moduleId: "garden-beds", slotId: "gardenBeds", label: "种植槽", interactive: true };
    return g;
  },
  "water-detail": (slot) => {
    const g = new THREE.Group();
    g.position.set(...slot.position);
    island.add(g);
    torus(g, 0.2, 0.008, "#bfe7df", 0, 0.012, 0, { roughness: 0.5, metalness: 0 });
    torus(g, 0.36, 0.008, "#bfe7df", 0, 0.012, 0, { roughness: 0.5, metalness: 0 });
    box(g, 0.022, 0.12, 0.18, C.cream2, -0.47, 0.08, 0);
    box(g, 0.022, 0.12, 0.18, C.cream2, 0.47, 0.08, 0);
    box(g, 0.96, 0.022, 0.03, C.gold, 0, 0.14, -0.08);
    box(g, 0.96, 0.022, 0.03, C.gold, 0, 0.14, 0.08);
    g.userData = { moduleId: "water-detail", slotId: "waterDetail", label: "水池细节", interactive: true };
    return g;
  },
};

const moduleInstances = {};
for (const assignment of SCENE_SPEC.modules) {
  const slot = SCENE_SPEC.slots[assignment.slot];
  const build = MODULES[assignment.type];
  if (!slot || !build || !slot.allowed.includes(assignment.type)) continue;
  moduleInstances[assignment.type] = build(slot);
}
function setGardenState(active) {
  if (moduleInstances["arcade-low"]) moduleInstances["arcade-low"].visible = !active;
  if (moduleInstances["garden-beds"]) moduleInstances["garden-beds"].visible = active;
}
setGardenState(state.garden);

// ---------- Weather surface response: wet puddles + snow caps ----------
const weatherSurface = {
  wetness: P.rain ? 1 : P.snow ? 0.25 : 0,
  snowCover: P.snow ? 1 : 0,
};
const puddleMat = new THREE.MeshStandardMaterial({
  color: '#3f6a66',
  emissive: '#0b2522',
  emissiveIntensity: 0.18,
  roughness: 0.18,
  metalness: 0.08,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const puddlePositions = [
  [-1.3, 0.43, 1.25, 0.27, 0.15],
  [0.95, 0.46, 1.4, 0.34, 0.2],
  [-0.7, 0.46, 1.4, 0.25, 0.15],
  [1.25, 0.43, 1.3, 0.25, 0.14],
  [0.7, 0.83, 1.02, 0.22, 0.12],
  [-0.8, 1.19, 0.55, 0.18, 0.11],
  [1.45, 0.43, 0.25, 0.18, 0.12],
];
function makePuddleGeometry() {
  const shape = new THREE.Shape();
  const segments = 22;
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const r = 1
      + Math.sin(a * 3 + 0.7) * 0.10
      + Math.sin(a * 5 - 1.2) * 0.055
      + Math.cos(a * 7 + 0.3) * 0.035;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  return new THREE.ShapeGeometry(shape);
}
const puddleGeo = makePuddleGeometry();
const puddleRimMat = new THREE.MeshBasicMaterial({
  color: '#879d8c',
  transparent: true,
  opacity: 0,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const puddles = [];
const puddleRims = [];
for (const [x, y, z, sx, sz] of puddlePositions) {
  const rim = new THREE.Mesh(puddleGeo, puddleRimMat);
  rim.rotation.x = -Math.PI / 2;
  rim.rotation.z = (Math.random() - 0.5) * 0.2;
  rim.scale.set(sx * 1.12, sz * 1.12, 1);
  rim.position.set(x, y + 0.003, z);
  rim.renderOrder = 1;
  island.add(rim);
  puddleRims.push(rim);

  const puddle = new THREE.Mesh(puddleGeo, puddleMat);
  puddle.rotation.x = -Math.PI / 2;
  puddle.rotation.z = rim.rotation.z;
  puddle.scale.set(sx, sz, 1);
  puddle.position.set(x, y + 0.006, z);
  puddle.renderOrder = 2;
  island.add(puddle);
  puddles.push(puddle);
}

const puddleRippleMat = new THREE.MeshBasicMaterial({
  color: '#c4d2bd',
  transparent: true,
  opacity: 0,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const puddleRipples = [];
for (const p of puddles) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.10, 24), puddleRippleMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(p.position.x, p.position.y + 0.012, p.position.z);
  ring.renderOrder = 4;
  island.add(ring);
  puddleRipples.push(ring);
}

const snowCapMat = new THREE.MeshStandardMaterial({
  color: '#f2f0e8',
  roughness: 0.92,
  metalness: 0.0,
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
const snowCaps = [];
function addSnowCap(w, h, d, x, y, z) {
  const cap = new THREE.Group();
  cap.position.set(x, y, z);
  const alongX = w >= d;
  const count = Math.max(3, Math.round(Math.max(w, d) / 0.17));
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const clump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045 + Math.random() * 0.018, 0), snowCapMat);
    clump.position.set(
      (alongX ? t * w * 0.88 : (Math.random() - 0.5) * 0.04),
      0.015 + Math.random() * 0.022,
      (alongX ? (Math.random() - 0.5) * 0.04 : t * d * 0.88)
    );
    clump.scale.set(alongX ? 1.15 : 0.75, 0.52, alongX ? 0.75 : 1.15);
    clump.rotation.y = Math.random() * Math.PI;
    cap.add(clump);
  }
  if (!alongX && w > 0.2 && d > 0.2) {
    for (let i = 0; i < 3; i++) {
      const clump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04 + Math.random() * 0.015, 0), snowCapMat);
      clump.position.set(-w * 0.28 + i * w * 0.28, 0.018 + Math.random() * 0.02, d * 0.28);
      clump.scale.set(1, 0.5, 0.8);
      cap.add(clump);
    }
  }
  cap.renderOrder = 3;
  island.add(cap);
  snowCaps.push(cap);
}
for (const tier of BASE_SPEC.tiers) {
  const top = tier.corniceY + 0.015;
  addSnowCap(tier.w * 0.92, 0.035, 0.055, tier.x, top, tier.z + tier.d / 2 - 0.03);
  addSnowCap(0.055, 0.035, tier.d * 0.9, tier.x - tier.w / 2 + 0.03, top, tier.z);
  addSnowCap(0.055, 0.035, tier.d * 0.9, tier.x + tier.w / 2 - 0.03, top, tier.z);
}
// gate arch and tower tops
addSnowCap(1.05, 0.04, 0.12, 0.05, 1.67, 0.92);
addSnowCap(0.52, 0.045, 0.52, 0.05, 2.66, -0.12);
addSnowCap(0.38, 0.04, 0.38, -0.88, 1.69, -0.18);

function updateWeatherSurface(dt, animate = true) {
  const v = VARIANTS[state.weather];
  const rainStrength = v.rain ? currentWeatherValue('rain', 0.85) : 0;
  const wetStrength = currentWeatherValue('wet', 0.72);
  const snowStrength = v.snow ? currentWeatherValue('snow', 0.84) : 0;
  const accumStrength = currentWeatherValue('accum', 0.78);
  const wetTarget = v.rain ? rainStrength * (0.3 + wetStrength * 0.7) : v.snow ? 0.18 * snowStrength : v.fog ? 0.12 : 0;
  const snowTarget = v.snow ? snowStrength * (0.35 + accumStrength * 0.65) : 0;
  const wetRate = wetTarget > weatherSurface.wetness ? 0.9 : 0.22;
  const snowRate = snowTarget > weatherSurface.snowCover ? 0.42 : 0.16;
  weatherSurface.wetness += (wetTarget - weatherSurface.wetness) * Math.min(1, dt * wetRate);
  weatherSurface.snowCover += (snowTarget - weatherSurface.snowCover) * Math.min(1, dt * snowRate);
  weatherUniforms.wetness.value = weatherSurface.wetness;
  weatherUniforms.snow.value = weatherSurface.snowCover;
  if (rainSystem && !weatherBlend) rainSystem.mat.opacity = (v.rain ? rainStrength * 0.62 : 0);
  if (snowSystem && !weatherBlend) snowSystem.mat.opacity = (v.snow ? snowStrength : 0);
  puddleMat.opacity = weatherSurface.wetness * 0.78 * (1 - weatherSurface.snowCover * 0.4);
  puddleRimMat.opacity = weatherSurface.wetness * 0.30 * (1 - weatherSurface.snowCover * 0.4);
  for (const rim of puddleRims) rim.visible = weatherSurface.wetness > 0.015;
  puddleRippleMat.opacity = weatherSurface.wetness * 0.5 * (1 - weatherSurface.snowCover * 0.5);
  if (animate) {
    for (let i = 0; i < puddleRipples.length; i++) {
      const ring = puddleRipples[i];
      ring.visible = weatherSurface.wetness > 0.15;
      const pulse = 1 + Math.sin(performance.now() * 0.0018 + i * 1.7) * 0.16;
      ring.scale.setScalar(pulse);
    }
    for (const p of puddles) {
      p.visible = weatherSurface.wetness > 0.015;
      p.scale.z = 0.94 + Math.sin(performance.now() * 0.001 + p.position.x) * 0.02;
    }
  }
  snowCapMat.opacity = weatherSurface.snowCover * 0.95;
  for (const cap of snowCaps) {
    cap.visible = weatherSurface.snowCover > 0.01;
    cap.scale.y = 0.25 + weatherSurface.snowCover * 0.75;
  }
  if (!weatherBlend) applyWeatherControls();
}

// ---------- Layered fog: ground sheets + drifting banks + warm gate halo ----------
function makeFogTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
  g.addColorStop(0, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.48, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 7; i++) {
    const x = 60 + Math.random() * 136;
    const y = 90 + Math.random() * 80;
    const r = 22 + Math.random() * 36;
    const blob = ctx.createRadialGradient(x, y, 0, x, y, r);
    blob.addColorStop(0, 'rgba(255,255,255,0.16)');
    blob.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = blob;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const fogTexture = makeFogTexture();
const fogGroup = new THREE.Group();
scene.add(fogGroup);
const fogSheets = [];
const fogSheetData = [
  [0, 0.42, 0.05, 7.4, 5.0],
  [0.15, 0.76, -0.15, 6.6, 4.4],
  [-0.2, 1.06, 0.1, 5.6, 3.9],
  [0.1, 1.3, -0.1, 4.6, 3.2],
];
for (const [x, y, z, sx, sz] of fogSheetData) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: fogTexture,
      color: '#9fb3a6',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sz, 1);
  mesh.renderOrder = 4;
  fogGroup.add(mesh);
  fogSheets.push({ mesh, baseX: x, baseY: y, baseZ: z, phase: Math.random() * Math.PI * 2 });
}
const fogBanks = [];
const fogBankData = [
  [-2.7, 1.1, -1.8, 3.0, 1.5],
  [2.8, 1.0, -1.5, 3.4, 1.7],
  [-3.2, 1.5, 0.4, 2.6, 1.4],
  [3.3, 1.6, 0.7, 2.8, 1.5],
  [-1.8, 0.9, -2.3, 2.4, 1.2],
  [1.6, 1.3, -2.1, 2.2, 1.1],
  [-2.0, 1.8, 1.4, 2.0, 1.0],
  [2.4, 1.9, 1.7, 2.1, 1.0],
  [-2.7, 0.62, 1.9, 3.4, 1.25],
  [2.9, 0.65, 1.8, 3.6, 1.3],
  [0.0, 0.45, 2.35, 5.2, 1.35],
  [-1.2, 1.18, 2.5, 4.2, 1.5],
  [1.4, 1.3, 2.45, 4.4, 1.55],
];
for (const [x, y, z, sx, sy] of fogBankData) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fogTexture,
    color: '#94aa9d',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
  }));
  sprite.position.set(x, y, z);
  sprite.scale.set(sx, sy, 1);
  sprite.renderOrder = 5;
  fogGroup.add(sprite);
  fogBanks.push({ sprite, baseX: x, baseY: y, baseZ: z, phase: Math.random() * Math.PI * 2 });
}
const fogWarmGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: portalGlowTex,
  color: '#ffd27a',
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
}));
fogWarmGlow.position.set(0.05, 1.15, 1.16);
fogWarmGlow.scale.setScalar(1.8);
fogWarmGlow.renderOrder = 6;
fogGroup.add(fogWarmGlow);
const cloudGroup = new THREE.Group();
scene.add(cloudGroup);
const cloudSprites = [];
for (let i = 0; i < 6; i++) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fogTexture,
    color: i % 2 ? '#e6e9df' : '#d8e1d9',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }));
  const angle = (i / 6) * Math.PI * 2 + 0.4;
  sprite.position.set(Math.cos(angle) * 2.1, 2.5 + Math.random() * 0.5, Math.sin(angle) * 1.6 - 0.3);
  sprite.scale.set(2.4 + Math.random() * 1.2, 0.8 + Math.random() * 0.4, 1);
  cloudGroup.add(sprite);
  cloudSprites.push({ sprite, baseX: sprite.position.x, baseZ: sprite.position.z, phase: Math.random() * Math.PI * 2 });
}

const windGroup = new THREE.Group();
scene.add(windGroup);
const windMaterial = new THREE.LineBasicMaterial({ color: '#d9d4bb', transparent: true, opacity: 0, depthWrite: false });
const windLines = [];
for (let i = 0; i < 16; i++) {
  const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(1.7 + Math.random() * 1.1, 0, 0)]);
  const line = new THREE.Line(geo, windMaterial);
  line.position.set(-2.6 + Math.random() * 4.8, 0.65 + Math.random() * 1.5, -1.2 + Math.random() * 2.2);
  line.userData.speed = 0.5 + Math.random() * 0.9;
  line.userData.baseY = line.position.y;
  windGroup.add(line);
  windLines.push(line);
}

const cloudDeck = new THREE.Group();
scene.add(cloudDeck);
const cloudDeckSprites = [];
for (let i = 0; i < 9; i++) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: fogTexture,
    color: i % 2 ? '#7f8e88' : '#899893',
    transparent: true,
    opacity: 0,
    depthWrite: false,
  }));
  const x = -3.0 + (i % 3) * 3.0 + (Math.random() - 0.5) * 1.0;
  const y = 3.25 + Math.floor(i / 3) * 0.35;
  const z = -1.6 + Math.random() * 3.0;
  sprite.position.set(x, y, z);
  sprite.scale.set(3.4 + Math.random() * 2.0, 1.0 + Math.random() * 0.5, 1);
  cloudDeck.add(sprite);
  cloudDeckSprites.push({ sprite, baseX: x, baseY: y, baseZ: z, phase: Math.random() * Math.PI * 2 });
}

const windLeafGroup = new THREE.Group();
scene.add(windLeafGroup);
const windLeaves = [];
const leafColors = ['#e7d9b8', '#bfcfb4', '#d8b58f', '#a9c1b2'];
for (let i = 0; i < 26; i++) {
  const leaf = new THREE.Mesh(
    new THREE.PlaneGeometry(0.075, 0.035),
    new THREE.MeshBasicMaterial({ color: leafColors[i % leafColors.length], transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  leaf.position.set(-2.8 + Math.random() * 5.6, 0.55 + Math.random() * 1.8, -1.4 + Math.random() * 2.8);
  leaf.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  leaf.userData.phase = Math.random() * Math.PI * 2;
  leaf.userData.speed = 0.5 + Math.random() * 0.9;
  windLeafGroup.add(leaf);
  windLeaves.push(leaf);
}

function updateCloudAndWind(dt, animate = true) {
  const isCloudy = state.weather === 'cloudy';
  const isOvercast = state.weather === 'overcast';
  const isCloud = isCloudy || isOvercast;
  const isWind = state.weather === 'wind';
  const cloud = currentWeatherValue('cloud', 0.55);
  const gloom = currentWeatherValue('gloom', 0.5);
  const wind = currentWeatherValue('wind', 0.5);
  const gust = currentWeatherValue('gust', 0.4);
  const now = performance.now() * 0.001;

  cloudGroup.visible = isCloud;
  cloudSprites.forEach(({ sprite, baseX, baseZ, phase }) => {
    sprite.material.opacity = isCloud ? (isOvercast ? 0.10 + gloom * 0.30 : 0.10 + cloud * 0.22) : 0;
    if (animate) {
      sprite.position.x = baseX + Math.sin(now * 0.12 + phase) * 0.3;
      sprite.position.z = baseZ + Math.cos(now * 0.1 + phase) * 0.18;
    }
  });

  cloudDeck.visible = isOvercast;
  cloudDeckSprites.forEach(({ sprite, baseX, baseY, baseZ, phase }) => {
    sprite.material.opacity = isOvercast ? 0.12 + gloom * 0.36 : 0;
    if (animate) {
      sprite.position.x = baseX + Math.sin(now * 0.08 + phase) * 0.35;
      sprite.position.y = baseY + Math.sin(now * 0.05 + phase) * 0.08;
      sprite.position.z = baseZ;
    }
  });

  windGroup.visible = isWind;
  windMaterial.opacity = isWind ? 0.22 + (wind + gust) * 0.38 : 0;
  if (animate) {
    for (const line of windLines) {
      line.position.x += dt * (0.6 + wind * 2.2 + gust * 1.4) * line.userData.speed;
      if (line.position.x > 3.0) line.position.x = -3.0;
      line.position.y = line.userData.baseY + Math.sin(now * 1.4 + line.userData.speed * 5) * 0.03;
    }
  }

  windLeafGroup.visible = isWind;
  for (const leaf of windLeaves) {
    const amount = isWind ? 1 : 0;
    leaf.material.opacity = amount * (0.4 + (wind + gust) * 0.45);
    if (isWind && animate) {
      leaf.position.x += dt * (0.8 + wind * 2.5 + gust * 2.0) * leaf.userData.speed;
      leaf.position.y += Math.sin(now * 2 + leaf.userData.phase) * 0.006;
      leaf.rotation.z += dt * (1.5 + wind * 2.0);
      leaf.rotation.y += dt * 0.7;
      if (leaf.position.x > 3.2) {
        leaf.position.x = -3.2;
        leaf.position.y = 0.55 + Math.random() * 1.8;
        leaf.position.z = -1.4 + Math.random() * 2.8;
      }
    }
  }

  if (animate) {
    const sway = isWind ? 0.035 * (wind + gust) : 0;
    for (const target of windSwayTargets) {
      target.object.rotation.z = isWind
        ? Math.sin(now * 1.6 + target.phase) * sway
        : target.object.rotation.z * Math.exp(-dt * 4);
    }
  }
}

let fogAmount = P.fogWeather ? 1 : 0;

function updateFogLayers(dt, animate = true) {
  const target = state.weather === 'fog' ? 1 : 0;
  fogAmount += (target - fogAmount) * Math.min(1, dt * (target ? 0.8 : 0.35));
  const density = currentWeatherValue('density', 0.72);
  const height = currentWeatherValue('height', 0.48);
  const drift = currentWeatherValue('drift', 0.28);
  fogGroup.visible = fogAmount > 0.01;
  for (const sheet of fogSheets) {
    sheet.mesh.material.opacity = fogAmount * (0.12 + density * 0.20);
    if (animate) {
      sheet.mesh.position.x = sheet.baseX + Math.sin(performance.now() * 0.00016 + sheet.phase) * 0.35 * drift;
      sheet.mesh.position.y = sheet.baseY + (height - 0.48) * 0.55;
    }
  }
  for (const bank of fogBanks) {
    const sprite = bank.sprite;
    sprite.material.opacity = fogAmount * (0.22 + density * 0.24);
    if (animate) {
      sprite.position.x = bank.baseX + Math.sin(performance.now() * 0.00018 * (0.5 + drift) + bank.phase) * 0.7;
      sprite.position.y = bank.baseY + (height - 0.48) * 0.35;
      const pulse = 1 + Math.sin(performance.now() * 0.0004 + bank.phase) * 0.05;
      sprite.scale.set(2.0 * pulse, 1.1 * pulse, 1);
    }
  }
  fogWarmGlow.material.opacity = fogAmount * 0.62;
  fogWarmGlow.scale.setScalar(1.5 + density * 0.7);
  weatherUniforms.fogAmount.value = fogAmount * (0.22 + density * 0.38);
  weatherUniforms.fogColor.value.set('#819b91');
  document.documentElement.style.setProperty('--fog-veil', String(fogAmount));
  document.documentElement.style.setProperty('--fog-density', String(0.26 + density * 0.30));
  document.documentElement.style.setProperty('--fog-rise', `${(height - 0.48) * 100}px`);
}

const TIME_LIGHT = {
  dawn: { key: 0.86, hemi: 0.92, exposure: 0.95 },
  day: { key: 1.0, hemi: 1.0, exposure: 1.0 },
  dusk: { key: 0.92, hemi: 0.96, exposure: 0.96 },
  night: { key: 0.68, hemi: 0.80, exposure: 0.86 },
};
// Authored time palettes: top / left / right face colours, sky, fog and warm light.
const TIME_LOOKS = {
  cloud: {
    dawn: { sky: '#9db9c1', top: '#f3d9bd', left: '#e8c6a3', right: '#8fa5a2', fog: '#aebfbd', grade: 'rgba(255,175,145,0.10)', light: { key: 0.92, hemi: 0.96, exposure: 0.96, practical: 1.05 } },
    day: { sky: '#7bb6b0', top: '#f6eed8', left: '#f0ddc0', right: '#93a9a2', fog: '#87a9a4', grade: 'rgba(255,244,226,0.02)', light: { key: 1, hemi: 1, exposure: 1, practical: 0.95 } },
    dusk: { sky: '#d18b78', top: '#f5c5a1', left: '#df9f78', right: '#6d7f84', fog: '#a98f82', grade: 'rgba(255,140,85,0.12)', light: { key: 0.96, hemi: 1.02, exposure: 0.98, practical: 1.12 } },
    night: { sky: '#1e3548', top: '#4f6b7a', left: '#334c58', right: '#14252f', fog: '#263d48', grade: 'rgba(18,40,70,0.24)', light: { key: 0.68, hemi: 0.82, exposure: 0.90, practical: 1.35 } },
  },
  canopy: {
    dawn: { sky: '#83a891', top: '#bed0ac', left: '#718f74', right: '#3c594d', fog: '#7d9688', grade: 'rgba(175,210,180,0.09)', light: { key: 0.88, hemi: 0.95, exposure: 0.95, practical: 1.08 } },
    day: { sky: '#61957c', top: '#a4c7a0', left: '#729f7b', right: '#345a4b', fog: '#6f8f7e', grade: 'rgba(170,205,170,0.03)', light: { key: 1, hemi: 1, exposure: 1, practical: 0.95 } },
    dusk: { sky: '#b38c65', top: '#dcbd85', left: '#9e8359', right: '#4d6152', fog: '#8d8267', grade: 'rgba(255,150,85,0.12)', light: { key: 0.94, hemi: 1.0, exposure: 0.97, practical: 1.16 } },
    night: { sky: '#182f2d', top: '#3b574d', left: '#29443a', right: '#101f1c', fog: '#243b35', grade: 'rgba(12,36,48,0.26)', light: { key: 0.66, hemi: 0.80, exposure: 0.88, practical: 1.40 } },
  },
  dune: {
    dawn: { sky: '#e2b790', top: '#f4d5a9', left: '#d5a477', right: '#9b7a5c', fog: '#cbb08e', grade: 'rgba(255,185,140,0.09)', light: { key: 0.94, hemi: 1.0, exposure: 1.0, practical: 1.02 } },
    day: { sky: '#d9b180', top: '#f6ddaa', left: '#d4a56f', right: '#99734f', fog: '#c2a173', grade: 'rgba(255,210,140,0.03)', light: { key: 1, hemi: 1, exposure: 1, practical: 0.9 } },
    dusk: { sky: '#bf775e', top: '#e9ab7a', left: '#b97d59', right: '#6c5950', fog: '#a78268', grade: 'rgba(255,120,65,0.14)', light: { key: 0.92, hemi: 0.98, exposure: 0.96, practical: 1.18 } },
    night: { sky: '#263346', top: '#4d5560', left: '#353e4c', right: '#18212b', fog: '#31404a', grade: 'rgba(15,35,65,0.27)', light: { key: 0.64, hemi: 0.78, exposure: 0.88, practical: 1.45 } },
  },
  tundra: {
    dawn: { sky: '#8ba8b2', top: '#ced7cf', left: '#8b9f98', right: '#506767', fog: '#96a9a8', grade: 'rgba(155,195,215,0.09)', light: { key: 0.88, hemi: 0.95, exposure: 0.95, practical: 1.08 } },
    day: { sky: '#a8bcb6', top: '#e3e4d5', left: '#a6b3a7', right: '#657c74', fog: '#9eafa9', grade: 'rgba(210,225,220,0.03)', light: { key: 1, hemi: 1, exposure: 1, practical: 0.9 } },
    dusk: { sky: '#8e8397', top: '#c6b5ba', left: '#92828f', right: '#504c5c', fog: '#8f8794', grade: 'rgba(185,145,180,0.10)', light: { key: 0.9, hemi: 0.96, exposure: 0.95, practical: 1.12 } },
    night: { sky: '#172c3a', top: '#465d66', left: '#304954', right: '#0f1d26', fog: '#213742', grade: 'rgba(20,55,80,0.26)', light: { key: 0.66, hemi: 0.80, exposure: 0.88, practical: 1.38 } },
  },
  cliff: {
    dawn: { sky: '#89b0b5', top: '#f3d4b6', left: '#dcb68f', right: '#718889', fog: '#95aaa9', grade: 'rgba(255,175,150,0.10)', light: { key: 0.92, hemi: 0.96, exposure: 0.96, practical: 1.08 } },
    day: { sky: '#5ea5ae', top: '#f8e2bf', left: '#dfc397', right: '#718d8b', fog: '#7e9d9d', grade: 'rgba(190,235,225,0.02)', light: { key: 1, hemi: 1, exposure: 1, practical: 0.92 } },
    dusk: { sky: '#c27e68', top: '#eab586', left: '#cb8f67', right: '#676b70', fog: '#9b8173', grade: 'rgba(255,130,75,0.13)', light: { key: 0.94, hemi: 1.0, exposure: 0.98, practical: 1.18 } },
    night: { sky: '#172f40', top: '#3c5b62', left: '#284650', right: '#0d1c25', fog: '#1e3440', grade: 'rgba(10,35,60,0.27)', light: { key: 0.68, hemi: 0.82, exposure: 0.90, practical: 1.42 } },
  },
};

function timeLightBase() {
  const weather = state.weather;
  const light = WEATHER_LIGHTS[weather] || WEATHER_LIGHTS.classic;
  let exposure = VARIANTS[weather]?.exposure ?? 0.95;
  if (weather === 'overcast') exposure = 0.78;
  return { key: light.key, hemi: light.hemi, exposure };
}
function applyTimeUI() {
  const phase = timeState.phase;
  const zh = TIME_PHASES[phase].label;
  const icon = phase === 'night' ? '☾' : phase === 'dawn' ? '◐' : '☀';
  const label = `${zh} · ${formatClock(timeState.minutes)}`;
  const pillIcon = document.querySelector('#time-icon');
  const pillLabel = document.querySelector('#time-label');
  const modeLabel = document.querySelector('#time-mode');
  const popoverLabel = document.querySelector('#time-popover-label');
  const range = document.querySelector('#time-range');
  if (pillIcon) pillIcon.textContent = icon;
  if (pillLabel) pillLabel.textContent = label;
  if (modeLabel) modeLabel.textContent = timeState.mode === 'auto' ? '自动' : '手动';
  if (popoverLabel) popoverLabel.textContent = label;
  if (range) range.value = String(timeState.minutes);
  document.body.dataset.time = phase;
}

// Global time script: stronger phase separation, used as the base for every scene.
const TIME_SCRIPT = {
  dawn: {
    top: '#557A9A', mid: '#AFC4C5', bottom: '#F2D0B4', glow: '#FFD7B0',
    faceTop: '#C9D5E2', faceLeft: '#D9BFA6', faceRight: '#7E98A6', fog: '#9FB5BB',
    grade: 'rgba(120,165,205,0.10)',
    light: { key: 0.90, hemi: 0.96, exposure: 0.96, practical: 1.08 },
  },
  day: {
    top: '#2E7778', mid: '#8ABCB0', bottom: '#E5EDDD', glow: '#FFE6C0',
    faceTop: '#F6EED8', faceLeft: '#F0DDC0', faceRight: '#93A9A2', fog: '#7FA7A0',
    grade: 'rgba(210,244,230,0.02)',
    light: { key: 1.0, hemi: 1.0, exposure: 1.0, practical: 0.92 },
  },
  dusk: {
    top: '#2E3156', mid: '#B85D63', bottom: '#F7B36B', glow: '#FFB35C',
    faceTop: '#F4C08C', faceLeft: '#D89A6A', faceRight: '#6D5C78', fog: '#8D6676',
    grade: 'rgba(255,125,70,0.10)',
    light: { key: 0.98, hemi: 1.02, exposure: 1.0, practical: 1.18 },
  },
  night: {
    top: '#0B1B2E', mid: '#1C3A4D', bottom: '#4B666B', glow: '#8DB4B6',
    faceTop: '#6A8290', faceLeft: '#4A6674', faceRight: '#263F4F', fog: '#263F4B',
    grade: 'rgba(10,30,55,0.10)',
    light: { key: 0.80, hemi: 0.94, exposure: 1.0, practical: 1.55 },
  },
};
const WEATHER_WASH = {
  classic:  { tint: '#FFE6C0', amount: 0.04, darken: 0,    lighten: 0 },
  cloudy:   { tint: '#B6C6BD', amount: 0.16, darken: 0.06, lighten: 0 },
  overcast: { tint: '#8E9692', amount: 0.22, darken: 0.15, lighten: 0 },
  rain:     { tint: '#5D7A85', amount: 0.24, darken: 0.17, lighten: 0 },
  storm:    { tint: '#223542', amount: 0.34, darken: 0.32, lighten: 0 },
  fog:      { tint: '#9AA9A6', amount: 0.30, darken: 0.06, lighten: 0 },
  snow:     { tint: '#DCE8EB', amount: 0.18, darken: 0,    lighten: 0.08 },
  wind:     { tint: '#9DB8AD', amount: 0.10, darken: 0.02, lighten: 0 },
};
function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}
function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function rgbToHex(rgb) {
  return '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
function washColor(hex, tint, amount, darken = 0, lighten = 0) {
  const a = hexToRgb(hex), b = hexToRgb(tint);
  const rgb = a.map((v, i) => v + (b[i] - v) * amount);
  if (darken) return rgbToHex(rgb.map((v) => v * (1 - darken)));
  if (lighten) return rgbToHex(rgb.map((v) => v + (255 - v) * lighten));
  return rgbToHex(rgb);
}

let practicalLightBases = null;
function applyPracticalLights(multiplier) {
  if (!practicalLightBases) {
    practicalLightBases = [];
    scene.traverse((object) => {
      if (object.isPointLight) {
        object.userData.timeBaseIntensity = object.intensity;
        practicalLightBases.push(object);
      }
    });
  }
  for (const light of practicalLightBases) {
    light.intensity = light.userData.timeBaseIntensity * multiplier;
  }
}

function tintParticles(phase) {
  if (rainSystem?.mat?.color) {
    rainSystem.mat.color.set(phase === 'night' ? '#7996A8' : phase === 'dusk' ? '#D7AD91' : phase === 'dawn' ? '#9DB7C2' : '#A8C5CF');
  }
  if (snowSystem?.mat?.color) {
    snowSystem.mat.color.set(phase === 'night' ? '#CDE3EF' : phase === 'dusk' ? '#F2DCCB' : phase === 'dawn' ? '#DDE8F0' : '#E8F4FA');
  }
}

function applyTimeScene(base = timeLightBase()) {
  const phase = timeState.phase;
  const isNight = phase === 'night';
  const weather = state.weather;
  const cloudy = weather === 'cloudy' || weather === 'overcast';
  const wet = weather === 'rain' || weather === 'storm' || weather === 'fog';
  const solar = Math.max(0, Math.min(1, (timeState.minutes - 300) / 870));
  const sunX = -2.4 + solar * 4.8;
  const sunY = 0.55 + Math.sin(solar * Math.PI) * 1.9;
  sun.position.set(sunX, sunY, -1.4);
  sun.lookAt(camera.position);
  sun.visible = !isNight && VARIANTS[weather].sun;
  sun.material.opacity = sun.visible ? (cloudy ? 0.48 : 0.95) : 0;
  moon.visible = isNight && !wet && !cloudy;
  moon.material.opacity = moon.visible ? (weather === 'snow' ? 0.5 : 0.78) : 0;
  moon.position.set(2.0 - solar * 3.6, 1.8 + Math.sin(solar * Math.PI) * 0.8, -1.6);
  moon.lookAt(camera.position);
  stars.visible = isNight && !wet && !cloudy;
  starMat.opacity = stars.visible ? 0.48 : 0;
  const look = TIME_LOOKS[state.scene]?.[phase] || TIME_LOOKS.cloud[phase];
  const script = TIME_SCRIPT[phase];
  const wash = WEATHER_WASH[weather] || WEATHER_WASH.classic;
  const tint = (hex) => washColor(hex, wash.tint, wash.amount, wash.darken, wash.lighten);
  key.intensity = base.key * script.light.key;
  hemi.intensity = base.hemi * script.light.hemi;
  renderer.toneMappingExposure = base.exposure * script.light.exposure;
  // Time face colours lead; the scene palette and weather only tint them.
  key.color.set(tint(script.faceLeft)).lerp(new THREE.Color(look.left), 0.18);
  fill.color.set(tint(script.faceRight)).lerp(new THREE.Color(look.right), 0.18);
  rim.color.set(tint(script.faceTop)).lerp(new THREE.Color(look.top), 0.18);
  hemi.color.set(tint(script.mid));
  hemi.groundColor.set(tint(script.fog));
  scene.fog.color.set(tint(script.fog));
  const skyTop = tint(script.top);
  const skyMid = tint(script.mid);
  const skyBottom = tint(script.bottom);
  document.documentElement.style.setProperty('--bg-top', skyTop);
  document.documentElement.style.setProperty('--bg-mid', skyMid);
  document.documentElement.style.setProperty('--bg-bottom', skyBottom);
  document.documentElement.style.setProperty('--glow', tint(script.glow));
  document.documentElement.style.setProperty('--time-grade', script.grade);
  const hudLum = relativeLuminance(skyTop) * 0.7 + relativeLuminance(skyMid) * 0.3;
  const darkHud = hudLum < 0.36;
  const root = document.documentElement;
  root.style.setProperty('--hud-ink', darkHud ? '#f8f0df' : '#3c2f2a');
  root.style.setProperty('--hud-muted', darkHud ? 'rgba(248,240,223,.66)' : 'rgba(60,47,42,.62)');
  root.style.setProperty('--hud-halo', darkHud ? 'rgba(8,20,20,.55)' : 'rgba(255,248,235,.72)');
  root.style.setProperty('--hud-scrim', darkHud ? 'rgba(8,20,20,.34)' : 'rgba(255,248,235,.30)');
  root.style.setProperty('--hud-chip-bg', darkHud ? 'rgba(12,28,28,.34)' : 'rgba(255,250,240,.30)');
  root.style.setProperty('--hud-chip-border', darkHud ? 'rgba(248,240,223,.22)' : 'rgba(60,47,42,.18)');
  applyPracticalLights(script.light.practical);
  tintParticles(phase);
}

function setTimeMinutes(minutes, mode = 'manual') {
  timeState.minutes = Math.max(0, Math.min(1439, Math.round(minutes)));
  timeState.phase = timePhaseFor(timeState.minutes);
  timeState.mode = mode;
  applyTimeUI();
  applyTimeScene();
}

function setTimeAuto() {
  const now = localMinutes();
  timeState.mode = 'auto';
  timeState.minutes = now;
  timeState.phase = timePhaseFor(now);
  applyTimeUI();
  applyTimeScene();
}

function tickTime() {
  if (timeState.mode !== 'auto') return;
  // T2: freeze the auto clock while editing a record so the draft time cannot drift.
  if (sheetOpen && editingMoodId) return;
  const now = localMinutes();
  if (now === timeState.minutes) return;
  timeState.minutes = now;
  timeState.phase = timePhaseFor(now);
  applyTimeUI();
}

function applyWeatherControls() {
  if (weatherBlend) return;
  const weather = state.weather;
  const haze = currentWeatherValue('haze', 0.3);
  const mist = currentWeatherValue('mist', 0.3);
  const fogDensity = currentWeatherValue('density', 0.7);
  const fogHeight = currentWeatherValue('height', 0.5);
  const drift = currentWeatherValue('drift', 0.3);

  if (weather === 'classic' || weather === 'garden') {
    const sunAmount = currentWeatherValue('sun', 0.72);
    sun.scale.setScalar(0.82 + sunAmount * 0.38);
    scene.fog.density = 0.0028 + haze * 0.009;
    key.shadow.radius = 2;
  } else if (weather === 'cloudy') {
    const cloud = currentWeatherValue('cloud', 0.58);
    scene.fog.density = 0.0035 + cloud * 0.008;
    sun.scale.setScalar(0.68 + cloud * 0.12);
    key.shadow.radius = 3;
  } else if (weather === 'overcast') {
    const gloom = currentWeatherValue('gloom', 0.64);
    const overcastHaze = currentWeatherValue('haze', 0.42);
    scene.fog.density = 0.003 + overcastHaze * 0.007 + gloom * 0.007;
    renderer.toneMappingExposure = sceneExposure(0.72 + (1 - gloom) * 0.10);
    key.intensity = 1.18 - gloom * 0.38;
    hemi.intensity = 1.0;
    key.shadow.radius = 5;
    sun.scale.setScalar(0.7);
  } else if (weather === 'wind') {
    scene.fog.density = 0.0035;
    key.shadow.radius = 2;
  } else if (weather === 'rain') {
    scene.fog.density = 0.0035 + mist * 0.011;
  } else if (weather === 'fog') {
    const base = 0.0018 + fogDensity * 0.003;
    scene.fog.density = base * (1 + Math.sin(performance.now() * 0.0009) * drift * 0.16);
    const fogColor = new THREE.Color('#819b91');
    fogColor.lerp(new THREE.Color('#c1c1af'), fogHeight * 0.30);
    scene.fog.color.copy(fogColor);
  } else if (weather === 'snow') {
    scene.fog.density = 0.0045;
  } else if (weather === 'storm') {
    scene.fog.density = 0.008;
  }

  if (state.garden) {
    const beds = moduleInstances['garden-beds'];
    if (beds) {
      const bloom = currentWeatherValue('bloom', 0.65);
      const wind = currentWeatherValue('wind', 0.3);
      beds.scale.setScalar(0.92 + bloom * 0.16);
      beds.rotation.z = Math.sin(performance.now() * 0.0011) * 0.012 * wind;
    }
  }
}

// ---------- Rain layer ----------
let rainSystem = null;
if (true) {
  const count = 240;
  const positions = new Float32Array(count * 6);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * 5.6;
    const y = Math.random() * 5.6 - 1.4;
    const z = (Math.random() - 0.5) * 4.4;
    positions[i * 6] = x;
    positions[i * 6 + 1] = y;
    positions[i * 6 + 2] = z;
    positions[i * 6 + 3] = x;
    positions[i * 6 + 4] = y - 0.28;
    positions[i * 6 + 5] = z;
    speeds[i] = 2.0 + Math.random() * 2.2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: "#b9cdc6",
    transparent: true,
    opacity: P.rain ? 0.38 : 0,
    depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, rainMat);
  lines.frustumCulled = false;
  const group = new THREE.Group();
  group.add(lines);
  scene.add(group);
  rainSystem = { positions, speeds, geo, group, count, mat: rainMat };
}

function updateRain(dt) {
  if (!rainSystem || rainSystem.mat.opacity < 0.01) return;
  const { positions, speeds, geo, count } = rainSystem;
  const rainAmount = currentWeatherValue('rain', 0.85);
  const wind = currentWeatherValue('wind', 0.28);
  const speedScale = 0.68 + rainAmount * 0.55;
  for (let i = 0; i < count; i++) {
    const iy = i * 6 + 1;
    positions[iy] -= speeds[i] * dt * speedScale;
    positions[iy + 3] = positions[iy] - 0.28;
    positions[i * 6] += (0.08 + wind * 0.5) * dt;
    positions[i * 6 + 3] += (0.08 + wind * 0.5) * dt;
    if (positions[iy] < -1.8) {
      const x = (Math.random() - 0.5) * 5.6;
      const z = (Math.random() - 0.5) * 4.4;
      positions[i * 6] = x;
      positions[iy] = 3.8;
      positions[i * 6 + 2] = z;
      positions[i * 6 + 3] = x;
      positions[iy + 3] = 3.8 - 0.28;
      positions[i * 6 + 5] = z;
    }
  }
  geo.attributes.position.needsUpdate = true;
}

// ---------- Snow / fog / storm layers ----------
let snowSystem = null;
if (true) {
  const count = 300;
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 5.8;
    positions[i * 3 + 1] = Math.random() * 5.4 - 1.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 4.4;
    speeds[i] = 0.35 + Math.random() * 0.45;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const snowCanvas = document.createElement('canvas');
  snowCanvas.width = 64;
  snowCanvas.height = 64;
  const snowCtx = snowCanvas.getContext('2d');
  const snowGrad = snowCtx.createRadialGradient(32, 32, 2, 32, 32, 31);
  snowGrad.addColorStop(0, 'rgba(255,255,255,1)');
  snowGrad.addColorStop(0.55, 'rgba(235,249,255,0.92)');
  snowGrad.addColorStop(0.82, 'rgba(211,235,246,0.42)');
  snowGrad.addColorStop(1, 'rgba(211,235,246,0)');
  snowCtx.fillStyle = snowGrad;
  snowCtx.fillRect(0, 0, 64, 64);
  // A subtle six-arm flake inside the soft halo.
  snowCtx.strokeStyle = 'rgba(255,255,255,0.78)';
  snowCtx.lineWidth = 2.2;
  snowCtx.lineCap = 'round';
  snowCtx.translate(32, 32);
  for (let i = 0; i < 6; i++) {
    snowCtx.rotate(Math.PI / 3);
    snowCtx.beginPath();
    snowCtx.moveTo(0, 0);
    snowCtx.lineTo(0, -20);
    snowCtx.stroke();
  }
  const snowTexture = new THREE.CanvasTexture(snowCanvas);
  const snowMat = new THREE.PointsMaterial({
    color: "#e4f3fa",
    map: snowTexture,
    size: window.innerWidth <= 640 ? 3.2 : 4.2,
    transparent: true,
    opacity: P.snow ? 0.94 : 0,
    depthWrite: false,
    alphaTest: 0.02,
    sizeAttenuation: false,
  });
  const points = new THREE.Points(geo, snowMat);
  points.frustumCulled = false;
  scene.add(points);
  snowSystem = { positions, speeds, geo, count, mat: snowMat };
}

function updateSnow(dt) {
  if (!snowSystem || snowSystem.mat.opacity < 0.01) return;
  const { positions, speeds, geo, count } = snowSystem;
  const snowAmount = currentWeatherValue('snow', 0.84);
  const wind = currentWeatherValue('wind', 0.22);
  for (let i = 0; i < count; i++) {
    positions[i * 3] += (Math.sin(performance.now() * 0.001 + i) * 0.015 + wind * 0.045) * dt;
    positions[i * 3 + 1] -= speeds[i] * dt * (0.7 + snowAmount * 0.5);
    if (positions[i * 3 + 1] < -1.8) {
      positions[i * 3] = (Math.random() - 0.5) * 5.8;
      positions[i * 3 + 1] = 4.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4.4;
    }
  }
  geo.attributes.position.needsUpdate = true;
}

let flashLight = null;
flashLight = new THREE.PointLight("#dceeff", 0, 40, 2);
flashLight.position.set(0, 7, 0);
scene.add(flashLight);

// visible lightning bolt (not a per-frame light flicker)
const lightningMat = new THREE.LineBasicMaterial({
  color: '#e8fbff',
  transparent: true,
  opacity: 0,
  depthTest: false,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const lightningGeo = new THREE.BufferGeometry();
const lightningPositions = new Float32Array(48 * 6);
lightningGeo.setAttribute('position', new THREE.BufferAttribute(lightningPositions, 3));
lightningGeo.setDrawRange(0, 0);
const lightningBolt = new THREE.LineSegments(lightningGeo, lightningMat);
lightningBolt.frustumCulled = false;
lightningBolt.renderOrder = 20;
lightningBolt.visible = false;
scene.add(lightningBolt);

const lightningGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: portalGlowTex,
  color: '#e8fbff',
  transparent: true,
  opacity: 0,
  depthTest: false,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
}));
lightningGlow.scale.setScalar(2.4);
lightningGlow.renderOrder = 19;
scene.add(lightningGlow);

const lightningCoreMat = new THREE.MeshBasicMaterial({
  color: '#f4feff',
  transparent: true,
  opacity: 0,
  depthTest: false,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const lightningCore = new THREE.Mesh(new THREE.BufferGeometry(), lightningCoreMat);
lightningCore.frustumCulled = false;
lightningCore.renderOrder = 21;
lightningCore.visible = false;
scene.add(lightningCore);
lightningGlow.visible = false;

function makeLightningTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);
  const points = [[128, 12]];
  let x = 128;
  for (let i = 1; i <= 10; i++) {
    x += (Math.random() - 0.5) * 46;
    points.push([x, 12 + i * 48]);
  }
  const draw = (width, color, blur) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = '#bfeaff';
    ctx.shadowBlur = blur;
    ctx.beginPath();
    points.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.stroke();
    ctx.restore();
  };
  draw(8, 'rgba(140,220,255,0.35)', 26);
  draw(3.2, 'rgba(230,250,255,0.95)', 14);
  draw(1.2, '#ffffff', 8);
  // branches
  ctx.save();
  ctx.strokeStyle = 'rgba(220,248,255,0.8)';
  ctx.lineWidth = 2;
  ctx.shadowColor = '#bfeaff';
  ctx.shadowBlur = 10;
  for (const idx of [3, 6]) {
    const [bx, by] = points[idx];
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + (Math.random() - 0.5) * 80, by + 60 + Math.random() * 80);
    ctx.stroke();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const lightningSpriteMat = new THREE.SpriteMaterial({
  map: makeLightningTexture(),
  transparent: true,
  opacity: 0,
  depthTest: false,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const lightningSprite = new THREE.Sprite(lightningSpriteMat);
lightningSprite.scale.set(1.3, 3.1, 1);
lightningSprite.position.set(0, 2.35, 1.2);
lightningSprite.renderOrder = 22;
lightningSprite.visible = false;
scene.add(lightningSprite);

let stormStrikeTimer = 1.8;

function buildLightningBolt() {
  const start = new THREE.Vector3(
    (Math.random() - 0.5) * 2.8,
    4.1 + Math.random() * 0.35,
    0.9 + Math.random() * 0.7
  );
  const end = new THREE.Vector3(
    start.x * 0.22 + (Math.random() - 0.5) * 0.6,
    2.0 + Math.random() * 0.5,
    0.55
  );
  const points = [];
  const segments = 9;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = start.clone().lerp(end, t);
    if (i > 0 && i < segments) {
      const spread = 0.32 * (1 - t * 0.55);
      p.x += (Math.random() - 0.5) * spread;
      p.z += (Math.random() - 0.5) * spread;
    }
    points.push(p);
  }
  const lines = [];
  for (let i = 0; i < points.length - 1; i++) lines.push([points[i], points[i + 1]]);
  // two short branches
  for (let b = 0; b < 2; b++) {
    const from = points[2 + b * 2];
    const branch = from.clone().add(new THREE.Vector3(
      (Math.random() - 0.5) * 1.1,
      -0.35 - Math.random() * 0.55,
      (Math.random() - 0.5) * 0.4
    ));
    lines.push([from, branch]);
  }
  let cursor = 0;
  for (const [a, b] of lines) {
    if (cursor + 2 > 48) break;
    lightningPositions[cursor * 6] = a.x;
    lightningPositions[cursor * 6 + 1] = a.y;
    lightningPositions[cursor * 6 + 2] = a.z;
    lightningPositions[cursor * 6 + 3] = b.x;
    lightningPositions[cursor * 6 + 4] = b.y;
    lightningPositions[cursor * 6 + 5] = b.z;
    cursor++;
  }
  lightningGeo.setDrawRange(0, cursor * 2);
  lightningGeo.attributes.position.needsUpdate = true;
  const mid = points[Math.floor(points.length * 0.55)];
  lightningGlow.position.copy(mid);
  if (lightningCore.geometry) lightningCore.geometry.dispose();
  const curve = new THREE.CatmullRomCurve3(points);
  lightningCore.geometry = new THREE.TubeGeometry(curve, 18, 0.022, 4, false);
  return start;
}

const lightningOverlay = document.querySelector('#lightning');
const lightningCloud = lightningOverlay ? lightningOverlay.querySelector('.lightning-cloud') : null;
const lightningGlowPath = lightningOverlay ? lightningOverlay.querySelector('.bolt-glow') : null;
const lightningMidPath = lightningOverlay ? lightningOverlay.querySelector('.bolt-mid') : null;
const lightningCorePath = lightningOverlay ? lightningOverlay.querySelector('.bolt-core') : null;
const lightningBranchPath = lightningOverlay ? lightningOverlay.querySelector('.bolt-branch') : null;

function flashLightningOverlay() {
  if (!lightningOverlay || !lightningCorePath) return;
  // B: main trunk with directional inertia, then two asymmetric branches.
  const base = Math.random() < 0.5 ? 36 : 64;
  const points = [[base, 7]];
  let x = base;
  let vx = 0;
  for (let i = 1; i <= 6; i++) {
    vx = THREE.MathUtils.clamp(vx * 0.1 + (Math.random() - 0.5) * 9.0, -6.0, 6.0);
    x = THREE.MathUtils.clamp(x + vx, 22, 78);
    points.push([x, 7 + i * 9.8]);
  }
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) d += ` L ${points[i][0].toFixed(1)} ${points[i][1].toFixed(1)}`;
  const b1 = points[2];
  const b2 = points[4];
  const bd = `M ${b1[0].toFixed(1)} ${b1[1].toFixed(1)} L ${(b1[0] - 10 - Math.random() * 7).toFixed(1)} ${(b1[1] + 11).toFixed(1)} L ${(b1[0] - 14 - Math.random() * 5).toFixed(1)} ${(b1[1] + 22).toFixed(1)}`
    + ` M ${b2[0].toFixed(1)} ${b2[1].toFixed(1)} L ${(b2[0] + 12 + Math.random() * 6).toFixed(1)} ${(b2[1] + 9).toFixed(1)} L ${(b2[0] + 16 + Math.random() * 5).toFixed(1)} ${(b2[1] + 19).toFixed(1)}`;
  for (const path of [lightningGlowPath, lightningMidPath, lightningCorePath]) {
    if (path) path.setAttribute('d', d);
  }
  if (lightningBranchPath) lightningBranchPath.setAttribute('d', bd);
  if (lightningCloud) {
    lightningCloud.setAttribute('cx', String(base));
    lightningCloud.style.opacity = '0.75';
  }
  lightningOverlay.classList.remove('is-on');
  lightningOverlay.style.opacity = '1';
  clearTimeout(lightningOverlay._hideTimer);
  lightningOverlay._hideTimer = setTimeout(() => {
    lightningOverlay.style.opacity = '0';
    if (lightningCloud) lightningCloud.style.opacity = '0';
  }, 760);
}

function strikeLightning() {
  const start = buildLightningBolt();
  lightningMat.opacity = 1;
  lightningCoreMat.opacity = 0.95;
  lightningGlow.material.opacity = 1.0;
  lightningSpriteMat.opacity = 1;
  lightningSprite.position.set((Math.random() - 0.5) * 1.4, 2.35, 1.2);
  flashLight.position.set(start.x, 5.5, start.z);
  flashLight.intensity = 8;
  flashLightningOverlay();
  sfxThunder();
  tween(680, (e) => {
    lightningMat.opacity = 1 - e;
    lightningCoreMat.opacity = 0.95 * (1 - e);
    lightningGlow.material.opacity = 1.0 * (1 - e);
    lightningSpriteMat.opacity = 1 - e;
    flashLight.intensity = 8 * (1 - e);
  }, () => {
    lightningMat.opacity = 0;
    lightningCoreMat.opacity = 0;
    lightningCore.visible = false;
    lightningGlow.material.opacity = 0;
    lightningSpriteMat.opacity = 0;
    flashLight.intensity = 0;
  }, easeOutCubic);
}

function updateStorm(dt) {
  const isStorm = VARIANTS[state.weather].storm;
  if (!isStorm) {
    stormStrikeTimer = 1.8;
    return;
  }
  stormStrikeTimer -= dt;
  if (stormStrikeTimer <= 0) {
    strikeLightning();
    const lightningAmount = currentWeatherValue('lightning', 0.66);
    stormStrikeTimer = 3.0 + (1 - lightningAmount) * 7.0 + Math.random() * 2.5;
  }
}

// ---------- Lights ----------
const hemi = new THREE.HemisphereLight('#fff3e2', P.fog, 0.72);
scene.add(hemi);

const key = new THREE.DirectionalLight(P.key, 2.2);
key.position.set(-5, 10, 8);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 1;
key.shadow.camera.far = 35;
key.shadow.camera.left = -6;
key.shadow.camera.right = 6;
key.shadow.camera.top = 7;
key.shadow.camera.bottom = -6;
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.02;
scene.add(key);

const fill = new THREE.DirectionalLight(P.fill, 0.58);
fill.position.set(8, 4, -5);
scene.add(fill);

const rim = new THREE.DirectionalLight(P.rim, 0.42);
rim.position.set(-6, 5, -8);
scene.add(rim);

const frontFill = new THREE.DirectionalLight('#ffe9d0', 0.24);
frontFill.position.set(2, 4, 10);
scene.add(frontFill);

// ---------- Weather state machine ----------
const _colorA = new THREE.Color();
const _colorB = new THREE.Color();

function parseRgba(str) {
  const m = str.match(/rgba?\(([^)]+)\)/);
  if (!m) return [255, 238, 208, 0.3];
  const parts = m[1].split(",").map((v) => parseFloat(v.trim()));
  return [parts[0], parts[1], parts[2], parts[3] ?? 1];
}
function mixRgba(a, b, t) {
  const pa = parseRgba(a);
  const pb = parseRgba(b);
  return `rgba(${Math.round(pa[0] + (pb[0] - pa[0]) * t)}, ${Math.round(pa[1] + (pb[1] - pa[1]) * t)}, ${Math.round(pa[2] + (pb[2] - pa[2]) * t)}, ${(pa[3] + (pb[3] - pa[3]) * t).toFixed(3)})`;
}

function applyWeatherBlend(fromId, toId, t) {
  const from = VARIANTS[fromId];
  const to = VARIANTS[toId];
  const fromC = from.colors;
  const toC = to.colors;
  for (const material of allMaterials) {
    const role = material.userData.paletteRole;
    if (!role || !fromC[role] || !toC[role]) continue;
    _colorA.set(fromC[role]);
    _colorB.set(toC[role]);
    material.color.lerpColors(_colorA, _colorB, t);
  }
  _colorA.set(from.key);
  _colorB.set(to.key);
  key.color.lerpColors(_colorA, _colorB, t);
  _colorA.set(from.fill);
  _colorB.set(to.fill);
  fill.color.lerpColors(_colorA, _colorB, t);
  _colorA.set(from.rim);
  _colorB.set(to.rim);
  rim.color.lerpColors(_colorA, _colorB, t);
  renderer.toneMappingExposure = sceneExposure(from.exposure + (to.exposure - from.exposure) * t);
  const lightFrom = WEATHER_LIGHTS[fromId] || WEATHER_LIGHTS.classic;
  const lightTo = WEATHER_LIGHTS[toId] || WEATHER_LIGHTS.classic;
  key.intensity = lightFrom.key + (lightTo.key - lightFrom.key) * t;
  hemi.intensity = lightFrom.hemi + (lightTo.hemi - lightFrom.hemi) * t;
  fill.intensity = lightFrom.fill + (lightTo.fill - lightFrom.fill) * t;
  rim.intensity = lightFrom.rim + (lightTo.rim - lightFrom.rim) * t;

  _colorA.set(from.fog);
  _colorB.set(to.fog);
  scene.fog.color.lerpColors(_colorA, _colorB, t);
  const fogFrom = from.fogWeather ? 0.02 : from.storm ? 0.008 : 0.0045;
  const fogTo = to.fogWeather ? 0.02 : to.storm ? 0.008 : 0.0045;
  scene.fog.density = fogFrom + (fogTo - fogFrom) * t;

  const top = _colorA.set(from.bgTop).lerp(_colorB.set(to.bgTop), t).getStyle();
  const mid = _colorA.set(from.bgMid).lerp(_colorB.set(to.bgMid), t).getStyle();
  const bottom = _colorA.set(from.bgBottom).lerp(_colorB.set(to.bgBottom), t).getStyle();
  document.documentElement.style.setProperty("--bg-top", top);
  document.documentElement.style.setProperty("--bg-mid", mid);
  document.documentElement.style.setProperty("--bg-bottom", bottom);
  document.documentElement.style.setProperty("--glow", mixRgba(from.glow, to.glow, t));

  const sunFrom = from.sun ? 0.95 : 0;
  const sunTo = to.sun ? 0.95 : 0;
  sun.material.opacity = sunFrom + (sunTo - sunFrom) * t;
  if (rainSystem) {
    const rf = from.rain ? weatherValue(fromId, 'rain', 0.85) * 0.62 : 0;
    const rt = to.rain ? weatherValue(toId, 'rain', 0.85) * 0.62 : 0;
    rainSystem.mat.opacity = rf + (rt - rf) * t;
  }
  if (snowSystem) {
    const sf = from.snow ? weatherValue(fromId, 'snow', 0.84) : 0;
    const st = to.snow ? weatherValue(toId, 'snow', 0.84) : 0;
    snowSystem.mat.opacity = sf + (st - sf) * t;
  }
  if (flashLight && !to.storm) flashLight.intensity *= 0.7;
}

function setWeather(id, { instant = false, syncUrl = true } = {}) {
  if (!VARIANTS[id] || id === state.weather) return;
  const from = state.weather;
  state.weather = id;
  // GARDEN is scene vegetation, not a weather preset; do not toggle it here.
  if (instant) {
    weatherBlend = null;
    applyWeatherBlend(id, id, 1);
  } else {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    weatherBlend = { from, to: id, t: 0, duration: reduceMotion ? 1 : (WEATHER_BLEND_MS[id] || 900), startedAt: performance.now() };
  }
  autoTimer = 0;
  syncUI();
  if (typeof updateProductUI === 'function') updateProductUI();
  if (typeof sheetOpen !== 'undefined' && sheetOpen) { renderSheetWeather(); renderMoodControls(); }
  if (syncUrl) {
    const url = new URL(location.href);
    url.searchParams.set("variant", id);
    history.replaceState(null, "", url);
  }
}

// ---------- Resize ----------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;
  const halfH = aspect > 1.25 ? 3.2 : aspect < 0.7 ? 6.0 : aspect < 1 ? 4.05 : 3.65;
  renderer.setSize(w, h);
  camera.left = -halfH * aspect;
  camera.right = halfH * aspect;
  camera.top = halfH;
  camera.bottom = -halfH;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();
window.addEventListener('resize', () => {
  if (typeof introActive !== 'undefined' && introActive) return;
  const z = sceneZoomForViewport();
  zoomTarget = z;
  zoomCurrent = z;
  camera.zoom = z;
  camera.updateProjectionMatrix();
});

document.querySelectorAll(".variant-link").forEach((a) => {
  a.addEventListener("click", (event) => {
    event.preventDefault();
    // T3: HUD weather preset marks hand-ownership of the weather dimension for the current view.
    userWeatherPick = a.dataset.variant;
    setWeather(a.dataset.variant);
  });
});

if (weatherAutoBtn) {
  weatherAutoBtn.addEventListener('click', () => {
    autoWeather = !autoWeather;
    autoTimer = 0;
    updateWeatherUI();
  });
}
if (weatherStrikeBtn) {
  weatherStrikeBtn.addEventListener('click', () => {
    if (!VARIANTS[state.weather].storm) setWeather('storm');
    strikeLightning();
  });
}

// ---------- Mood log product layer ----------
const MOOD_KEY = 'weather-station.moods.v1';
const CARD_KEY = 'weather-station.cards.v1';
const USAGE_KEY = 'weather-station.usage.v1';
const todayDateEl = document.querySelector('#today-date');
const todayMoodEl = document.querySelector('#today-mood');
const recordBtn = document.querySelector('#record-btn');
const recordBtnLabel = document.querySelector('#record-btn-label');
const exportCardBtn = document.querySelector('#export-card');
const archiveEntryBtn = document.querySelector('#archive-entry');
const archiveCountEl = document.querySelector('#archive-count');
const overlayEl = document.querySelector('#overlay');
const moodSheet = document.querySelector('#mood-sheet');
const sheetClose = document.querySelector('#sheet-close');
const sheetCancel = document.querySelector('#sheet-cancel');
const sheetSave = document.querySelector('#sheet-save');
const sheetWeatherEl = document.querySelector('#sheet-weather');
const moodControlsEl = document.querySelector('#mood-controls');
const moodTextEl = document.querySelector('#mood-text');
const emotionChipsEl = document.querySelector('#emotion-chips');
const aiAnalyzeBtn = document.querySelector('#ai-analyze');
const aiStatusEl = document.querySelector('#ai-status');
const aiResultEl = document.querySelector('#ai-result');
const aiPrivacyEl = document.querySelector('#ai-privacy');
const localNotice = document.querySelector('#local-notice');
const localNoticeDismiss = document.querySelector('#local-notice-dismiss');
const moodNoteEl = document.querySelector('#mood-note');
const moodTagsEl = document.querySelector('#mood-tags');
const moodDateInput = document.querySelector('#mood-date');
const libraryTabs = [...document.querySelectorAll('.library-tab')];
const libraryPanels = {
  diary: document.querySelector('#library-diary'),
  cards: document.querySelector('#library-cards'),
  reports: document.querySelector('#library-reports'),
};
const backfillBtn = document.querySelector('#backfill-btn');
const archiveSearch = document.querySelector('#archive-search');
const archiveFilters = document.querySelector('#archive-filters');
const cardGrid = document.querySelector('#card-grid');
const cardSearch = document.querySelector('#card-search');
const cardFavoriteFilter = document.querySelector('#card-favorite-filter');
const cardSceneProgress = document.querySelector('#card-scene-progress');
const cardSort = document.querySelector('#card-sort');
const cardEmpty = document.querySelector('#card-empty');
const cardProgressNum = document.querySelector('#card-progress-num');
const cardProgressBar = document.querySelector('#card-progress-bar');
const libraryCardCount = document.querySelector('#library-card-count');
const cardSceneFilters = document.querySelector('#card-scene-filters');
const cardWeatherFilters = document.querySelector('#card-weather-filters');
const entryDetail = document.querySelector('#entry-detail');
const entryDetailClose = document.querySelector('#entry-detail-close');
const entryDetailDate = document.querySelector('#entry-detail-date');
const entryDetailMeta = document.querySelector('#entry-detail-meta');
const entryDetailNote = document.querySelector('#entry-detail-note');
const entryDetailText = document.querySelector('#entry-detail-text');
const entryDetailTags = document.querySelector('#entry-detail-tags');
const entryDetailCardPreview = document.querySelector('#entry-detail-card-preview');
const entryReturnBtn = document.querySelector('#entry-return');
const entryEditBtn = document.querySelector('#entry-edit');
const entryCardBtn = document.querySelector('#entry-card');
const entryDeleteBtn = document.querySelector('#entry-delete');
const cardDetail = document.querySelector('#card-detail');
const cardDetailClose = document.querySelector('#card-detail-close');
const cardDetailTitle = document.querySelector('#card-detail-title');
const cardDetailPreview = document.querySelector('#card-detail-preview');
const cardDetailMeta = document.querySelector('#card-detail-meta');
const cardDetailEntries = document.querySelector('#card-detail-entries');
const cardFavoriteBtn = document.querySelector('#card-favorite');
const cardExportBtn = document.querySelector('#card-export');
const usageSummary = document.querySelector('#usage-summary');
const usageClear = document.querySelector('#usage-clear');
const backupExport = document.querySelector('#backup-export');
const backupPlain = document.querySelector('#backup-plain');
const backupImport = document.querySelector('#backup-import');
const backupFile = document.querySelector('#backup-file');
const backupStatus = document.querySelector('#backup-status');
const signedCardModal = document.querySelector('#signed-card-modal');
const signedCardImage = document.querySelector('#signed-card-image');
const signedCardBackdrop = document.querySelector('#signed-card-backdrop');
const signedCardClose = document.querySelector('#signed-card-close');
const signedCardDone = document.querySelector('#signed-card-done');
const signedCardDownload = document.querySelector('#signed-card-download');
let signedCardDataUrl = '';
let signedCardHighRes = false;
const installAppBtn = document.querySelector('#install-app');
const installHelp = document.querySelector('#install-help');
const storageStatus = document.querySelector('#storage-status');
const offlineCacheSize = document.querySelector('#offline-cache-size');
const offlineCacheStatus = document.querySelector('#offline-cache-status');
const offlineDownloadBtn = document.querySelector('#offline-download');
const offlineClearBtn = document.querySelector('#offline-clear');
const FULL_ART_CACHE = 'weather-station-full-v1';
const ART_CACHE_NAME = 'weather-station-art-v1';
let fullDownloadInProgress = false;
let fullDownloadAbort = false;
let deferredInstallPrompt = null;
const reportPeriods = [...document.querySelectorAll('#report-periods button')];
const reportRangeEl = document.querySelector('#report-range');
const reportPrev = document.querySelector('#report-prev');
const reportNext = document.querySelector('#report-next');
const reportContent = document.querySelector('#report-content');
const reportAiBtn = document.querySelector('#report-ai-btn');
const reportExportBtn = document.querySelector('#report-export-btn');
const archiveDrawer = document.querySelector('#archive-drawer');
const archiveClose = document.querySelector('#archive-close');
const archiveListEl = document.querySelector('#archive-list');
const archiveStatEl = document.querySelector('#archive-stat');
const archiveEmptyEl = document.querySelector('#archive-empty');
const settingsBtn = document.querySelector('#settings-btn');
const settingsDrawer = document.querySelector('#settings-drawer');
const settingsClose = document.querySelector('#settings-close');
const aiKeyInput = document.querySelector('#ai-key-input');
const aiModelInput = document.querySelector('#ai-model-input');
const aiTestBtn = document.querySelector('#ai-test');
const aiClearBtn = document.querySelector('#ai-clear');
const settingsStatusEl = document.querySelector('#settings-status');

let moodEntries = [];
let editingMoodId = null;
let editOriginal = null;
let preSheetView = null;
let viewingMoodId = null;
let sheetOpen = false;
let archiveOpen = false;
let selectedEmotion = '';
let currentAI = null;
let aiBinding = null;
let autoAnalyzeTimer = null;
let sheetEpoch = 0;
let draftSeq = 0;
let requestToken = 0;
let analyzeController = null;
// T3: value-tied hand-pick ownership (survives sheet open/close; stale when live value diverges).
let userScenePick = null;
let userWeatherPick = null;
let settingsOpen = false;
let currentEntryDate = localDateKey();
let currentDetailEntry = null;
let currentDetailCard = null;
let cardSceneFilter = 'all';
let cardCollectionAnimated = false;
let cardWeatherFilter = 'all';
let cardFavoriteOnly = false;
let cardSortMode = 'default';
let reportPeriod = 'week';
let reportAnchor = new Date();
let reportNarrative = null;
let reportSummaryExpanded = false;
let reportAnimated = false;
let reportNarrativeKey = '';
let reportStatsCache = null;
let activeLibraryTab = 'diary';
let archiveSceneFilter = 'all';
let archiveWeatherFilter = 'all';
let archiveEmotionFilter = 'all';
let archiveDateFilter = null;
let overlayHideTimer = null;
let cardUnlocks = {};
let usageEvents = [];

function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function formatMoodDate(key) {
  const [y, m, d] = key.split('-');
  return `${Number(m)}月${Number(d)}日`;
}
function moodPrimaryValue(entry) {
  if (!entry) return 0;
  const map = { classic: 'sun', cloudy: 'cloud', overcast: 'gloom', rain: 'rain', storm: 'rain', fog: 'density', snow: 'snow', wind: 'wind', garden: 'bloom' };
  return Math.round((entry.controls[map[entry.weather]] ?? 0.6) * 100);
}
function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const sceneId = SCENES[raw.sceneId] ? raw.sceneId : 'cloud';
  const weather = VARIANTS[raw.weather] ? raw.weather : 'classic';
  const timeMinutes = Number.isFinite(Number(raw.timeMinutes)) ? Number(raw.timeMinutes) : 720;
  const timePhase = TIME_PHASES[raw.timePhase] ? raw.timePhase : timePhaseFor(timeMinutes);
  const cardId = raw.cardId && CARD_MAP[raw.cardId]
    ? raw.cardId
    : cardIdFor({ sceneId, weather, timePhase });
  return {
    ...raw,
    sceneId,
    weather,
    timeMinutes,
    timePhase,
    cardId,
    backfilled: Boolean(raw.backfilled),
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Number(raw.createdAt) || Date.now(),
    controls: raw.controls && typeof raw.controls === 'object' ? raw.controls : {},
    tags: Array.isArray(raw.tags) ? raw.tags : [],
  };
}
function loadMoods() {
  try {
    const raw = localStorage.getItem(MOOD_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizeEntry).filter(Boolean) : [];
  } catch (e) {
    return [];
  }
}
function saveMoods() {
  if (IS_DEMO) return false;
  try {
    localStorage.setItem(MOOD_KEY, JSON.stringify(moodEntries.slice(0, 2000)));
    persistSnapshot().catch(() => {});
    return true;
  } catch (e) {
    return false;
  }
}
function loadCardUnlocks() {
  try {
    const raw = localStorage.getItem(CARD_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}
function saveCardUnlocks() {
  if (IS_DEMO) return;
  try {
    localStorage.setItem(CARD_KEY, JSON.stringify(cardUnlocks));
    persistSnapshot().catch(() => {});
  } catch (e) {}
}
function loadUsage() {
  try {
    const raw = localStorage.getItem(USAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}
function saveUsage() {
  if (IS_DEMO) return;
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(usageEvents.slice(0, 500)));
    persistSnapshot().catch(() => {});
  } catch (e) {}
}
function logUsage(type, entryId = '') {
  usageEvents.unshift({ id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, at: Date.now(), type, entryId });
  usageEvents = usageEvents.slice(0, 500);
  saveUsage();
  if (settingsOpen) renderUsage();
}
function rebuildCardUnlocks() {
  const previous = cardUnlocks && typeof cardUnlocks === 'object' ? cardUnlocks : {};
  const next = {};
  const sorted = [...moodEntries].sort((a, b) => a.createdAt - b.createdAt);
  for (const entry of sorted) {
    const card = cardFor(entry);
    if (!card) continue;
    if (!next[card.id]) {
      next[card.id] = {
        cardId: card.id,
        firstEntryId: entry.id,
        firstAt: entry.createdAt,
        lastAt: entry.createdAt,
        count: 0,
        favorite: Boolean(previous[card.id]?.favorite),
      };
    }
    next[card.id].count += 1;
    next[card.id].lastAt = Math.max(next[card.id].lastAt, entry.createdAt);
  }
  // A favourite is a collection mark, not a reason to forget the card when
  // entries are replaced or rebuilt (e.g. the ?demo replace path).
  for (const [cardId, old] of Object.entries(previous)) {
    if (old?.favorite && !next[cardId] && CARD_MAP[cardId]) next[cardId] = old;
  }
  cardUnlocks = next;
  saveCardUnlocks();
}
function unlockEntryCard(entry) {
  const card = cardFor(entry);
  if (!card) return { card: null, isNew: false };
  const current = cardUnlocks[card.id] || {
    cardId: card.id,
    firstEntryId: entry.id,
    firstAt: entry.createdAt,
    lastAt: entry.createdAt,
    count: 0,
    favorite: false,
  };
  const isNew = !cardUnlocks[card.id];
  if (isNew) logUsage('card_unlocked', entry.id);
  current.count += 1;
  current.lastAt = Math.max(current.lastAt, entry.createdAt);
  cardUnlocks[card.id] = current;
  saveCardUnlocks();
  return { card, isNew };
}
function getCollectedCards() {
  return CARD_CATALOG.filter((card) => cardUnlocks[card.id]);
}
function getTodayEntries() {
  const key = localDateKey();
  return moodEntries.filter((entry) => entry.date === key).sort((a, b) => b.createdAt - a.createdAt);
}
function getTodayMood() {
  return getTodayEntries()[0] || null;
}
function entriesForCard(cardId) {
  return moodEntries.filter((entry) => entry.cardId === cardId).sort((a, b) => b.createdAt - a.createdAt);
}
function syncWeatherControlInputs(id, value) {
  document.querySelectorAll(`[data-weather-control="${id}"]`).forEach((input) => {
    input.value = String(value);
    const head = input.parentElement && input.parentElement.querySelector('.weather-control-head, .mood-control-head');
    if (head) {
      const last = head.lastElementChild;
      if (last) last.textContent = `${Math.round(value * 100)}%`;
    }
  });
}
function updateProductUI() {
  const todayEntries = getTodayEntries();
  const today = todayEntries[0] || null;
  const viewing = viewingMoodId ? moodEntries.find((entry) => entry.id === viewingMoodId) : null;
  if (todayDateEl) todayDateEl.textContent = localDateKey().replaceAll('-', '.');
  if (archiveCountEl) archiveCountEl.textContent = String(new Set(moodEntries.map((entry) => entry.date)).size);
  if (todayMoodEl) {
    // T5: natural summary wording — no raw percentages on the home screen.
    const zhWeather = (id) => CARD_WEATHERS.find((w) => w.id === id)?.zh || VARIANTS[id]?.label || '天气';
    const emotionOf = (entry) => entry.ai?.primary || entry.selectedEmotion || '说不清';
    if (viewing) todayMoodEl.textContent = `回看 ${formatMoodDate(viewing.date)} · ${zhWeather(viewing.weather)}`;
    else if (today) todayMoodEl.textContent = todayEntries.length > 1
      ? `今天 ${todayEntries.length} 条 · 最近：${emotionOf(today)} · ${zhWeather(today.weather)}`
      : `今天：${emotionOf(today)} · ${zhWeather(today.weather)}`;
    else todayMoodEl.textContent = '还没有记录 · 今天可以是第一场天气';
  }
  if (recordBtnLabel) recordBtnLabel.textContent = viewing ? '回到今天' : today ? '再记一条' : '记录此刻';
  if (exportCardBtn) exportCardBtn.hidden = !today || Boolean(viewing);
  if (archiveStatEl) {
    if (!moodEntries.length) archiveStatEl.textContent = '还没有记录';
    else {
      const counts = {};
      for (const entry of moodEntries) counts[entry.weather] = (counts[entry.weather] || 0) + 1;
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      archiveStatEl.textContent = `${moodEntries.length} 场天气 · 最常出现 ${VARIANTS[top[0]].label}`;
    }
  }
}
function renderSheetWeather() {
  if (!sheetWeatherEl) return;
  sheetWeatherEl.innerHTML = '';
  for (const key of WEATHER_IDS) {
    const variant = VARIANTS[key];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mood-weather' + (state.weather === key ? ' is-active' : '');
    btn.textContent = variant.label;
    btn.addEventListener('click', () => {
      // T3: a hand-picked weather preset marks hand-ownership of the weather dimension.
      userWeatherPick = key;
      if (state.weather !== key) setWeather(key);
      renderSheetWeather();
      renderMoodControls();
    });
    sheetWeatherEl.appendChild(btn);
  }
}
function renderMoodControls() {
  if (!moodControlsEl) return;
  moodControlsEl.innerHTML = '';
  for (const control of WEATHER_CONTROLS[state.weather] || []) {
    const row = document.createElement('div');
    row.className = 'mood-control-row';
    const head = document.createElement('div');
    head.className = 'mood-control-head';
    const label = document.createElement('span');
    label.textContent = control.label;
    const value = document.createElement('span');
    const current = weatherValues[state.weather][control.id];
    value.textContent = `${Math.round(current * 100)}%`;
    head.append(label, value);
    const input = document.createElement('input');
    input.type = 'range';
    input.className = 'mood-slider';
    input.min = '0';
    input.max = '1';
    input.step = '0.01';
    input.value = String(current);
    input.dataset.weatherControl = control.id;
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      weatherValues[state.weather][control.id] = v;
      // T3: a hand-dragged weather slider marks hand-ownership of the weather dimension.
      userWeatherPick = state.weather;
      value.textContent = `${Math.round(v * 100)}%`;
      syncWeatherControlInputs(control.id, v);
      applyWeatherControls();
    });
    row.append(head, input);
    moodControlsEl.appendChild(row);
  }
}
const MOOD_TAGS = ['疲惫', '想安静', '想被看见', '开心', '迷茫', '松了一口气'];
function renderMoodTags(selected = []) {
  if (!moodTagsEl) return;
  moodTagsEl.innerHTML = '';
  for (const tag of MOOD_TAGS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mood-tag' + (selected.includes(tag) ? ' is-active' : '');
    btn.textContent = `#${tag}`;
    btn.addEventListener('click', () => btn.classList.toggle('is-active'));
    moodTagsEl.appendChild(btn);
  }
}
function renderEmotionChips() {
  if (!emotionChipsEl) return;
  emotionChipsEl.innerHTML = '';
  for (const emotion of EMOTION_LIST) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'emotion-chip' + (selectedEmotion === emotion ? ' is-active' : '');
    btn.textContent = emotion;
    btn.addEventListener('click', () => {
      selectedEmotion = selectedEmotion === emotion ? '' : emotion;
      bumpDraft();
      renderEmotionChips();
      scheduleAutoAnalyze();
    });
    emotionChipsEl.appendChild(btn);
  }
}
function sceneForMood(ai, text = '') {
  const source = `${text} ${(ai?.context || []).join(' ')} ${ai?.primary || ''}`;
  if (/工作|老板|同事|加班|项目|学习|考试|论文|累|疲惫|重复|消耗/.test(source)) return 'tundra';
  if (/关系|朋友|家人|父母|喜欢|爱|陪伴|拥抱|温柔/.test(source)) return 'canopy';
  if (/海|浪|远方|边界|告别|离开|辽阔/.test(source)) return 'cliff';
  if (/自由|空|风|沙漠|旅行|出发|开阔/.test(source)) return 'dune';
  return 'cloud';
}
function renderAIResult(ai, applyWeather = true) {
  if (!aiResultEl || !ai) return;
  aiResultEl.innerHTML = '';
  aiResultEl.hidden = false;
  aiResultEl.classList.toggle('is-crisis', Boolean(ai.crisis));
  if (ai.crisis) {
    aiResultEl.innerHTML = '<strong>我很担心你。</strong><br>你不需要一个人扛。可以联系信任的人，或当地的支持热线。<div class="ai-context">这次不会生成天气卡片。</div>';
    if (sheetSave) sheetSave.disabled = true;
    return;
  }
  if (sheetSave) sheetSave.disabled = false;
  const primary = document.createElement('div');
  const secondary = ai.secondary && ai.secondary.length ? ` / ${ai.secondary.join(' / ')}` : '';
  const prefix = ai.confidence < 0.6 ? '可能是' : '我听到的是';
  const strong = document.createElement('strong');
  strong.textContent = `${ai.primary}${secondary}`;
  primary.append(`${prefix}：`, strong, ` · 强度 ${ai.intensity}/5`);
  aiResultEl.appendChild(primary);
  if (ai.context && ai.context.length) {
    const context = document.createElement('div');
    context.className = 'ai-context';
    context.textContent = ai.context.join(' · ');
    aiResultEl.appendChild(context);
  }
  if (applyWeather) {
    const weather = weatherForMood(ai.primary);
    // T3: a hand-picked weather (preset/slider) owns the weather dimension.
    if (!weatherPickActive()) {
      const t = Math.max(0, Math.min(1, (ai.intensity - 1) / 4));
      const arousal = Math.max(0, Math.min(1, Number(ai.arousal) || 0.3));
      const values = weatherValues[weather];
      const assign = (id, value) => { values[id] = Math.max(0, Math.min(1, value)); };
      if (weather === 'classic') {
        assign('sun', 0.58 + t * 0.36);
        assign('haze', 0.22 + (1 - t) * 0.25);
      } else if (weather === 'cloudy') {
        assign('cloud', 0.38 + t * 0.52);
        assign('soft', 0.4 + (1 - t) * 0.25);
      } else if (weather === 'overcast') {
        assign('gloom', 0.42 + t * 0.5);
        assign('haze', 0.3 + (1 - t) * 0.22);
      } else if (weather === 'rain') {
        assign('rain', 0.3 + t * 0.65);
        assign('wet', 0.32 + t * 0.58);
        assign('wind', 0.18 + arousal * 0.42);
        assign('mist', 0.2 + (1 - t) * 0.2);
      } else if (weather === 'storm') {
        assign('rain', 0.45 + t * 0.5);
        assign('wind', 0.35 + arousal * 0.45);
        assign('lightning', 0.25 + t * 0.7);
        assign('thunder', 0.3 + t * 0.6);
      } else if (weather === 'fog') {
        assign('density', 0.38 + t * 0.55);
        assign('height', 0.38 + t * 0.35);
        assign('drift', 0.2 + arousal * 0.4);
      } else if (weather === 'snow') {
        assign('snow', 0.32 + t * 0.65);
        assign('accum', 0.32 + t * 0.62);
        assign('wind', 0.16 + arousal * 0.35);
      } else if (weather === 'wind') {
        assign('wind', 0.42 + t * 0.55);
        assign('gust', 0.32 + arousal * 0.5);
      }
      const mapping = document.createElement('div');
      mapping.className = 'ai-context';
      mapping.textContent = `→ ${VARIANTS[weather].label} · ${Math.round((values[WEATHER_CONTROLS[weather][0].id] || 0) * 100)}%`;
      aiResultEl.appendChild(mapping);
      if (state.weather !== weather) setWeather(weather);
      else {
        renderSheetWeather();
        renderMoodControls();
        applyWeatherControls();
      }
      renderWeatherControls();
    }
    // T4: a successful remote result carries the model's sceneId — never re-guessed by regex.
    // Local / local-fallback uses sceneForMood on the negation-aware text.
    const routingText = typeof ai.sceneText === 'string' ? ai.sceneText : (moodTextEl ? moodTextEl.value : '');
    const suggestedScene = (ai.source === 'remote' && ai.sceneId)
      ? ai.sceneId
      : sceneForMood(ai, routingText);
    // T3: a hand-picked scene still wins over the model.
    if (!scenePickActive() && suggestedScene && suggestedScene !== state.scene) switchScene(suggestedScene);
    // T3/T4: never claim a locked dimension; speak in user language.
    if (!scenePickActive()) {
      const match = document.createElement('div');
      match.className = 'ai-match';
      const matchName = document.createElement('b');
      matchName.textContent = `${SCENES[suggestedScene || state.scene]?.label || '云台'}`;
      match.append('建议去：', matchName, Object.assign(document.createElement('span'), { textContent: '保存记录即确认' }));
      aiResultEl.appendChild(match);
    }
  }
}
// T3: draft-version bump — any text/emotion change invalidates the old analysis result.
function bumpDraft() {
  draftSeq += 1;
  currentAI = null;
  aiBinding = null;
  if (autoAnalyzeTimer) { clearTimeout(autoAnalyzeTimer); autoAnalyzeTimer = null; }
  if (analyzeController) {
    try { analyzeController.abort(); } catch (e) {}
    analyzeController = null;
  }
  if (aiResultEl) {
    aiResultEl.hidden = true;
    aiResultEl.innerHTML = '';
    aiResultEl.classList.remove('is-crisis');
  }
  if (aiStatusEl) aiStatusEl.textContent = '';
  if (sheetSave) sheetSave.disabled = false;
  if (aiAnalyzeBtn) aiAnalyzeBtn.disabled = !(moodTextEl && moodTextEl.value.trim()) && !selectedEmotion;
}
function invalidateInFlightAnalysis() {
  if (autoAnalyzeTimer) { clearTimeout(autoAnalyzeTimer); autoAnalyzeTimer = null; }
  if (analyzeController) {
    try { analyzeController.abort(); } catch (e) {}
    analyzeController = null;
  }
}
function scheduleAutoAnalyze() {
  if (!sheetOpen) return;
  if (autoAnalyzeTimer) clearTimeout(autoAnalyzeTimer);
  const text = moodTextEl ? moodTextEl.value.trim() : '';
  if (!text && !selectedEmotion) return;
  if (text.length < 8 && !selectedEmotion) return;
  autoAnalyzeTimer = setTimeout(() => {
    autoAnalyzeTimer = null;
    // T3: a newer draft version may start even while an older request is in flight.
    if (sheetOpen) analyzeMood();
  }, 700);
}
async function analyzeMood() {
  const text = moodTextEl ? moodTextEl.value.trim() : '';
  const emotion = selectedEmotion;
  if (!text && !emotion) {
    showToast('写一句，或者选一个情绪');
    return;
  }
  const epoch = sheetEpoch;
  const seq = draftSeq;
  const token = ++requestToken;
  if (analyzeController) {
    try { analyzeController.abort(); } catch (e) {}
    analyzeController = null;
  }
  const controller = new AbortController();
  analyzeController = controller;
  if (aiAnalyzeBtn) { aiAnalyzeBtn.disabled = true; aiAnalyzeBtn.textContent = '我在听…'; }
  if (aiStatusEl) aiStatusEl.textContent = '先不急着解释';
  if (aiResultEl) aiResultEl.hidden = true;
  let result = null;
  try {
    result = await interpretMood({ text, selectedEmotion: emotion, signal: controller.signal });
  } catch (e) {
    result = null;
  }
  const stale = !analysisTokenValid({ epoch, seq, token }, { epoch: sheetEpoch, seq: draftSeq, token: requestToken });
  if (analyzeController === controller) analyzeController = null;
  if (stale) return;
  if (aiAnalyzeBtn) {
    aiAnalyzeBtn.disabled = !text && !emotion;
    aiAnalyzeBtn.textContent = '看看我的天气';
  }
  if (!result || result.source === 'aborted') return;
  currentAI = result;
  aiBinding = { text, emotion };
  if (aiStatusEl) {
    // T4: result/status copy carries no model or vendor names.
    if (result.source === 'remote') {
      aiStatusEl.textContent = '';
    } else if (result.source === 'local-fallback') {
      aiStatusEl.textContent = '网络未成功 · 本地初判';
    } else {
      aiStatusEl.textContent = '本地初判';
    }
  }
  renderAIResult(result, true);
}

function updateAIPrivacyNote() {
  if (!aiPrivacyEl) return;
  const mode = getAIMode();
  aiPrivacyEl.textContent = mode === 'local'
    ? '本地分析 · 文字不会离开浏览器'
    : mode === 'proxy'
      ? '通过代理分析 · 关闭标签页后清除密钥'
      : '云端分析 · 当次文字会发送给 DeepSeek · Key 只存本机';
}
function backupBytesToBase64(bytes) {
  let binary = '';
  for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function backupBase64ToBytes(value) {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}
function downloadBackupFile(name, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
async function deriveBackupKey(passphrase, salt) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}
async function exportBackup({ encrypted = true } = {}) {
  const snapshot = currentSnapshot();
  const base = `weather-station-backup-${new Date().toISOString().slice(0, 10)}`;
  if (!encrypted) {
    if (!window.confirm('明文备份包含日记原文，请确认只在安全位置保存。继续导出？')) return;
    downloadBackupFile(`${base}-plain.json`, JSON.stringify({
      format: 'weather-station-backup', version: 1, encrypted: false, data: snapshot,
    }, null, 2));
    if (backupStatus) backupStatus.textContent = '已导出明文备份 · 请妥善保管';
    return;
  }
  const passphrase = window.prompt('设置备份口令（至少 4 位，导入时需要）：');
  if (!passphrase || passphrase.length < 4) {
    if (backupStatus) backupStatus.textContent = '已取消：口令至少 4 位';
    return;
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveBackupKey(passphrase, salt);
  const encryptedData = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(JSON.stringify(snapshot))
  );
  const envelope = {
    format: 'weather-station-backup',
    version: 1,
    encrypted: true,
    kdf: 'PBKDF2-SHA256',
    iterations: 150000,
    salt: backupBytesToBase64(salt),
    iv: backupBytesToBase64(iv),
    data: backupBytesToBase64(encryptedData),
  };
  downloadBackupFile(`${base}-encrypted.json`, JSON.stringify(envelope, null, 2));
  if (backupStatus) backupStatus.textContent = '已导出加密备份 · 导入时需要同一口令';
  localStorage.setItem('weather-station.last-backup.v1', String(Date.now()));
}
async function readBackupFile(file) {
  const text = await file.text();
  const envelope = JSON.parse(text);
  if (!envelope || envelope.format !== 'weather-station-backup' || envelope.version !== 1) {
    throw new Error('不是有效的天气台备份');
  }
  let data = envelope.data;
  if (envelope.encrypted) {
    const passphrase = window.prompt('请输入备份口令：');
    if (!passphrase) throw new Error('已取消');
    const key = await deriveBackupKey(passphrase, backupBase64ToBytes(envelope.salt));
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: backupBase64ToBytes(envelope.iv) },
      key,
      backupBase64ToBytes(envelope.data)
    );
    data = JSON.parse(new TextDecoder().decode(decrypted));
  }
  if (!data || !Array.isArray(data.entries)) throw new Error('备份缺少日记数据');
  if (data.entries.length > 2000) throw new Error('日记数量超过上限');
  if (data.entries.some((entry) => !entry || typeof entry.id !== 'string' || typeof entry.date !== 'string')) {
    throw new Error('日记数据结构无效');
  }
  return data;
}
async function importBackup(file) {
  try {
    const data = await readBackupFile(file);
    const entryCount = data.entries.length;
    const cardCount = data.cards && typeof data.cards === 'object' ? Object.keys(data.cards).length : 0;
    if (!window.confirm(`将覆盖当前本地数据。\n备份包含：${entryCount} 条日记、${cardCount} 张卡牌。\n继续导入？`)) return;
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(data.entries));
    localStorage.setItem(STORAGE_KEYS.cards, JSON.stringify(data.cards || {}));
    localStorage.setItem(STORAGE_KEYS.modules, JSON.stringify(data.modules || {}));
    localStorage.setItem(STORAGE_KEYS.usage, JSON.stringify(data.usage || []));
    if (backupStatus) backupStatus.textContent = `已导入 ${entryCount} 条日记，正在重新加载…`;
    await persistSnapshot();
    setTimeout(() => location.reload(), 350);
  } catch (error) {
    if (backupStatus) backupStatus.textContent = `导入失败：${error.message || '文件无效'}`;
  }
}

function setupInstallUI() {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (isStandalone) {
    if (installAppBtn) installAppBtn.hidden = true;
    if (installHelp) installHelp.hidden = true;
    if (storageStatus) storageStatus.textContent = '已作为应用运行';
    return;
  }
  if (isIOS && installHelp) installHelp.hidden = false;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (installAppBtn) installAppBtn.hidden = false;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (installAppBtn) installAppBtn.hidden = true;
    if (installHelp) installHelp.hidden = true;
    if (storageStatus) storageStatus.textContent = '已安装到设备';
  });
  requestPersistentStorage().then((status) => {
    if (!storageStatus) return;
    storageStatus.textContent = status === 'persisted' || status === 'granted'
      ? '本地存储已持久化'
      : '浏览器可能清理本地数据，请定期备份';
  }).catch(() => {});
}
function renderUsage() {
  if (!usageSummary) return;
  const month = new Date().toISOString().slice(0, 7);
  const monthEvents = usageEvents.filter((event) => new Date(event.at).toISOString().slice(0, 7) === month);
  const count = (type) => monthEvents.filter((event) => event.type === type).length;
  const saved = count('entry_saved');
  const unlocked = count('card_unlocked');
  const exported = count('card_exported') + count('report_exported');
  const labels = {
    app_open: '打开天气台', entry_saved: '记录了一条', card_unlocked: '解锁一张卡',
    card_exported: '导出一张签牌', report_opened: '打开报告', report_exported: '导出报告', entry_deleted: '删除一条记录',
  };
  const recent = usageEvents.slice(0, 6).map((event) => {
    const time = new Date(event.at).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    return `<div class="usage-event"><span>${escapeHtml(time)}</span><b>${labels[event.type] || event.type}</b></div>`;
  }).join('');
  usageSummary.innerHTML = `本月<br>打开 ${count('app_open')} 次 · 记录 ${saved} 条<br>解锁 ${unlocked} 张卡 · 导出 ${exported} 次${recent ? `<div class="usage-recent">${recent}</div>` : ''}`;
}
function showOverlay() {
  if (!overlayEl) return;
  clearTimeout(overlayHideTimer);
  overlayEl.hidden = false;
}
function scheduleOverlayHide() {
  if (!overlayEl) return;
  clearTimeout(overlayHideTimer);
  overlayHideTimer = setTimeout(() => { overlayEl.hidden = true; }, 240);
}
function fillSettingsFields() {
  const cfg = getAIConfig();
  if (aiModelInput) aiModelInput.value = cfg.model || 'deepseek-chat';
  if (aiKeyInput) aiKeyInput.value = cfg.apiKey || '';
}
async function renderOfflineCachePanel() {
  if (!offlineCacheStatus) return;
  try {
    const [fullCache, thumbCache, artCache] = await Promise.all([
      caches.open(FULL_ART_CACHE),
      caches.open(OFFLINE_THUMB_CACHE),
      caches.open(ART_CACHE_NAME),
    ]);
    const [fullKeys, thumbKeys, artKeys] = await Promise.all([
      fullCache.keys(), thumbCache.keys(), artCache.keys(),
    ]);
    const fullCount = fullKeys.length;
    const thumbCount = thumbKeys.length;
    const artCount = artKeys.length;
    let usedMB = '';
    try {
      const estimate = await navigator.storage?.estimate?.();
      if (estimate?.usage) usedMB = ` · 本机缓存 ${(estimate.usage / 1048576).toFixed(0)}MB`;
    } catch (error) {}
    if (offlineCacheSize) offlineCacheSize.textContent = `${fullCount} / ${CARD_TOTAL}${usedMB}`;
    const counts = `缩略图 ${thumbCount}/160 · 最近全图 ${artCount}/80`;
    if (fullDownloadInProgress) {
      offlineCacheStatus.textContent = `正在下载完整卡册 · ${fullCount}/${CARD_TOTAL} · ${counts}`;
      if (offlineDownloadBtn) offlineDownloadBtn.textContent = '取消下载';
    } else if (fullCount >= CARD_TOTAL) {
      offlineCacheStatus.textContent = `完整离线卡册已就绪 · ${counts} · 完整 160/160`;
      if (offlineDownloadBtn) offlineDownloadBtn.textContent = '已完整缓存';
    } else if (fullCount > 0) {
      offlineCacheStatus.textContent = `完整卡册 ${fullCount}/160 · ${counts}`;
      if (offlineDownloadBtn) offlineDownloadBtn.textContent = '继续下载';
    } else {
      offlineCacheStatus.textContent = `${counts} · 完整卡册未下载`;
      if (offlineDownloadBtn) offlineDownloadBtn.textContent = '下载完整卡册';
    }
    if (offlineDownloadBtn) offlineDownloadBtn.disabled = fullDownloadInProgress || fullCount >= CARD_TOTAL;
    if (offlineClearBtn) offlineClearBtn.disabled = fullDownloadInProgress || fullCount === 0;
  } catch (error) {
    offlineCacheStatus.textContent = '离线缓存检查失败';
  }
}

async function downloadFullOfflineDeck() {
  if (fullDownloadInProgress) {
    fullDownloadAbort = true;
    return;
  }
  if (!navigator.onLine) {
    showToast('离线状态无法下载完整卡册');
    return;
  }
  if (!window.confirm('完整离线卡册约 92.3MB（160 张全图），下载会占用本机缓存。继续？')) return;
  fullDownloadInProgress = true;
  fullDownloadAbort = false;
  if (offlineDownloadBtn) {
    offlineDownloadBtn.disabled = false;
    offlineDownloadBtn.textContent = '取消下载';
  }
  if (offlineClearBtn) offlineClearBtn.disabled = true;
  try {
    const cache = await caches.open(FULL_ART_CACHE);
    const cards = CARD_CATALOG.filter((card) => card.image);
    let completed = (await cache.keys()).length;
    for (let index = 0; index < cards.length; index += 2) {
      if (fullDownloadAbort) break;
      if (!navigator.onLine) {
        showToast('网络已断开 · 下载已暂停');
        break;
      }
      await Promise.allSettled(cards.slice(index, index + 2).map(async (card) => {
        const request = new Request(card.image);
        if (await cache.match(request)) return;
        const response = await fetch(card.image, {
          cache: 'no-store',
          headers: { 'X-Offline-Warm': '1' },
        });
        if (response.ok) await cache.put(request, response);
      }));
      completed = (await cache.keys()).length;
      if (offlineCacheSize) offlineCacheSize.textContent = `${completed} / ${CARD_TOTAL}`;
      if (offlineCacheStatus) offlineCacheStatus.textContent = `正在下载完整卡册 · ${completed}/${CARD_TOTAL}`;
    }
    completed = (await cache.keys()).length;
    if (completed >= CARD_TOTAL) showToast('完整离线卡册已就绪 · 160/160');
    else if (fullDownloadAbort) showToast(`下载已暂停 · ${completed}/${CARD_TOTAL}`);
  } catch (error) {
    showToast('完整卡册下载中断 · 请检查存储空间');
  } finally {
    fullDownloadInProgress = false;
    fullDownloadAbort = false;
    await renderOfflineCachePanel();
  }
}

// ---------- T6A: unified modal stack (aria/inert sync + focus trap + top-only close) ----------
const MODAL_ORDER = ['mood-sheet', 'archive-drawer', 'settings-drawer', 'entry-detail', 'card-detail', 'signed-card-modal'];
const BACKGROUND_ROOTS = ['#app', '.hud', '#archive-entry', '#record-dock', '#home-entries', '.home-panel'];
const modalStack = [];
const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function modalById(id) {
  return typeof id === 'string' ? document.getElementById(id) : id;
}
function isElementFocusable(el) {
  return Boolean(el) && el.isConnected && !el.hasAttribute('disabled') && el.getClientRects().length > 0
    && !el.closest('[inert]') && el.getAttribute('aria-hidden') !== 'true';
}
function focusablesIn(root) {
  if (!root) return [];
  return [...root.querySelectorAll(FOCUSABLE_SELECTOR)].filter(isElementFocusable);
}
function focusFallback() {
  return [
    document.querySelector('#record-btn'),
    document.querySelector('#archive-entry'),
    document.querySelector('#home-entries .home-entry-btn'),
    document.querySelector('#settings-btn'),
  ].find(isElementFocusable) || document.body;
}
function setPanelInert(panel, inert) {
  if (!panel) return;
  panel.inert = inert;
  panel.toggleAttribute('inert', inert);
  panel.setAttribute('aria-hidden', inert ? 'true' : 'false');
}
function syncModalChrome() {
  const top = modalStack[modalStack.length - 1];
  for (const frame of modalStack) {
    setPanelInert(frame.el, frame !== top);
  }
  for (const id of MODAL_ORDER) {
    const el = modalById(id);
    if (el && !modalStack.some((frame) => frame.el === el)) setPanelInert(el, true);
  }
  const anyOpen = modalStack.length > 0;
  for (const sel of BACKGROUND_ROOTS) {
    document.querySelectorAll(sel).forEach((el) => {
      el.inert = anyOpen;
      el.toggleAttribute('inert', anyOpen);
    });
  }
  document.body.classList.toggle('modal-open', modalStack.some((frame) => ['mood-sheet', 'archive-drawer', 'settings-drawer'].includes(frame.id)));
}
function prepareFocusLanding() {
  // Re-enable whatever will receive focus BEFORE we move focus there.
  const newTop = modalStack[modalStack.length - 1];
  if (newTop) {
    setPanelInert(newTop.el, false);
    return;
  }
  for (const sel of BACKGROUND_ROOTS) {
    document.querySelectorAll(sel).forEach((el) => {
      el.inert = false;
      el.removeAttribute('inert');
    });
  }
}
function openModalLayer(id, { opener = null, initialFocus = null, focusDelay = 80 } = {}) {
  const el = modalById(id);
  if (!el) return null;
  const existing = modalStack.find((frame) => frame.el === el);
  if (existing) return existing;
  const frame = {
    id: typeof id === 'string' ? id : el.id,
    el,
    opener: opener && opener.isConnected ? opener : document.activeElement,
    initialFocus,
  };
  modalStack.push(frame);
  syncModalChrome();
  setTimeout(() => {
    if (!modalStack.includes(frame)) return;
    const target = (typeof initialFocus === 'function' ? initialFocus(el) : (initialFocus ? el.querySelector(initialFocus) : null))
      || focusablesIn(el)[0]
      || el;
    if (target === el && !el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    if (target && typeof target.focus === 'function') target.focus();
  }, focusDelay);
  return frame;
}
function closeModalLayer(id, { restoreFocus = true, keepClass = false } = {}) {
  const el = modalById(id);
  const index = modalStack.findIndex((frame) => frame.el === el);
  if (index === -1) return null;
  const [frame] = modalStack.splice(index, 1);
  const newTop = modalStack[modalStack.length - 1];
  // Re-enable the landing zone first (Chrome: never park focus inside a node that is
  // about to be aria-hidden, and never leave focus on a still-inert background).
  prepareFocusLanding();
  if (restoreFocus) {
    const opener = frame.opener;
    let target = null;
    if (newTop) {
      target = (opener && newTop.el.contains(opener) && isElementFocusable(opener)) ? opener
        : (focusablesIn(newTop.el)[0] || newTop.el);
    } else {
      target = (opener && isElementFocusable(opener)) ? opener : focusFallback();
    }
    if (target === frame.el) target = focusFallback();
    if (target && typeof target.focus === 'function') {
      if (target === newTop?.el && !target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus();
    }
  }
  if (!keepClass) frame.el.classList.remove('is-open');
  syncModalChrome();
  return frame;
}
function topModalId() {
  return modalStack.length ? modalStack[modalStack.length - 1].id : null;
}
function closeTopModal() {
  switch (topModalId()) {
    case 'signed-card-modal': hideSignedCard(); return true;
    case 'entry-detail': closeEntryDetail(); return true;
    case 'card-detail': closeCardDetail(); return true;
    case 'mood-sheet': closeMoodSheet(); return true;
    case 'archive-drawer': closeArchive(); return true;
    case 'settings-drawer': closeSettings(); return true;
    default: return false;
  }
}
function trapModalFocus(event) {
  if (event.key !== 'Tab' || modalStack.length === 0) return;
  const top = modalStack[modalStack.length - 1].el;
  const items = focusablesIn(top);
  if (!items.length) {
    event.preventDefault();
    if (top && typeof top.focus === 'function') {
      if (!top.hasAttribute('tabindex')) top.setAttribute('tabindex', '-1');
      top.focus();
    }
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!top.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
    return;
  }
  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
document.addEventListener('keydown', trapModalFocus, true);

async function openSettings() {
  if (!settingsDrawer) return;
  await hydrateAIConfig();
  if (sheetOpen) closeMoodSheet();
  if (archiveOpen) closeArchive();
  fillSettingsFields();
  updateAIPrivacyNote();
  renderUsage();
  renderOfflineCachePanel();
  if (settingsStatusEl) settingsStatusEl.textContent = '';
  showOverlay();
  overlayEl.classList.add('is-open');
  openModalLayer('settings-drawer', { opener: settingsBtn, initialFocus: '#ai-key-input' });
  settingsDrawer.classList.add('is-open');
  settingsOpen = true;
}
function closeSettings() {
  if (!settingsOpen) return;
  settingsOpen = false;
  closeModalLayer('settings-drawer');
  overlayEl.classList.remove('is-open');
  if (aiKeyInput) aiKeyInput.value = '';
  scheduleOverlayHide();
}
function readSettingsFields() {
  return {
    model: aiModelInput ? aiModelInput.value : 'deepseek-chat',
    apiKey: aiKeyInput ? aiKeyInput.value.trim() : '',
  };
}

// T3: a hand-pick only holds while the live value still equals the picked value.
// Programmatic switches (entry restore / preview / returnToToday) leave the pick dormant
// instead of clearing it, so the same hand-picked view keeps its manual intent.
function scenePickActive() {
  return Boolean(userScenePick) && state.scene === userScenePick;
}
function weatherPickActive() {
  return Boolean(userWeatherPick) && state.weather === userWeatherPick;
}
function captureLiveView() {
  return {
    sceneId: activeSceneId,
    weather: state.weather,
    timeMinutes: timeState.minutes,
    timeMode: timeState.mode,
    timePhase: timeState.phase,
    controls: JSON.parse(JSON.stringify(weatherValues)),
  };
}
function restoreLiveView(pre) {
  if (!pre) return;
  for (const key of Object.keys(weatherValues)) {
    if (pre.controls && pre.controls[key]) weatherValues[key] = { ...pre.controls[key] };
  }
  applyStartupView({
    sceneId: pre.sceneId,
    weather: pre.weather,
    timeMinutes: pre.timeMinutes,
    timeMode: pre.timeMode,
    controls: pre.controls?.[pre.weather] || {},
  });
}
function openMoodSheet(entry = null, options = {}) {
  if (!moodSheet) return;
  closeHomePanels();
  if (!sheetOpen) preSheetView = captureLiveView();
  // T3: a new sheet/record opens a fresh draft version; late results from older drafts are void.
  sheetEpoch += 1;
  draftSeq += 1;
  invalidateInFlightAnalysis();
  editingMoodId = entry ? entry.id : null;
  editOriginal = null;
  viewingMoodId = null;
  currentEntryDate = entry?.date || options.date || localDateKey();
  const todayKey = localDateKey();
  if (moodDateInput) {
    moodDateInput.value = currentEntryDate;
    moodDateInput.max = todayKey;
  }
  if (entry) {
    // T2: restore the record as a working draft — scene, weather, time and controls.
    const defaults = {};
    for (const control of WEATHER_CONTROLS[entry.weather] || []) defaults[control.id] = control.value;
    weatherValues[entry.weather] = { ...defaults, ...(entry.controls || {}) };
    editOriginal = {
      sceneId: SCENES[entry.sceneId] ? entry.sceneId : 'cloud',
      weather: VARIANTS[entry.weather] ? entry.weather : 'classic',
      timeMinutes: Number.isFinite(Number(entry.timeMinutes)) ? Number(entry.timeMinutes) : 720,
      timeMode: entry.timeMode === 'manual' ? 'manual' : 'auto',
      timePhase: TIME_PHASES[entry.timePhase] ? entry.timePhase : timePhaseFor(Number(entry.timeMinutes) || 720),
      controls: entry.controls && typeof entry.controls === 'object' ? { ...entry.controls } : {},
      cardId: entry.cardId,
      cardTheme: entry.cardTheme ? { ...entry.cardTheme } : entry.cardTheme,
      signatureQuote: entry.signatureQuote,
      workControls: { ...weatherValues[entry.weather] },
    };
    if (editOriginal.sceneId !== activeSceneId) switchScene(editOriginal.sceneId, { instant: true });
    if (state.weather !== editOriginal.weather) setWeather(editOriginal.weather, { instant: true, syncUrl: false });
    applyWeatherControls();
    setTimeMinutes(editOriginal.timeMinutes, editOriginal.timeMode);
  }
  if (moodTextEl) moodTextEl.value = entry ? entry.text || '' : '';
  if (moodNoteEl) moodNoteEl.value = entry ? entry.note || '' : '';
  selectedEmotion = entry ? entry.selectedEmotion || '' : '';
  // T3: entry.ai is only a baseline bound to the record's original text/emotion.
  currentAI = entry ? entry.ai || null : null;
  aiBinding = currentAI && entry ? { text: entry.text || '', emotion: entry.selectedEmotion || '' } : null;
  renderEmotionChips();
  updateAIPrivacyNote();
  if (aiStatusEl) aiStatusEl.textContent = '';
  if (aiResultEl) { aiResultEl.hidden = true; aiResultEl.innerHTML = ''; aiResultEl.classList.remove('is-crisis'); }
  if (sheetSave) { sheetSave.disabled = false; sheetSave.textContent = '存入天气台'; }
  if (aiAnalyzeBtn) aiAnalyzeBtn.disabled = false;
  renderSheetWeather();
  renderMoodControls();
  renderMoodTags(entry ? entry.tags || [] : []);
  if (currentAI) renderAIResult(currentAI, false);
  showOverlay();
  overlayEl.classList.add('is-open');
  openModalLayer('mood-sheet', {
    opener: options.opener || recordBtn,
    initialFocus: '#sheet-close',
    focusDelay: 320,
  });
  moodSheet.classList.add('is-open');
  sheetOpen = true;
  updateProductUI();
}
function closeMoodSheet({ restore = true } = {}) {
  if (!sheetOpen) return;
  sheetOpen = false;
  // T3: closing (saved or not) voids any in-flight analysis for this sheet.
  sheetEpoch += 1;
  invalidateInFlightAnalysis();
  currentAI = null;
  aiBinding = null;
  // T2: any unsaved exit (cancel/close/overlay/Esc) rolls the live view back to pre-open.
  // A successful save calls this with { restore: false }.
  if (restore) restoreLiveView(preSheetView);
  preSheetView = null;
  editOriginal = null;
  editingMoodId = null;
  closeModalLayer('mood-sheet');
  overlayEl.classList.remove('is-open');
  scheduleOverlayHide();
}
function captureCardTheme() {
  const root = getComputedStyle(document.documentElement);
  const look = TIME_LOOKS[state.scene]?.[timeState.phase] || TIME_LOOKS.cloud[timeState.phase];
  const read = (name, fallback) => (root.getPropertyValue(name).trim() || fallback);
  return {
    bgTop: read('--bg-top', TIME_SCRIPT[timeState.phase].top),
    bgMid: read('--bg-mid', TIME_SCRIPT[timeState.phase].mid),
    bgBottom: read('--bg-bottom', TIME_SCRIPT[timeState.phase].bottom),
    glow: read('--glow', TIME_SCRIPT[timeState.phase].glow),
    accent: look.left || '#c99564',
    timePhase: timeState.phase,
    weather: state.weather,
    sceneId: state.scene,
  };
}
function cardThemeFor(entry) {
  if (entry?.cardTheme) return entry.cardTheme;
  const phase = entry?.timePhase || timePhaseFor(Number.isFinite(entry?.timeMinutes) ? entry.timeMinutes : 720);
  const script = TIME_SCRIPT[phase] || TIME_SCRIPT.day;
  const wash = WEATHER_WASH[entry?.weather] || WEATHER_WASH.classic;
  const tint = (hex) => washColor(hex, wash.tint, wash.amount, wash.darken, wash.lighten);
  return {
    bgTop: tint(script.top),
    bgMid: tint(script.mid),
    bgBottom: tint(script.bottom),
    glow: tint(script.glow),
    accent: (TIME_LOOKS[entry?.sceneId]?.[phase] || TIME_LOOKS.cloud[phase]).left || script.faceLeft,
    timePhase: phase,
    weather: entry?.weather || 'classic',
    sceneId: entry?.sceneId || 'cloud',
  };
}
function cardEvidence(entry) {
  const scene = entry.sceneId || 'cloud';
  const weather = entry.weather || 'classic';
  const sets = {
    cloud: {
      default: ['石阶还带着光', '风从塔顶经过', '云层压得很低'],
      rain: ['石阶被雨打湿', '门灯还亮着', '水池有细小的涟漪'],
      snow: ['台地积了一层雪', '塔顶的风车很慢', '门洞里有暖光'],
      fog: ['远处的台阶变淡', '云和雾连在一起', '门灯只剩一圈光'],
      wind: ['风从台阶穿过', '风车转得很快', '云被推向一边'],
      storm: ['闪电照亮塔顶', '门灯在风里摇', '石阶被雨打亮'],
    },
    canopy: {
      default: ['树冠把风挡住了', '小屋的窗还亮着', '叶子有细碎的光'],
      rain: ['雨链在滴水', '树叶被雨打得发亮', '窗里有暖光'],
      snow: ['树冠积了一层雪', '草地安静下来', '小屋的灯很暖'],
      fog: ['树干在雾里变淡', '小屋顶若隐若现', '雨链很慢'],
      wind: ['整片树冠在摇', '叶子翻出浅色', '草在伏低'],
      storm: ['树冠被风压低', '雨链在响', '小屋的灯还亮着'],
    },
    dune: {
      default: ['沙纹在移动', '帐篷轻轻响', '营火还没有灭'],
      rain: ['沙面被雨压暗', '水池有了涟漪', '帐篷的布变重'],
      snow: ['沙丘上有一层薄雪', '仙人掌顶着雪', '营火更亮了'],
      fog: ['远处的沙脊消失', '帐篷只剩轮廓', '营火有一圈光'],
      wind: ['风滚草经过', '沙纹在跑', '帐篷被吹得轻轻响'],
      storm: ['沙被风卷起来', '帐篷在响', '营火在风里摇'],
    },
    tundra: {
      default: ['雪落在石屋上', '冻湖很安静', '麝牛在呼吸'],
      rain: ['冻湖有了涟漪', '石屋的墙变深', '地热在冒白气'],
      snow: ['雪原没有声音', '石屋的窗亮着', '雪压低了草'],
      fog: ['石屋只剩轮廓', '远处看不见', '风铃很轻'],
      wind: ['草浪在动', '风铃在响', '雪被吹成细线'],
      storm: ['雪被风卷起来', '石屋的灯很暖', '远处的鸟不见了'],
    },
    cliff: {
      default: ['海面有金色反光', '灯塔刚亮起来', '小船还在轻轻摇'],
      rain: ['海面被雨打亮', '灯塔的光更明显', '沙地湿了'],
      snow: ['沙滩上有一层雪', '棕榈叶托着雪', '灯塔的灯很暖'],
      fog: ['海平线消失了', '灯塔只剩一圈光', '船在雾里摇'],
      wind: ['棕榈叶在响', '浪一层层推上来', '小船晃得厉害'],
      storm: ['浪打在礁石上', '灯塔扫过雨幕', '螃蟹躲进沙洞'],
    },
  };
  const fallback = sets[scene] || sets.cloud;
  const key = ['rain','snow','fog','wind','storm'].includes(weather) ? weather : 'default';
  return (fallback[key] || fallback.default).slice(0, 3);
}
function cardReading(entry) {
  if (entry.ai && Array.isArray(entry.ai.context) && entry.ai.context.length) {
    return '天气读到：' + entry.ai.context.slice(0, 2).join(' · ');
  }
  if (entry.ai && entry.ai.primary) {
    return `天气读到：${entry.ai.primary} · 强度 ${entry.ai.intensity || 3}/5`;
  }
  return `天气读到：${VARIANTS[entry.weather]?.label || '今天'} · 强度 ${Math.round(moodPrimaryValue(entry) / 20)}/5`;
}
function tomorrowLineFor(entry) {
  const lines = {
    cloud: '明天，再把窗打开一点。',
    canopy: '明天，慢一点也没关系。',
    dune: '明天，风会换一个方向。',
    tundra: '明天，冷一点也可以。',
    cliff: '明天，海还会在这里。',
  };
  return lines[entry.sceneId] || '明天，再来看一次天气。';
}

function hideSignedCard() {
  if (!signedCardModal) return;
  closeModalLayer('signed-card-modal');
}
async function showSignedCard(entry) {
  if (!signedCardModal || !signedCardImage) return;
  try {
    if (document.fonts?.ready) await document.fonts.ready;
    await DECOR_READY;
    const cardArt = await loadCardArtForEntry(entry);
    signedCardHighRes = hasHighResolutionArt(cardArt);
    const canvas = drawCardFront(entry, cardArt);
    signedCardDataUrl = canvas.toDataURL('image/png');
    signedCardImage.src = signedCardDataUrl;
    if (signedCardDownload) {
      signedCardDownload.disabled = !signedCardHighRes;
      signedCardDownload.textContent = signedCardHighRes ? '保存签牌' : '联网后保存高清';
    }
    signedCardModal.classList.add('is-open');
    openModalLayer('signed-card-modal', { opener: recordBtn, initialFocus: '#signed-card-close' });
  } catch (error) {
    showToast('签牌生成失败，请重试');
  }
}
function downloadSignedCard() {
  if (!signedCardDataUrl) return;
  if (!signedCardHighRes) {
    showToast('高清卡图未缓存 · 联网后再保存');
    return;
  }
  const a = document.createElement('a');
  a.href = signedCardDataUrl;
  a.download = `天气台_${localDateKey()}_签牌.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
function saveMood() {
  const today = localDateKey();
  const note = moodNoteEl ? moodNoteEl.value.trim() : '';
  const text = moodTextEl ? moodTextEl.value.trim() : '';
  const tags = moodTagsEl ? [...moodTagsEl.querySelectorAll('.mood-tag.is-active')].map((b) => b.textContent.replace(/^#/, '')) : [];
  const date = (moodDateInput?.value || currentEntryDate || today).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    showToast('请选择一个有效日期');
    return false;
  }
  if (date > today) {
    showToast('还不能记录未来');
    return false;
  }
  const controls = { ...weatherValues[state.weather] };
  const existing = editingMoodId ? moodEntries.find((m) => m.id === editingMoodId) : null;
  const wasEditing = Boolean(existing);
  const phase = timeState.phase;
  const entry = existing || {
    id: (crypto.randomUUID && crypto.randomUUID()) || `mood-${Date.now()}`,
    createdAt: Date.now(),
  };
  entry.date = date;
  entry.updatedAt = Date.now();
  // T2: keep the record's identity fields unless the user changed scene/weather/time/controls.
  const identitySame = editIdentityUnchanged(editOriginal, {
    sceneId: state.scene,
    weather: state.weather,
    timeMinutes: timeState.minutes,
    timeMode: timeState.mode,
    controls,
  });
  if (identitySame) {
    entry.sceneId = editOriginal.sceneId;
    entry.weather = editOriginal.weather;
    entry.cardTheme = editOriginal.cardTheme;
    entry.timeMinutes = editOriginal.timeMinutes;
    entry.timeMode = editOriginal.timeMode;
    entry.timePhase = editOriginal.timePhase;
    entry.cardId = editOriginal.cardId;
    entry.controls = { ...editOriginal.controls };
  } else {
    entry.sceneId = state.scene;
    entry.weather = state.weather;
    entry.cardTheme = captureCardTheme();
    entry.timeMinutes = timeState.minutes;
    entry.timeMode = timeState.mode;
    entry.timePhase = phase;
    entry.cardId = cardIdFor({ sceneId: state.scene, weather: state.weather, timePhase: phase });
    entry.controls = controls;
  }
  entry.backfilled = date < today;
  entry.text = text;
  entry.selectedEmotion = selectedEmotion;
  // T3: only an analysis bound to the live text/emotion may be stored; otherwise ai is null.
  entry.ai = (currentAI && bindingMatches(aiBinding, text, selectedEmotion)) ? currentAI : null;
  entry.note = note;
  entry.tags = tags;
  // T6B: the signature quote follows the FINAL saved emotion on every save
  // (fix-up for old/missing quotes included); cancel/close never reaches here.
  const finalQuote = quoteForEntry(entry);
  entry.signatureQuote = finalQuote.text;
  entry.signatureQuoteAuthor = finalQuote.author;
  entry.signatureQuoteSource = finalQuote.source;
  if (!existing) moodEntries.unshift(entry);

  let unlocked = { card: null, isNew: false };
  if (wasEditing) {
    rebuildCardUnlocks();
  } else {
    unlocked = unlockEntryCard(entry);
  }
  moodEntries.sort((a, b) => b.createdAt - a.createdAt);
  if (saveMoods()) {
    // Snapshot only after the record is successfully persisted (T1: refresh restores this view).
    saveCurrentView({
      entryId: entry.id,
      sceneId: entry.sceneId,
      weather: entry.weather,
      timeMinutes: entry.timeMinutes,
      timeMode: entry.timeMode,
      timePhase: entry.timePhase,
      controls: { ...entry.controls },
    });
  }
  logUsage('entry_saved', entry.id);
  editingMoodId = null;
  viewingMoodId = null;
  closeMoodSheet({ restore: false });
  updateProductUI();
  // Keep an open diary in sync when an edit changes its text/emotion.
  if (archiveOpen) renderArchive();
  invalidateReport();
  showSignedCard(entry);
  if (unlocked.isNew) {
    const total = Object.keys(cardUnlocks).length;
    const sceneId = unlocked.card.sceneId;
    const sceneCount = CARD_CATALOG.filter((card) => card.sceneId === sceneId && cardUnlocks[card.id]).length;
    showToast(`新卡收录 · ${unlocked.card.title} · ${total}/${CARD_TOTAL}`, recordBtn);
    if (sceneCount === 32) setTimeout(() => showToast(`${CARD_SCENES.find((scene) => scene.id === sceneId)?.label || '这个场景'}已集齐 · 32/32`, recordBtn), 900);
    if (total === CARD_TOTAL) setTimeout(() => showToast('卡册已集齐 · 160/160', recordBtn), 1200);
  } else if (unlocked.card) {
    showToast(`再次遇见 · ${unlocked.card.title}`, recordBtn);
  } else {
    showToast('已存入记忆库', recordBtn);
  }
  return true;
}
function entryTimeLabel(entry) {
  return new Date(entry.createdAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}
function entryWeatherLabel(entry) {
  return `${SCENES[entry.sceneId]?.label || '云台'} · ${VARIANTS[entry.weather]?.label || '晴'} · ${TIME_PHASES[entry.timePhase]?.label || '日'}`;
}
function cardFaceElement(card, { compact = false, full = false, locked = false } = {}) {
  const face = document.createElement('div');
  face.className = 'card-face';
  const weather = VARIANTS[card.weatherId] || VARIANTS.classic;
  face.style.setProperty('--card-bg', card.weatherAccent || weather.bgMid || '#8d9d92');
  face.style.background = `linear-gradient(155deg, ${card.weatherAccent || '#9cae9f'} 0%, ${weather.bgTop || '#355f5e'} 58%, ${weather.bgBottom || '#d8d0bb'} 100%)`;
  if (locked) face.classList.add('is-locked');
  face.innerHTML = `
    <div class="card-face-content">
      <div><div class="card-face-kicker">${card.weatherZh} · ${card.phaseLabel}</div><div class="card-face-title">${card.title}</div></div>
      <div class="card-face-sub">${locked ? 'NOT YET OBSERVED' : `天气台 · ${card.sceneLabel}`}</div>
    </div>`;
  if (locked) {
    const title = face.querySelector('.card-face-title');
    if (title) title.textContent = '尚未收集';
  }
  if (!locked) {
    const art = new Image();
    let triedThumb = false;
    art.className = 'card-art';
    art.alt = '';
    art.loading = 'lazy';
    face.prepend(art);
    art.onerror = () => {
      if (full && !triedThumb && card.thumb) {
        triedThumb = true;
        art.src = card.thumb;
        return;
      }
      art.remove();
    };
    art.src = full ? card.image : (card.thumb || card.image);
  }
  if (!compact) {
    const mark = document.createElement('span');
    mark.className = 'card-favorite-mark';
    mark.innerHTML = cardUnlocks[card.id]?.favorite ? uiIcon('star') : '';
    if (mark.textContent) face.appendChild(mark);
  }
  return face;
}
function renderCardFilters() {
  if (cardSceneFilters) {
    cardSceneFilters.innerHTML = '';
    const all = document.createElement('button');
    all.type = 'button';
    all.className = `card-filter${cardSceneFilter === 'all' ? ' is-active' : ''}`;
    all.textContent = '全部场景';
    all.dataset.scene = 'all';
    all.addEventListener('click', () => { cardSceneFilter = 'all'; renderCardCollection(); });
    cardSceneFilters.appendChild(all);
    for (const scene of CARD_SCENES) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `card-filter${cardSceneFilter === scene.id ? ' is-active' : ''}`;
      button.textContent = scene.label;
      button.dataset.scene = scene.id;
      button.addEventListener('click', () => { cardSceneFilter = scene.id; renderCardCollection(); });
      cardSceneFilters.appendChild(button);
    }
  }
  if (cardWeatherFilters) {
    cardWeatherFilters.innerHTML = '';
    const all = document.createElement('button');
    all.type = 'button';
    all.className = `card-filter${cardWeatherFilter === 'all' ? ' is-active' : ''}`;
    all.textContent = '全部天气';
    all.addEventListener('click', () => { cardWeatherFilter = 'all'; renderCardCollection(); });
    cardWeatherFilters.appendChild(all);
    for (const weather of CARD_WEATHERS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `card-filter${cardWeatherFilter === weather.id ? ' is-active' : ''}`;
      button.textContent = weather.zh || weather.label;
      button.addEventListener('click', () => { cardWeatherFilter = weather.id; renderCardCollection(); });
      cardWeatherFilters.appendChild(button);
    }
  }
}
function renderCardCollection({ animate = false } = {}) {
  if (!cardGrid) return;
  const shouldAnimate = Boolean(animate);
  if (shouldAnimate) cardCollectionAnimated = true;
  renderCardFilters();
  const query = (cardSearch?.value || '').trim().toLowerCase();
  const filtered = CARD_CATALOG
    .filter((card) => cardSceneFilter === 'all' || card.sceneId === cardSceneFilter)
    .filter((card) => cardWeatherFilter === 'all' || card.weatherId === cardWeatherFilter)
    .filter((card) => !query || `${card.title} ${card.sceneLabel} ${card.weatherZh} ${card.phaseLabel}`.toLowerCase().includes(query))
    .filter((card) => !cardFavoriteOnly || cardUnlocks[card.id]?.favorite)
    .sort((a, b) => {
      const ua = cardUnlocks[a.id];
      const ub = cardUnlocks[b.id];
      if (cardSortMode === 'recent') return (ub?.lastAt || 0) - (ua?.lastAt || 0);
      if (cardSortMode === 'oldest') return (ua?.firstAt || Infinity) - (ub?.firstAt || Infinity);
      if (cardSortMode === 'favorite') return (Boolean(ub?.favorite) - Boolean(ua?.favorite)) || ((ub?.lastAt || 0) - (ua?.lastAt || 0));
      if (Boolean(ua) !== Boolean(ub)) return ua ? -1 : 1;
      if (ua && ub) return (ub.favorite - ua.favorite) || (ub.lastAt - ua.lastAt);
      return 0;
    });
  cardGrid.innerHTML = '';
  if (cardEmpty) {
    cardEmpty.hidden = filtered.length > 0;
    cardEmpty.textContent = cardFavoriteOnly ? '还没有收藏的卡牌。' : '没有匹配的卡牌。';
  }
  const totalCollected = getCollectedCards().length;
  if (cardProgressNum) cardProgressNum.textContent = `${totalCollected} / ${CARD_TOTAL}`;
  if (cardProgressBar) cardProgressBar.style.width = `${(totalCollected / CARD_TOTAL) * 100}%`;
  if (libraryCardCount) libraryCardCount.textContent = String(totalCollected);
  if (cardSceneProgress) {
    cardSceneProgress.innerHTML = '';
    for (const scene of CARD_SCENES) {
      const collected = CARD_CATALOG.filter((card) => card.sceneId === scene.id && cardUnlocks[card.id]).length;
      const label = document.createElement('span');
      label.textContent = `${scene.label} ${collected}/32`;
      cardSceneProgress.appendChild(label);
    }
  }
  filtered.forEach((card, index) => {
    const unlock = cardUnlocks[card.id];
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = `card-tile${unlock ? '' : ' is-locked'}${shouldAnimate ? ' is-animating' : ''}`;
    if (shouldAnimate) tile.style.animationDelay = `${Math.min(index * 6, 180)}ms`;
    tile.appendChild(cardFaceElement(card, { locked: !unlock }));
    const meta = document.createElement('div');
    meta.className = 'card-tile-meta';
    const count = document.createElement('span');
    count.textContent = unlock ? `相遇 ${unlock.count || 1} 次` : '未收集';
    const date = document.createElement('span');
    date.textContent = unlock?.lastAt ? new Date(unlock.lastAt).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) : '';
    meta.append(count, date);
    tile.appendChild(meta);
    tile.addEventListener('click', () => {
      if (!unlock) { showToast('这张卡还没有收集'); return; }
      openCardDetail(card, { opener: tile });
    });
    cardGrid.appendChild(tile);
  });
}
function renderArchiveFilters() {
  if (!archiveFilters) return;
  const make = (value, allLabel, options, current, onChange) => {
    const select = document.createElement('select');
    const all = document.createElement('option');
    all.value = 'all'; all.textContent = allLabel; select.appendChild(all);
    for (const [id, label] of options) {
      const option = document.createElement('option');
      option.value = id; option.textContent = label; select.appendChild(option);
    }
    select.value = current;
    select.addEventListener('change', () => { onChange(select.value); renderArchive(); });
    return select;
  };
  archiveFilters.innerHTML = '';
  archiveFilters.appendChild(make('scene', '全部场景', Object.entries(SCENES).map(([id, s]) => [id, s.label]), archiveSceneFilter, (v) => { archiveSceneFilter = v; }));
  archiveFilters.appendChild(make('weather', '全部天气', Object.entries(VARIANTS).filter(([id]) => WEATHER_IDS.includes(id)).map(([id, v]) => [id, v.label]), archiveWeatherFilter, (v) => { archiveWeatherFilter = v; }));
  const emotions = [...new Set(['开心','雀跃','平静','累','烦','难过','委屈','焦虑','孤独','愤怒','麻木','说不清'])];
  archiveFilters.appendChild(make('emotion', '全部情绪', emotions.map((id) => [id, id]), archiveEmotionFilter, (v) => { archiveEmotionFilter = v; }));
  if (archiveDateFilter) {
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'archive-date-chip';
    clear.textContent = `${archiveDateFilter.label} ×`;
    clear.title = '清除日期筛选';
    clear.addEventListener('click', () => { archiveDateFilter = null; renderArchive(); });
    archiveFilters.appendChild(clear);
  }
}
function openDiaryForRange(start, end, label) {
  if (!start || !end) return;
  archiveDateFilter = { start, end, label };
  openArchive();
  switchLibraryTab('diary');
}
function renderArchive() {
  if (!archiveListEl) return;
  renderArchiveFilters();
  const query = (archiveSearch?.value || '').trim().toLowerCase();
  const filtered = moodEntries
    .filter((entry) => !archiveDateFilter || (entry.date >= archiveDateFilter.start && entry.date <= archiveDateFilter.end))
    .filter((entry) => archiveSceneFilter === 'all' || entry.sceneId === archiveSceneFilter)
    .filter((entry) => archiveWeatherFilter === 'all' || entry.weather === archiveWeatherFilter)
    .filter((entry) => archiveEmotionFilter === 'all' || (entry.ai?.primary || entry.selectedEmotion) === archiveEmotionFilter)
    .filter((entry) => {
      if (!query) return true;
      return `${entry.text || ''} ${entry.note || ''} ${(entry.tags || []).join(' ')} ${entry.selectedEmotion || ''} ${entry.ai?.primary || ''}`.toLowerCase().includes(query);
    })
    .sort((a, b) => (b.date.localeCompare(a.date)) || (b.createdAt - a.createdAt));
  const groups = new Map();
  for (const entry of filtered) {
    if (!groups.has(entry.date)) groups.set(entry.date, []);
    groups.get(entry.date).push(entry);
  }
  archiveListEl.innerHTML = '';
  for (const [date, entries] of groups) {
    const group = document.createElement('div');
    group.className = 'archive-day';
    const head = document.createElement('div');
    head.className = 'archive-day-head';
    head.innerHTML = `<span>${formatMoodDate(date)}</span><b>${entries.length} 条</b>`;
    group.appendChild(head);
    for (const entry of entries) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'archive-entry-row';
      const time = document.createElement('span');
      time.className = 'archive-entry-time';
      time.textContent = entryTimeLabel(entry);
      const body = document.createElement('span');
      const weather = document.createElement('span');
      weather.className = 'archive-entry-weather';
      weather.textContent = `${VARIANTS[entry.weather]?.label || '晴'} · ${SCENES[entry.sceneId]?.label || '云台'} · ${TIME_PHASES[entry.timePhase]?.label || '日'}${entry.backfilled ? ' · 补记' : ''}`;
      const note = document.createElement('span');
      note.className = 'archive-entry-note';
      note.textContent = entry.note || entry.text || (entry.tags || []).map((tag) => `#${tag}`).join(' ') || '没有留下文字';
      body.append(weather, note);
      const arrow = document.createElement('span');
      arrow.className = 'archive-entry-icon';
      arrow.innerHTML = uiIcon('chevron-right');
      row.append(time, body, arrow);
      row.addEventListener('click', () => openEntryDetail(entry, { opener: row }));
      group.appendChild(row);
    }
    archiveListEl.appendChild(group);
  }
  if (archiveEmptyEl) archiveEmptyEl.hidden = filtered.length > 0;
  if (archiveStatEl) {
    const days = new Set(moodEntries.map((entry) => entry.date)).size;
    if (!moodEntries.length) archiveStatEl.textContent = '还没有记录';
    else {
      const counts = {};
      for (const entry of moodEntries) counts[entry.weather] = (counts[entry.weather] || 0) + 1;
      const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      archiveStatEl.textContent = `${moodEntries.length} 条记录 · ${days} 天天气 · 最常出现 ${VARIANTS[top[0]]?.label || top[0]}`;
    }
  }
  if (libraryCardCount) libraryCardCount.textContent = String(getCollectedCards().length);
}
function openEntryDetail(entry, options = {}) {
  if (!entry || !entryDetail) return;
  currentDetailEntry = entry;
  if (entryDetailDate) entryDetailDate.textContent = `${formatMoodDate(entry.date)} · ${entryTimeLabel(entry)}`;
  if (entryDetailMeta) entryDetailMeta.textContent = `${entryWeatherLabel(entry)}${entry.backfilled ? ' · 补记' : ''}${entry.ai ? ` · ${entry.ai.primary} · 强度 ${entry.ai.intensity}/5` : ''}`;
  if (entryDetailNote) entryDetailNote.textContent = entry.note || '没有留下备注';
  if (entryDetailText) entryDetailText.textContent = entry.text || '';
  if (entryDetailTags) {
    entryDetailTags.innerHTML = '';
    for (const tag of entry.tags || []) {
      const span = document.createElement('span');
      span.textContent = `#${tag}`;
      entryDetailTags.appendChild(span);
    }
  }
  if (entryDetailCardPreview) {
    entryDetailCardPreview.innerHTML = '';
    const card = cardFor(entry);
    if (card) entryDetailCardPreview.appendChild(cardFaceElement(card));
  }
  entryDetail.classList.add('is-open');
  openModalLayer('entry-detail', {
    opener: options.opener || document.activeElement,
    initialFocus: '#entry-detail-close',
  });
}
function closeEntryDetail() {
  if (!entryDetail) return;
  closeModalLayer('entry-detail');
  currentDetailEntry = null;
}
function openCardDetail(card, options = {}) {
  if (!card || !cardDetail) return;
  currentDetailCard = card;
  const unlock = cardUnlocks[card.id] || {};
  if (cardDetailTitle) cardDetailTitle.textContent = card.title;
  if (cardDetailPreview) {
    cardDetailPreview.innerHTML = '';
    cardDetailPreview.appendChild(cardFaceElement(card, { full: true }));
  }
  if (cardDetailMeta) {
    cardDetailMeta.textContent = `已收集 · 第一次 ${unlock.firstAt ? new Date(unlock.firstAt).toLocaleDateString('zh-CN') : '—'} · 相遇 ${unlock.count || 1} 次`;
  }
  if (cardDetailEntries) {
    cardDetailEntries.innerHTML = '';
    const entries = entriesForCard(card.id);
    for (const entry of entries) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'card-detail-entry';
      const time = document.createElement('span');
      time.textContent = entryTimeLabel(entry);
      const text = document.createElement('span');
      text.textContent = entry.note || entry.text || '没有留下文字';
      const arrow = document.createElement('span');
      arrow.innerHTML = uiIcon('chevron-right');
      row.append(time, text, arrow);
      row.addEventListener('click', () => {
        // Return focus after the nested entry closes to the tile that opened card-detail.
        const backTile = (typeof modalStack !== 'undefined' && modalStack.find((frame) => frame.id === 'card-detail')?.opener) || row;
        closeCardDetail();
        openEntryDetail(entry, { opener: backTile });
      });
      cardDetailEntries.appendChild(row);
    }
  }
  if (cardFavoriteBtn) cardFavoriteBtn.innerHTML = unlock.favorite ? `${uiIcon('star')} 已收藏` : '收藏';
  cardDetail.classList.add('is-open');
  openModalLayer('card-detail', {
    opener: options.opener || document.activeElement,
    initialFocus: '#card-detail-close',
  });
}
function closeCardDetail() {
  if (!cardDetail) return;
  closeModalLayer('card-detail');
  currentDetailCard = null;
}
async function exportCardForEntry(entry) {
  if (!entry) return;
  try {
    if (document.fonts?.load) await document.fonts.load('400 78px "LXGW WenKai TC"');
    if (document.fonts?.ready) await document.fonts.ready;
    await DECOR_READY;
  } catch (error) {}
  const cardArt = await loadCardArtForEntry(entry);
  if (!hasHighResolutionArt(cardArt)) {
    showToast('高清卡图未缓存 · 联网后再导出');
    return;
  }
  const canvas = drawCardFront(entry, cardArt);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.97));
  if (!blob) return;
  const base = `天气台_${entry.date}_${SCENES[entry.sceneId]?.label || '云台'}_${VARIANTS[entry.weather]?.label || '天气'}_签牌`;
  const file = new File([blob], `${base}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '天气台 · 情绪签牌', text: '我的天气签牌' });
      logUsage('card_exported', entry.id);
      return;
    } catch (error) {}
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${base}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  logUsage('card_exported', entry.id);
}
function dateKeyOf(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
function startOfWeek(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = (copy.getDay() + 6) % 7;
  copy.setDate(copy.getDate() - day);
  return copy;
}
function reportRange(type, anchor = new Date()) {
  let start;
  let end;
  if (type === 'week') {
    start = startOfWeek(anchor);
    end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  } else if (type === 'month') {
    start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
    end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  } else {
    start = new Date(anchor.getFullYear(), 0, 1);
    end = new Date(anchor.getFullYear(), 11, 31);
  }
  return { start, end, startKey: dateKeyOf(start), endKey: dateKeyOf(end), key: `${type}:${dateKeyOf(start)}` };
}
function reportLabel(type, range) {
  const fmt = (date) => `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;
  if (type === 'week') return `${fmt(range.start)} — ${fmt(range.end)}`;
  if (type === 'month') return `${range.start.getFullYear()}.${String(range.start.getMonth() + 1).padStart(2, '0')}`;
  return `${range.start.getFullYear()}`;
}
function shiftReport(type, delta) {
  if (type === 'week') reportAnchor = new Date(reportAnchor.getFullYear(), reportAnchor.getMonth(), reportAnchor.getDate() + delta * 7);
  else if (type === 'month') reportAnchor = new Date(reportAnchor.getFullYear(), reportAnchor.getMonth() + delta, 1);
  else reportAnchor = new Date(reportAnchor.getFullYear() + delta, 0, 1);
  reportNarrative = null;
  reportSummaryExpanded = false;
  renderReport({ animate: true });
}
function entriesInRange(range) {
  return moodEntries.filter((entry) => entry.date >= range.startKey && entry.date <= range.endKey);
}
function countBy(items, getter) {
  const map = {};
  for (const item of items) {
    const key = getter(item) || 'unknown';
    map[key] = (map[key] || 0) + 1;
  }
  return Object.entries(map).sort((a, b) => b[1] - a[1]);
}
// T7: report truthfulness — 未分析 is its own bucket; intensity only from real ai data.
const UNANALYZED_LABEL = '未分析';
function emotionLabelOf(entry) {
  return entry?.ai?.primary || entry?.selectedEmotion || null;
}
function intensityOf(entry) {
  const n = Number(entry?.ai?.intensity);
  return Number.isFinite(n) ? n : null;
}
function reportSummaryText(stats) {
  const weatherBit = `最常出现 ${VARIANTS[stats.weather[0]?.[0]]?.label || '—'}`;
  const emotionBit = stats.emotionAnalyzed.length
    ? `情绪词最常出现 ${stats.emotionAnalyzed[0][0]}`
    : '还没有可统计的情绪词';
  const unBit = stats.unanalyzedCount ? `（${stats.unanalyzedCount} 条未分析）` : '';
  return `${stats.entries} 条记录，覆盖 ${stats.days} 天。${weatherBit}，${emotionBit}${unBit}。`;
}
function intensityCoverageText(stats) {
  return `${stats.analyzedCount}/${stats.entries} 条有分析`;
}
function buildReportStats(range, entries) {
  const days = new Set(entries.map((entry) => entry.date)).size;
  const weather = countBy(entries, (entry) => entry.weather);
  const emotion = countBy(entries, (entry) => emotionLabelOf(entry) || UNANALYZED_LABEL);
  const emotionAnalyzed = emotion.filter(([key]) => key !== UNANALYZED_LABEL);
  const unanalyzedCount = emotion.find(([key]) => key === UNANALYZED_LABEL)?.[1] || 0;
  const scene = countBy(entries, (entry) => entry.sceneId);
  const phase = countBy(entries, (entry) => entry.timePhase);
  const intensities = entries.map(intensityOf).filter((n) => n !== null);
  const analyzedCount = intensities.length;
  const newCards = CARD_CATALOG.filter((card) => {
    const unlock = cardUnlocks[card.id];
    return unlock && unlock.firstAt >= range.start.getTime() && unlock.firstAt <= range.end.getTime() + 86400000;
  }).length;
  return {
    periodLabel: reportLabel(reportPeriod, range),
    entries: entries.length,
    days,
    weather,
    emotion,
    emotionAnalyzed,
    unanalyzedCount,
    analyzedCount,
    scene,
    phase,
    topWeather: VARIANTS[weather[0]?.[0]]?.label || '—',
    topEmotion: emotionAnalyzed[0]?.[0] || null,
    avgIntensity: analyzedCount ? intensities.reduce((sum, n) => sum + n, 0) / analyzedCount : null,
    newCards,
    collected: getCollectedCards().length,
    totalCards: CARD_TOTAL,
  };
}
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}
function barsHtml(rows, labeler = (key) => key, max = 1) {
  return `<div class="report-bars">${rows.map(([key, count]) => {
    const width = Math.round((count / Math.max(1, max)) * 100);
    return `<div class="report-bar-row"><span>${escapeHtml(labeler(key))}</span><span class="report-bar-track"><i style="width:${width}%"></i></span><span>${count}</span></div>`;
  }).join('')}</div>`;
}
function weekStripHtml(range, entries) {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate() + i);
    const key = dateKeyOf(date);
    const dayEntries = entries.filter((entry) => entry.date === key);
    const labels = ['一', '二', '三', '四', '五', '六', '日'];
    const dots = dayEntries.slice(0, 4).map((entry) => `<i style="background:${VARIANTS[entry.weather]?.colors?.sage || '#9cae9f'}"></i>`).join('');
    days.push(`<div class="report-day"><span class="report-day-name">${labels[i]}</span><span class="report-day-num">${date.getDate()}</span><span class="report-day-dots">${dots}</span></div>`);
  }
  return `<div class="report-week">${days.join('')}</div>`;
}
function monthCalendarHtml(range, entries) {
  const offset = (range.start.getDay() + 6) % 7;
  const total = range.end.getDate();
  const cells = [];
  for (let i = 0; i < offset; i++) cells.push('<span class="report-cal-cell is-empty"></span>');
  for (let day = 1; day <= total; day++) {
    const key = `${range.start.getFullYear()}-${String(range.start.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dayEntries = entries.filter((entry) => entry.date === key);
    const dots = dayEntries.slice(0, 3).map((entry) => `<i style="background:${VARIANTS[entry.weather]?.colors?.sage || '#9cae9f'}"></i>`).join('');
    cells.push(`<span class="report-cal-cell${dayEntries.length ? ' has-entry' : ''}"><b>${day}</b><span>${dots}</span></span>`);
  }
  return `<div class="report-cal-head">${['一','二','三','四','五','六','日'].map((d) => `<span>${d}</span>`).join('')}</div><div class="report-cal">${cells.join('')}</div>`;
}
function yearStripHtml(range, entries) {
  const months = [];
  for (let month = 0; month < 12; month++) {
    const count = entries.filter((entry) => entry.date.startsWith(`${range.start.getFullYear()}-${String(month + 1).padStart(2, '0')}`)).length;
    months.push(`<div class="report-year-row"><span>${month + 1}月</span><span class="report-bar-track"><i style="width:${Math.min(100, count * 8)}%"></i></span><span>${count}</span></div>`);
  }
  return `<div class="report-bars">${months.join('')}</div>`;
}
// T7: the radar reads ONLY stored analysis fields — never weather, regex or defaults.
function reportRadarMetrics(entries) {
  const rows = entries.filter((entry) => entry.ai && typeof entry.ai === 'object');
  if (!rows.length) return [];
  const avgOf = (getter) => {
    const values = rows.map(getter).filter((n) => Number.isFinite(n));
    return values.length ? values.reduce((sum, n) => sum + n, 0) / values.length : null;
  };
  const value = (n) => (n === null ? null : Math.round(Math.max(0, Math.min(100, n))));
  const valence = avgOf((entry) => Number(entry.ai.valence));
  const arousal = avgOf((entry) => Number(entry.ai.arousal));
  const intensity = avgOf((entry) => Number(entry.ai.intensity));
  const confidence = avgOf((entry) => Number(entry.ai.confidence));
  const contexts = avgOf((entry) => (Array.isArray(entry.ai.context) ? Math.min(entry.ai.context.length, 3) : NaN));
  const connected = avgOf((entry) => (Array.isArray(entry.ai.context) ? (entry.ai.context.includes('关系') ? 1 : 0) : NaN));
  return [
    { label: '愉悦', source: 'valence', value: value(valence === null ? null : 50 + valence * 50) },
    { label: '能量', source: 'arousal', value: value(arousal === null ? null : arousal * 100) },
    { label: '强度', source: 'intensity', value: value(intensity === null ? null : (intensity / 5) * 100) },
    { label: '清晰', source: 'confidence', value: value(confidence === null ? null : confidence * 100) },
    { label: '开放', source: 'context 数量', value: value(contexts === null ? null : (contexts / 3) * 100) },
    { label: '连接', source: 'context·关系', value: value(connected === null ? null : connected * 100) },
  ].filter((metric) => metric.value !== null);
}
function radarSourceNote(metrics) {
  if (!metrics.length) return '';
  return `维度来源：${metrics.map((metric) => `${metric.label}=${metric.source}`).join(' · ')}`;
}
function polygonPoints(values, cx, cy, radius) {
  return values.map((value, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / values.length;
    const r = radius * (value / 100);
    return `${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`;
  }).join(' ');
}
function radarSvg(entries) {
  const metrics = reportRadarMetrics(entries);
  if (!metrics.length) return '';
  const n = metrics.length;
  const cx = 150, cy = 150, radius = 78;
  const rings = [0.25, 0.5, 0.75, 1].map((scale) => {
    const points = Array.from({ length: n }, (_, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI * 2) / n;
      return `${(cx + Math.cos(angle) * radius * scale).toFixed(1)},${(cy + Math.sin(angle) * radius * scale).toFixed(1)}`;
    }).join(' ');
    return `<polygon points="${points}" fill="none" stroke="rgba(60,47,42,.12)" stroke-width="1"/>`;
  }).join('');
  const axes = metrics.map((_, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / n;
    return `<line x1="${cx}" y1="${cy}" x2="${(cx + Math.cos(angle) * radius).toFixed(1)}" y2="${(cy + Math.sin(angle) * radius).toFixed(1)}" stroke="rgba(60,47,42,.10)" stroke-width="1"/>`;
  }).join('');
  const shape = `<polygon class="report-radar-shape" points="${polygonPoints(metrics.map((metric) => metric.value), cx, cy, radius)}" fill="rgba(61,124,119,.24)" stroke="#c58f39" stroke-width="2" stroke-linejoin="round"/>`;
  const dots = metrics.map((metric, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / n;
    const r = radius * (metric.value / 100);
    const labelText = `${metric.label} ${metric.value}（来自 ${metric.source}）`;
    return `<circle class="report-radar-dot" tabindex="0" role="img" aria-label="${escapeHtml(labelText)}" data-metric="${escapeHtml(metric.label)}" data-value="${metric.value}" data-source="${escapeHtml(metric.source)}" cx="${(cx + Math.cos(angle) * r).toFixed(1)}" cy="${(cy + Math.sin(angle) * r).toFixed(1)}" r="3.6" fill="#c58f39"><title>${escapeHtml(labelText)}</title></circle>`;
  }).join('');
  const labels = metrics.map((metric, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / n;
    const x = cx + Math.cos(angle) * (radius + 26);
    const y = cy + Math.sin(angle) * (radius + 22);
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="middle" class="report-radar-label">${escapeHtml(metric.label)}</text><text x="${x.toFixed(1)}" y="${(y + 13).toFixed(1)}" text-anchor="middle" class="report-radar-value">${metric.value}</text>`;
  }).join('');
  return `<svg class="report-radar-svg" viewBox="0 0 300 300" role="img" aria-label="情绪六维图">${rings}${axes}${shape}${dots}${labels}</svg>`;
}
// T7: top5 + explicit「其他」so the arcs always sum to the same total as the centre.
function donutRowsFor(weatherRows) {
  const top = weatherRows.slice(0, 5);
  const rest = weatherRows.slice(5);
  if (!rest.length) return top;
  const otherCount = rest.reduce((sum, row) => sum + row[1], 0);
  return [...top, ['其他', otherCount]];
}
function donutSvg(rows, total) {
  const palette = ['#d6a552', '#9cb8ad', '#7f9f9b', '#b78a69', '#8a9a8e', '#c1a37d'];
  const sum = rows.reduce((acc, row) => acc + row[1], 0) || 1;
  const base = total || sum;
  let offset = 0;
  const segments = rows.map(([key, count], index) => {
    const length = (count / base) * 276.46;
    const dash = `${length.toFixed(2)} ${(276.46 - length).toFixed(2)}`;
    const offsetValue = (-offset).toFixed(2);
    offset += length;
    const label = key === '其他' ? '其他' : (VARIANTS[key]?.label || key);
    return `<circle class="report-donut-segment" tabindex="0" role="img" aria-label="${escapeHtml(label)} ${count} 条" data-key="${escapeHtml(key)}" data-label="${escapeHtml(label)}" data-count="${count}" cx="60" cy="60" r="44" fill="none" stroke="${palette[index % palette.length]}" stroke-width="13" stroke-dasharray="${dash}" stroke-dashoffset="${offsetValue}" transform="rotate(-90 60 60)"><title>${escapeHtml(label)} ${count}</title></circle>`;
  }).join('');
  return `<div class="report-donut-wrap"><svg class="report-donut-svg" viewBox="0 0 120 120" role="img" aria-label="天气分布">${segments}<text x="60" y="57" text-anchor="middle" class="report-donut-total" data-donut-total>${total}</text><text x="60" y="73" text-anchor="middle" class="report-donut-caption" data-donut-caption>条记录</text></svg></div>`;
}
function reportTrendBuckets(range, entries, period) {
  const buckets = [];
  if (period === 'week') {
    const labels = ['一', '二', '三', '四', '五', '六', '日'];
    for (let index = 0; index < 7; index++) {
      const date = new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate() + index);
      const key = dateKeyOf(date);
      buckets.push({ key, label: labels[index], startKey: key, endKey: key, entries: entries.filter((entry) => entry.date === key) });
    }
  } else if (period === 'month') {
    const total = Math.ceil(range.end.getDate() / 7);
    for (let index = 0; index < total; index++) {
      const startDay = index * 7 + 1;
      const endDay = Math.min(range.end.getDate(), startDay + 6);
      const prefix = `${range.start.getFullYear()}-${String(range.start.getMonth() + 1).padStart(2, '0')}-`;
      const dayEntries = entries.filter((entry) => {
        const day = Number(entry.date.slice(-2));
        return day >= startDay && day <= endDay && entry.date.startsWith(prefix);
      });
      const startKey = `${prefix}${String(startDay).padStart(2, '0')}`;
      const endKey = `${prefix}${String(endDay).padStart(2, '0')}`;
      buckets.push({ key: `w${index}`, label: `${startDay}-${endDay}`, startKey, endKey, entries: dayEntries });
    }
  } else {
    for (let month = 0; month < 12; month++) {
      const prefix = `${range.start.getFullYear()}-${String(month + 1).padStart(2, '0')}`;
      const daysInMonth = new Date(range.start.getFullYear(), month + 1, 0).getDate();
      const startKey = `${prefix}-01`;
      const endKey = `${prefix}-${String(daysInMonth).padStart(2, '0')}`;
      buckets.push({ key: prefix, label: `${month + 1}月`, startKey, endKey, entries: entries.filter((entry) => entry.date.startsWith(prefix)) });
    }
  }
  return buckets.map((bucket) => {
    const intensities = bucket.entries.map((entry) => Number(entry.ai?.intensity)).filter((n) => Number.isFinite(n));
    const avg = intensities.length ? intensities.reduce((sum, n) => sum + n, 0) / intensities.length : null;
    const weather = countBy(bucket.entries, (entry) => entry.weather)[0]?.[0];
    return { ...bucket, value: avg, weather };
  });
}
function reportLineSvg(range, entries, period) {
  const buckets = reportTrendBuckets(range, entries, period);
  const withValue = buckets.some((bucket) => bucket.value !== null);
  if (!withValue) {
    return '<div class="report-line-empty">这一时段还没有可统计的强度数据（强度只来自已分析的记录）。</div>';
  }
  const width = 720, height = 210, left = 34, right = 18, top = 18, bottom = 34;
  const innerW = width - left - right, innerH = height - top - bottom;
  const x = (index) => left + (buckets.length === 1 ? innerW / 2 : (index / (buckets.length - 1)) * innerW);
  const y = (value) => top + (1 - (value - 1) / 4) * innerH;
  const grid = [1, 2, 3, 4, 5].map((value) => `<line x1="${left}" y1="${y(value).toFixed(1)}" x2="${width - right}" y2="${y(value).toFixed(1)}" stroke="rgba(60,47,42,.08)" stroke-width="1"/><text x="4" y="${(y(value) + 3).toFixed(1)}" class="report-line-axis">${value}</text>`).join('');
  // T7: never bridge across buckets without data — split the path into real segments.
  const segments = [];
  let current = [];
  buckets.forEach((bucket, index) => {
    if (bucket.value === null) {
      if (current.length > 1) segments.push(current);
      current = [];
    } else {
      current.push(`${x(index).toFixed(1)},${y(bucket.value).toFixed(1)}`);
    }
  });
  if (current.length > 1) segments.push(current);
  const polylines = segments.map((points) => `<polyline class="report-line-path" points="${points.join(' ')}" fill="none" stroke="#3d7c77" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  const dots = buckets.map((bucket, index) => {
    if (bucket.value === null) return `<circle cx="${x(index).toFixed(1)}" cy="${(height - bottom).toFixed(1)}" r="2.5" fill="none" stroke="rgba(60,47,42,.22)" stroke-width="1" stroke-dasharray="2 2"/>`;
    return `<circle class="report-line-point" tabindex="0" role="button" data-index="${index}" data-label="${escapeHtml(bucket.label)}" data-value="${bucket.value.toFixed(1)}" data-start="${bucket.startKey}" data-end="${bucket.endKey}" data-weather="${escapeHtml(VARIANTS[bucket.weather]?.label || '—')}" aria-label="${escapeHtml(bucket.label)}，强度 ${bucket.value.toFixed(1)} / 5，${escapeHtml(VARIANTS[bucket.weather]?.label || '天气')}" cx="${x(index).toFixed(1)}" cy="${y(bucket.value).toFixed(1)}" r="4.5" fill="${VARIANTS[bucket.weather]?.colors?.gold || '#c58f39'}"><title>${escapeHtml(bucket.label)} · ${bucket.value.toFixed(1)}/5</title></circle>`;
  }).join('');
  const labels = buckets.map((bucket, index) => `<text x="${x(index).toFixed(1)}" y="${height - 10}" text-anchor="middle" class="report-line-label">${escapeHtml(bucket.label)}</text>`).join('');
  const gaps = buckets.some((bucket) => bucket.value === null)
    ? '<div class="report-line-empty">虚线圈表示该时段没有可统计的强度，折线不跨越空档。</div>'
    : '';
  return `<svg class="report-line-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="情绪强度趋势">${grid}${polylines}${dots}${labels}</svg>${gaps}`;
}
function commitDemoData({ replace = false } = {}) {
  const message = replace
    ? '用 32 条演示记录替换当前真实数据？\n现有记录会先备份到本机（本页暂无恢复入口）。'
    : '把 32 条演示记录写入本机真实数据？\n现有记录会保留，之后可以在日记里删除。';
  if (!window.confirm(message)) return;
  const demoEntries = buildDemoEntries();
  let existing = [];
  try { existing = JSON.parse(localStorage.getItem(MOOD_KEY) || '[]'); } catch (e) {}
  let oldCards = {};
  try { oldCards = JSON.parse(localStorage.getItem(CARD_KEY) || '{}'); } catch (e) {}
  if (existing.length) localStorage.setItem('weather-station.moods.backup-before-demo.v1', JSON.stringify(existing));
  if (replace) existing = [];
  const byId = new Map();
  for (const entry of [...existing, ...demoEntries]) {
    if (entry && entry.id) byId.set(entry.id, entry);
  }
  const merged = [...byId.values()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const cards = {};
  for (const entry of merged) {
    const card = cardFor(entry);
    if (!card) continue;
    const current = cards[card.id] || { cardId: card.id, firstEntryId: entry.id, firstAt: entry.createdAt, lastAt: entry.createdAt, count: 0, favorite: false };
    current.count += 1;
    current.firstAt = Math.min(current.firstAt || entry.createdAt, entry.createdAt || 0);
    current.lastAt = Math.max(current.lastAt || 0, entry.createdAt || 0);
    cards[card.id] = current;
  }
  // Rebuilding the unlock table must not wipe the user's favourite marks.
  for (const [cardId, old] of Object.entries(oldCards)) {
    if (!old || !old.favorite) continue;
    if (cards[cardId]) cards[cardId].favorite = true;
    else cards[cardId] = old;
  }
  localStorage.setItem(MOOD_KEY, JSON.stringify(merged));
  localStorage.setItem(CARD_KEY, JSON.stringify(cards));
  const demoMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
  localStorage.setItem('weather-station.open-report.v1', JSON.stringify({ period: 'month', anchor: demoMonth.getTime() }));
  persistSnapshot().then(() => {
    showToast('32 条演示记录已写入本机，正在重新加载…');
    setTimeout(() => location.replace(location.pathname), 500);
  }).catch(() => location.replace(location.pathname));
}
function invalidateReport() {
  reportStatsCache = null;
  reportNarrative = null;
  reportNarrativeKey = '';
  if (archiveOpen && activeLibraryTab === 'reports') renderReport();
}
function renderReport({ animate = false } = {}) {
  if (!reportContent) return;
  const shouldAnimate = Boolean(animate);
  if (shouldAnimate) reportAnimated = true;
  reportContent.classList.toggle('is-animating', shouldAnimate);
  const range = reportRange(reportPeriod, reportAnchor);
  const entries = entriesInRange(range);
  const stats = buildReportStats(range, entries);
  reportStatsCache = { range, entries, stats };

  if (reportRangeEl) reportRangeEl.textContent = reportLabel(reportPeriod, range);
  reportPeriods.forEach((button) => button.classList.toggle('is-active', button.dataset.period === reportPeriod));
  if (!entries.length) {
    reportContent.innerHTML = `<div class="report-empty"><div class="report-cover-kicker">天气报告</div><div class="report-cover-title">${escapeHtml(reportLabel(reportPeriod, range))}</div><div class="report-cover-sub">这段时间还没有记录。下次打开时，天气还会在这里。</div></div>`;
    return;
  }
  const topScene = stats.scene[0]?.[0];
  const topPhase = stats.phase[0]?.[0];
  const narrative = reportNarrative && reportNarrative.key === range.key ? reportNarrative.data : null;
  const summaryText = narrative?.summary || reportSummaryText(stats);
  const closing = narrative?.closing || '愿接下来的日子，也有天气可以记录。';
  const quote = [...entries].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map((entry) => entry.note).find(Boolean) || '';
  const isLong = summaryText.length > 92;
  const donutRows = donutRowsFor(stats.weather);
  const radarMetrics = reportRadarMetrics(entries);
  const radarHtml = radarMetrics.length
    ? `${radarSvg(entries)}<p class="report-radar-note">${escapeHtml(radarSourceNote(radarMetrics))}</p>`
    : '<p class="report-radar-empty">记录里有分析后才能生成。</p>';
  const emotionChips = stats.emotionAnalyzed.length
    ? stats.emotionAnalyzed.slice(0, 3).map(([key, count]) => `<span class="report-emotion-chip">${escapeHtml(key)} <b>${count}</b></span>`).join('')
    : '<span class="report-emotion-empty">还没有可统计的情绪词</span>';
  const unanalyzedChip = stats.unanalyzedCount
    ? `<span class="report-emotion-chip is-unanalyzed">未分析 <b>${stats.unanalyzedCount}</b></span>`
    : '';
  reportContent.innerHTML = `
    ${IS_DEMO ? '<div class="report-demo-badge">演示数据 · 不会写入本地记录<button id="commit-demo" type="button">追加真实数据</button><button id="replace-demo" type="button">替换为 32 条</button></div>' : ''}
    <section class="report-hero report-compact-hero">
      <div class="report-cover-kicker">天气报告 · ${reportPeriod === 'week' ? '周' : reportPeriod === 'month' ? '月' : '年'}</div>
      <div class="report-hero-line"><h2>${escapeHtml(reportLabel(reportPeriod, range))}</h2><span class="report-hero-note">${stats.entries < (reportPeriod === 'week' ? 3 : 5) ? `再记录 ${(reportPeriod === 'week' ? 3 : 5) - stats.entries} 条，会更完整` : '这段天气已经成形'}</span></div>
      <div class="report-metrics"><span><b>${stats.entries}</b> 条记录</span><span><b>${stats.days}</b> 天</span><span><b>${stats.avgIntensity !== null ? stats.avgIntensity.toFixed(1) : '—'}</b> 平均强度 · ${escapeHtml(intensityCoverageText(stats))}</span><span><b>+${stats.newCards}</b> 张新卡</span></div>
    </section>
    <div class="report-visual-grid">
      <section class="report-chart-card report-radar-card">
        <header><span>情绪六维</span><small>来自已分析记录</small></header>
        ${radarHtml}
      </section>
      <section class="report-chart-card report-donut-card">
        <header><span>天气分布</span><small>按天气统计</small></header>
        ${donutSvg(donutRows, stats.entries)}
        <div class="report-donut-legend">${donutRows.map(([key, count], index) => {
          const label = key === '其他' ? '其他' : (VARIANTS[key]?.label || key);
          return `<span data-key="${escapeHtml(key)}"><i style="background:${['#d6a552','#9cb8ad','#7f9f9b','#b78a69','#8a9a8e','#c1a37d'][index % 6]}"></i>${escapeHtml(label)} <b>${count}</b></span>`;
        }).join('')}</div>
        <div class="report-emotion-row">${emotionChips}${unanalyzedChip}</div>
      </section>
    </div>
    <section class="report-chart-card report-trend-card">
      <header><span>${reportPeriod === 'week' ? '7 日情绪' : reportPeriod === 'month' ? '周度情绪' : '月度情绪'}</span><small>强度 1–5</small></header>
      ${reportLineSvg(range, entries, reportPeriod)}
    </section>
    <section class="report-summary-card${reportSummaryExpanded ? ' is-expanded' : ''}">
      <header><span>天气台总结</span><small>天气台</small></header>
      <p class="report-summary-text">${escapeHtml(summaryText)}</p>
      ${isLong ? `<button class="report-summary-toggle" id="report-summary-toggle" type="button">${reportSummaryExpanded ? '收起' : '展开完整总结'}</button>` : ''}
      ${reportSummaryExpanded ? `<p class="report-summary-closing">${escapeHtml(closing)}</p>` : ''}
      <div class="report-footnote">最常去：${escapeHtml(SCENES[topScene]?.label || '—')} · 最常记录：${escapeHtml(TIME_PHASES[topPhase]?.label || '—')}${quote ? ` · “${escapeHtml(quote)}”` : ''}</div>
    </section>
    <div class="report-chart-tooltip" id="report-tooltip" hidden></div>
  `;
  const summaryToggle = reportContent.querySelector('#report-summary-toggle');
  if (summaryToggle) summaryToggle.addEventListener('click', () => { reportSummaryExpanded = !reportSummaryExpanded; renderReport(); });
  const commitDemo = reportContent.querySelector('#commit-demo');
  if (commitDemo) commitDemo.addEventListener('click', () => commitDemoData({ replace: false }));
  const replaceDemo = reportContent.querySelector('#replace-demo');
  if (replaceDemo) replaceDemo.addEventListener('click', () => commitDemoData({ replace: true }));
  setupReportInteractions();
}
function setupReportInteractions() {
  const tooltip = reportContent.querySelector('#report-tooltip');
  const show = (text, x, y) => {
    if (!tooltip) return;
    tooltip.textContent = text;
    tooltip.hidden = false;
    tooltip.style.left = `${Math.min(window.innerWidth - 190, x + 10)}px`;
    tooltip.style.top = `${Math.max(12, y - 14)}px`;
  };
  const hide = () => { if (tooltip) tooltip.hidden = true; };
  reportContent.querySelectorAll('.report-radar-dot').forEach((dot) => {
    dot.addEventListener('mouseenter', (event) => show(`${dot.dataset.metric} ${dot.dataset.value} · 来自 ${dot.dataset.source}`, event.clientX, event.clientY));
    dot.addEventListener('mousemove', (event) => show(`${dot.dataset.metric} ${dot.dataset.value} · 来自 ${dot.dataset.source}`, event.clientX, event.clientY));
    dot.addEventListener('mouseleave', hide);
  });
  const total = reportContent.querySelector('[data-donut-total]');
  const caption = reportContent.querySelector('[data-donut-caption]');
  const resetDonut = () => { if (total) total.textContent = total.dataset.total || total.textContent; if (caption) caption.textContent = '条记录'; };
  if (total) total.dataset.total = total.textContent;
  const segments = reportContent.querySelectorAll('.report-donut-segment');
  segments.forEach((segment) => {
    const key = segment.dataset.key;
    const legend = reportContent.querySelector(`.report-donut-legend [data-key="${key}"]`);
    const activate = () => {
      segments.forEach((item) => item.classList.toggle('is-active', item === segment));
      if (total) total.textContent = segment.dataset.count;
      if (caption) caption.textContent = segment.dataset.label;
      if (legend) legend.classList.add('is-active');
    };
    const deactivate = () => {
      segment.classList.remove('is-active');
      if (legend) legend.classList.remove('is-active');
      if (total) total.textContent = total.dataset.total;
      if (caption) caption.textContent = '条记录';
    };
    segment.addEventListener('mouseenter', activate);
    segment.addEventListener('mouseleave', deactivate);
    segment.addEventListener('focus', activate);
    segment.addEventListener('blur', deactivate);
    segment.addEventListener('keydown', (event) => { if (event.key === 'Escape') deactivate(); });
    if (legend) {
      legend.addEventListener('mouseenter', activate);
      legend.addEventListener('mouseleave', deactivate);
    }
  });
  reportContent.querySelectorAll('.report-line-point').forEach((point) => {
    const text = `${point.dataset.label} · 强度 ${point.dataset.value}/5 · ${point.dataset.weather}`;
    point.addEventListener('mouseenter', (event) => show(text, event.clientX, event.clientY));
    point.addEventListener('mousemove', (event) => show(text, event.clientX, event.clientY));
    point.addEventListener('mouseleave', hide);
    point.addEventListener('focus', () => { const rect = point.getBoundingClientRect(); show(text, rect.left + rect.width / 2, rect.top); });
    point.addEventListener('blur', hide);
    point.addEventListener('click', () => openDiaryForRange(point.dataset.start, point.dataset.end, point.dataset.label));
    point.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openDiaryForRange(point.dataset.start, point.dataset.end, point.dataset.label); }
    });
  });
  reportContent.querySelectorAll('.report-radar-dot').forEach((dot) => {
    const text = `${dot.dataset.metric} ${dot.dataset.value} · 来自 ${dot.dataset.source}`;
    dot.addEventListener('focus', () => { const rect = dot.getBoundingClientRect(); show(text, rect.left, rect.top); });
    dot.addEventListener('blur', hide);
  });
}

async function generateReport() {
  if (!reportStatsCache) return;
  if (!reportStatsCache.entries.length) { showToast('先记录一条，再生成总结'); return; }
  if (reportAiBtn) { reportAiBtn.disabled = true; reportAiBtn.textContent = '正在写…'; }
  const { range, stats } = reportStatsCache;
  const data = await generateReportNarrative({ periodLabel: reportLabel(reportPeriod, range), stats });
  reportNarrative = { key: range.key, data };
  renderReport();
  if (reportAiBtn) { reportAiBtn.disabled = false; reportAiBtn.textContent = data.source === 'remote' ? '重新生成总结' : '生成总结'; }
  logUsage('report_opened');
  if (data.source === 'local-fallback') showToast('网络未成功，已用本地模板');
}
function drawReportRadarCanvas(ctx, entries, cx, cy, radius) {
  const metrics = reportRadarMetrics(entries);
  if (!metrics.length) {
    ctx.fillStyle = 'rgba(60,47,42,.5)';
    ctx.font = '18px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('记录里有分析后才能生成。', cx, cy);
    ctx.textAlign = 'left';
    return;
  }
  const n = metrics.length;
  const point = (index, scale = 1) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / n;
    return [cx + Math.cos(angle) * radius * scale, cy + Math.sin(angle) * radius * scale];
  };
  for (const scale of [0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    metrics.forEach((_, index) => { const [x, y] = point(index, scale); index ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(60,47,42,.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  metrics.forEach((_, index) => {
    const [x, y] = point(index, 1);
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.strokeStyle = 'rgba(60,47,42,.10)'; ctx.stroke();
  });
  ctx.beginPath();
  metrics.forEach((metric, index) => { const [x, y] = point(index, metric.value / 100); index ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = 'rgba(61,124,119,.24)';
  ctx.strokeStyle = '#c58f39';
  ctx.lineWidth = 2;
  ctx.fill(); ctx.stroke();
  metrics.forEach((metric, index) => {
    const [x, y] = point(index, metric.value / 100);
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fillStyle = '#c58f39'; ctx.fill();
    const [lx, ly] = point(index, 1.16);
    ctx.fillStyle = '#3c2f2a';
    ctx.font = '20px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(metric.label, lx, ly);
    ctx.fillStyle = '#b07b38';
    ctx.font = '15px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText(String(metric.value), lx, ly + 20);
  });
  ctx.textAlign = 'left';
}
function drawReportDonutCanvas(ctx, rows, total, cx, cy, radius) {
  const palette = ['#d6a552', '#9cb8ad', '#7f9f9b', '#b78a69', '#8a9a8e', '#c1a37d'];
  const sum = rows.reduce((acc, row) => acc + row[1], 0) || 1;
  const base = total || sum;
  let start = -Math.PI / 2;
  rows.forEach(([key, count], index) => {
    const angle = (count / base) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, start, start + angle);
    ctx.strokeStyle = palette[index % palette.length];
    ctx.lineWidth = 23;
    ctx.stroke();
    start += angle;
  });
  ctx.fillStyle = '#3c2f2a';
  ctx.font = '42px "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(total), cx, cy + 8);
  ctx.fillStyle = 'rgba(60,47,42,.52)';
  ctx.font = '14px "PingFang SC", sans-serif';
  ctx.fillText('条记录', cx, cy + 30);
  ctx.textAlign = 'left';
}
function drawReportLineCanvas(ctx, range, entries, x, y, width, height) {
  const buckets = reportTrendBuckets(range, entries, reportPeriod);
  if (!buckets.some((bucket) => bucket.value !== null)) {
    ctx.fillStyle = 'rgba(60,47,42,.55)';
    ctx.font = '18px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('这一时段还没有可统计的强度数据（只来自已分析的记录）。', x + width / 2, y + height / 2);
    ctx.textAlign = 'left';
    return;
  }
  const left = x, top = y, innerW = width, innerH = height;
  const xAt = (index) => left + (buckets.length === 1 ? innerW / 2 : (index / (buckets.length - 1)) * innerW);
  const yAt = (value) => top + (1 - (value - 1) / 4) * innerH;
  ctx.font = '13px "PingFang SC", sans-serif';
  for (let value = 1; value <= 5; value++) {
    const yy = yAt(value);
    ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(left + innerW, yy); ctx.strokeStyle = 'rgba(60,47,42,.10)'; ctx.stroke();
    ctx.fillStyle = 'rgba(60,47,42,.42)';
    ctx.fillText(String(value), left - 20, yy + 4);
  }
  const points = buckets.map((bucket, index) => bucket.value === null ? null : [xAt(index), yAt(bucket.value)]).filter(Boolean);
  if (points.length) {
    ctx.beginPath();
    points.forEach(([px, py], index) => index ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
    ctx.strokeStyle = '#3d7c77'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round'; ctx.stroke();
  }
  buckets.forEach((bucket, index) => {
    const bx = xAt(index);
    if (bucket.value !== null) {
      ctx.beginPath(); ctx.arc(bx, yAt(bucket.value), 4.5, 0, Math.PI * 2); ctx.fillStyle = '#c58f39'; ctx.fill();
    }
    ctx.fillStyle = 'rgba(60,47,42,.45)'; ctx.font = '12px "PingFang SC", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(bucket.label, bx, top + innerH + 25);
  });
  ctx.textAlign = 'left';
}
async function exportReportCard() {
  if (!reportStatsCache?.entries.length) { showToast('先记录一条，再导出报告'); return; }
  const { range, stats, entries } = reportStatsCache;
  try { if (document.fonts?.ready) await document.fonts.ready; } catch (e) {}
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1440;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f7efe1'; ctx.fillRect(0, 0, 1080, 1440);
  ctx.strokeStyle = 'rgba(177,132,72,.34)'; ctx.lineWidth = 2; ctx.strokeRect(30, 30, 1020, 1380);
  ctx.fillStyle = 'rgba(61,124,119,.72)'; ctx.font = '600 16px "PingFang SC", sans-serif'; ctx.fillText('天气台 · 报告', 72, 86);
  ctx.fillStyle = '#3c2f2a'; ctx.font = '46px "Songti SC", serif'; ctx.fillText(reportLabel(reportPeriod, range), 72, 142);
  ctx.fillStyle = 'rgba(60,47,42,.58)'; ctx.font = '20px "PingFang SC", sans-serif';
  const avgLabel = stats.avgIntensity !== null ? stats.avgIntensity.toFixed(1) : '—';
  ctx.fillText(`${stats.entries} 条记录 · ${stats.days} 天 · 平均强度 ${avgLabel}（${intensityCoverageText(stats)}） · +${stats.newCards} 张新卡`, 72, 178);
  ctx.strokeStyle = 'rgba(60,47,42,.12)'; ctx.beginPath(); ctx.moveTo(72, 204); ctx.lineTo(1008, 204); ctx.stroke();

  ctx.fillStyle = '#3c2f2a'; ctx.font = '600 20px "PingFang SC", sans-serif'; ctx.fillText('情绪六维', 72, 254);
  ctx.fillStyle = 'rgba(60,47,42,.44)'; ctx.font = '12px "PingFang SC", sans-serif'; ctx.fillText('来自已分析记录', 72, 276);
  drawReportRadarCanvas(ctx, entries, 290, 470, 150);
  const exportRadarMetrics = reportRadarMetrics(entries);
  if (exportRadarMetrics.length) {
    ctx.fillStyle = 'rgba(60,47,42,.48)'; ctx.font = '13px "PingFang SC", sans-serif';
    ctx.fillText(radarSourceNote(exportRadarMetrics), 72, 678, 480);
  }

  ctx.fillStyle = '#3c2f2a'; ctx.font = '600 20px "PingFang SC", sans-serif'; ctx.fillText('天气分布', 680, 254);
  ctx.fillStyle = 'rgba(60,47,42,.44)'; ctx.font = '12px "PingFang SC", sans-serif'; ctx.fillText('按天气统计', 680, 276);
  const exportDonutRows = donutRowsFor(stats.weather);
  drawReportDonutCanvas(ctx, exportDonutRows, stats.entries, 780, 440, 84);
  ctx.font = '15px "PingFang SC", sans-serif';
  exportDonutRows.forEach(([key, count], index) => {
    const yy = 570 + index * 26;
    ctx.fillStyle = ['#d6a552', '#9cb8ad', '#7f9f9b', '#b78a69', '#8a9a8e', '#c1a37d'][index % 6];
    ctx.beginPath(); ctx.arc(696, yy - 5, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(60,47,42,.68)'; ctx.fillText(`${key === '其他' ? '其他' : (VARIANTS[key]?.label || key)}  ${count}`, 712, yy);
  });

  ctx.fillStyle = '#3c2f2a'; ctx.font = '600 20px "PingFang SC", sans-serif'; ctx.fillText(reportPeriod === 'week' ? '7 日情绪' : reportPeriod === 'month' ? '周度情绪' : '月度情绪', 72, 716);
  ctx.fillStyle = 'rgba(60,47,42,.44)'; ctx.font = '12px "PingFang SC", sans-serif'; ctx.fillText('强度 1–5', 72, 738);
  drawReportLineCanvas(ctx, range, entries, 110, 790, 850, 150);

  ctx.fillStyle = '#3c2f2a'; ctx.font = '600 20px "PingFang SC", sans-serif'; ctx.fillText('天气台总结', 72, 1058);
  const narrative = reportNarrative?.key === range.key ? reportNarrative.data : null;
  const summary = narrative?.summary || reportSummaryText(stats);
  ctx.fillStyle = 'rgba(61,94,87,.82)'; ctx.font = '21px "Songti SC", serif';
  drawWrappedText(ctx, summary, 72, 1100, 900, 34, 4);
  ctx.fillStyle = 'rgba(60,47,42,.45)'; ctx.font = '13px "PingFang SC", sans-serif';
  const scene = SCENES[stats.scene[0]?.[0]]?.label || '—';
  const phase = TIME_PHASES[stats.phase[0]?.[0]]?.label || '—';
  ctx.fillText(`最常去：${scene} · 最常记录：${phase} · 把每一天留成一场天气`, 72, 1350);
  canvas.toBlob((result) => {
    if (!result) return;
    const url = URL.createObjectURL(result);
    const a = document.createElement('a');
    a.href = url;
    a.download = `天气台_${range.startKey}_${reportPeriod}_报告.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, 'image/png', 0.96);
  logUsage('report_exported');
  showToast('正在生成报告卡…');
}
function switchLibraryTab(tab) {
  activeLibraryTab = tab;
  libraryTabs.forEach((button) => button.classList.toggle('is-active', button.dataset.library === tab));
  for (const [key, panel] of Object.entries(libraryPanels)) {
    if (panel) panel.hidden = key !== tab;
  }
  if (tab === 'diary') renderArchive();
  if (tab === 'cards') renderCardCollection({ animate: !cardCollectionAnimated });
  if (tab === 'reports') renderReport({ animate: !reportAnimated });
  if (tab === 'reports') logUsage('report_opened');
}
function openArchive() {
  if (!archiveDrawer) return;
  if (sheetOpen) closeMoodSheet();
  if (settingsOpen) closeSettings();
  closeEntryDetail();
  closeCardDetail();
  renderArchive();
  renderCardCollection();
  showOverlay();
  overlayEl.classList.add('is-open');
  openModalLayer('archive-drawer', {
    opener: archiveEntryBtn,
    initialFocus: () => focusablesIn(archiveDrawer)[0] || archiveDrawer.querySelector('#archive-close'),
  });
  archiveDrawer.classList.add('is-open');
  archiveOpen = true;
  updateProductUI();
  switchLibraryTab(activeLibraryTab);
}

function closeArchive() {
  if (!archiveOpen) return;
  archiveOpen = false;
  closeModalLayer('archive-drawer');
  overlayEl.classList.remove('is-open');
  scheduleOverlayHide();
}
function previewArchiveEntry(entry) {
  viewingMoodId = entry.id;
  if (entry.sceneId && SCENES[entry.sceneId]) switchScene(entry.sceneId);
  if (Number.isFinite(entry.timeMinutes)) setTimeMinutes(entry.timeMinutes, 'manual');
  Object.assign(weatherValues[entry.weather], entry.controls || {});
  if (state.weather !== entry.weather) setWeather(entry.weather);
  applyWeatherControls();
  closeArchive();
  updateProductUI();
  showToast(`回到 ${formatMoodDate(entry.date)} 的天气`);
}
function returnToToday() {
  viewingMoodId = null;
  const today = getTodayMood();
  // T2: restore the full view from today's latest record and persist it so refresh matches.
  const view = today
    ? viewFromEntry(today)
    : {
        version: 1, savedAt: Date.now(), entryId: '',
        sceneId: 'cloud', weather: 'classic',
        timeMinutes: localMinutes(), timeMode: 'auto', timePhase: timePhaseFor(localMinutes()),
        controls: {},
      };
  if (!IS_DEMO) saveCurrentView(view);
  applyStartupView(view);
  updateProductUI();
  showToast('回到今天');
}

const QUOTE_BY_EMOTION = {
  开心: { text: '春风得意马蹄疾，一日看尽长安花。', author: '孟郊', source: '《登科后》' },
  雀跃: { text: '白日放歌须纵酒，青春作伴好还乡。', author: '杜甫', source: '《闻官军收河南河北》' },
  平静: { text: '行到水穷处，坐看云起时。', author: '王维', source: '《终南别业》' },
  累: { text: '晨兴理荒秽，带月荷锄归。', author: '陶渊明', source: '《归园田居·其三》' },
  烦: { text: '抽刀断水水更流，举杯消愁愁更愁。', author: '李白', source: '《宣州谢朓楼饯别校书叔云》' },
  难过: { text: '问君能有几多愁？恰似一江春水向东流。', author: '李煜', source: '《虞美人》' },
  委屈: { text: '大道如青天，我独不得出。', author: '李白', source: '《行路难·其二》' },
  焦虑: { text: '停杯投箸不能食，拔剑四顾心茫然。', author: '李白', source: '《行路难·其一》' },
  孤独: { text: '深林人不知，明月来相照。', author: '王维', source: '《竹里馆》' },
  愤怒: { text: '怒发冲冠，凭栏处、潇潇雨歇。', author: '岳飞', source: '《满江红·写怀》' },
  麻木: { text: '花看半开，酒饮微醉。', author: '洪应明', source: '《菜根谭》' },
  说不清: { text: '不识庐山真面目，只缘身在此山中。', author: '苏轼', source: '《题西林壁》' },
};
function sceneLineFor(entry) {
  const scene = entry.sceneId || 'cloud';
  const weather = entry.weather || 'classic';
  const lines = {
    cloud: {
      default: '云层压得很低，石阶还带着光。',
      rain: '雨落在石阶上，门灯还亮着。',
      snow: '台地积了一层雪，塔顶很安静。',
      fog: '云和雾连在一起，远处的台阶变淡了。',
      wind: '风从台阶穿过，云被推向一边。',
      storm: '闪电照亮塔顶，雨打在石阶上。',
    },
    canopy: {
      default: '树冠把风挡住了，窗里还有光。',
      rain: '雨链在滴水，树叶被雨打得发亮。',
      snow: '树冠托着一层雪，草地安静下来。',
      fog: '树干在雾里变淡，小屋只剩轮廓。',
      wind: '整片树冠在摇，叶子翻出浅色。',
      storm: '树冠被风压低，雨链在响。',
    },
    dune: {
      default: '沙纹在移动，营火还没有灭。',
      rain: '沙面被雨压暗，水池有了涟漪。',
      snow: '沙丘上有一层薄雪，仙人掌顶着雪。',
      fog: '远处的沙脊消失，帐篷只剩轮廓。',
      wind: '风滚草经过，沙纹在跑。',
      storm: '沙被风卷起来，营火在风里摇。',
    },
    tundra: {
      default: '雪落在石屋上，冻湖很安静。',
      rain: '冻湖有了涟漪，石屋的墙变深。',
      snow: '雪原没有声音，石屋的窗亮着。',
      fog: '石屋只剩轮廓，风铃很轻。',
      wind: '草浪在动，风铃在响。',
      storm: '雪被风卷起来，石屋的灯很暖。',
    },
    cliff: {
      default: '海面有金色反光，灯塔刚亮起来。',
      rain: '海面被雨打亮，灯塔的光更明显。',
      snow: '沙滩上有一层雪，棕榈叶托着雪。',
      fog: '海平线消失了，灯塔只剩一圈光。',
      wind: '棕榈叶在响，浪一层层推上来。',
      storm: '浪打在礁石上，灯塔扫过雨幕。',
    },
  };
  const set = lines[scene] || lines.cloud;
  return set[['rain','snow','fog','wind','storm'].includes(weather) ? weather : 'default'] || set.default;
}
function quoteForEntry(entry) {
  const emotion = entry?.ai?.primary || entry?.selectedEmotion || '说不清';
  return QUOTE_BY_EMOTION[emotion] || QUOTE_BY_EMOTION['说不清'];
}
// T6B: text + author + source always come from the SAME map entry so they cannot mismatch.
function quoteMetaFor(entry) {
  const fallback = quoteForEntry(entry);
  const text = entry?.signatureQuote || fallback.text;
  const match = Object.values(QUOTE_BY_EMOTION).find((item) => item.text === text);
  if (match) return { text, author: match.author, source: match.source };
  if (entry?.signatureQuoteAuthor || entry?.signatureQuoteSource) {
    return { text, author: entry.signatureQuoteAuthor || '', source: entry.signatureQuoteSource || '' };
  }
  return { text, author: fallback.text === text ? fallback.author : '', source: fallback.text === text ? fallback.source : '' };
}

function captureSceneForCard(w, h, entry = null) {
  // The card must use the exact live frame. Do not switch scenes, re-light or re-render.
  const source = renderer.domElement;
  if (!source) return null;
  // Ensure the current frame exists without changing scene, camera or lighting.
  renderer.render(scene, camera);
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const ctx = out.getContext('2d');
  const sw = source.width;
  const sh = source.height;
  if (!sw || !sh) return null;
  // cover-crop the live canvas into the plaque window
  const scale = Math.max(w / sw, h / sh);
  const cw = w / scale;
  const ch = h / scale;
  const sx = Math.max(0, (sw - cw) / 2);
  const sy = Math.max(0, (sh - ch) / 2);
  ctx.drawImage(source, sx, sy, cw, ch, 0, 0, w, h);
  return out;
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const lines = wrapTextLines(ctx, text, maxWidth, maxLines);
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight));
}
function wrapTextLines(ctx, text, maxWidth, maxLines = 3) {
  const chars = [...text];
  const noStart = '，。、；：！？）》”』】…';
  const lines = [];
  let line = '';
  for (const char of chars) {
    const test = line + char;
    if (ctx.measureText(test).width > maxWidth && line) {
      if (noStart.includes(char)) {
        line = test;
        continue;
      }
      lines.push(line);
      line = char;
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = kept[maxLines - 1].slice(0, -1) + '…';
    return kept;
  }
  return lines;
}
function cardLuminance(hex) {
  const rgb = hexToRgb(hex);
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}
function cardPalette(entry) {
  const theme = cardThemeFor(entry);
  const dark = cardLuminance(theme.bgMid) < 0.48;
  return {
    ...theme,
    dark,
    ink: dark ? '#f8ecda' : '#2f3733',
    muted: dark ? 'rgba(248,236,218,.66)' : 'rgba(47,55,51,.58)',
    line: dark ? 'rgba(248,236,218,.28)' : 'rgba(47,55,51,.22)',
    paper: '#fbf3e4',
  };
}
function drawCardBackdrop(ctx, theme, W, H) {
  const grad = ctx.createLinearGradient(0, 0, W * 0.25, H);
  grad.addColorStop(0, theme.bgTop);
  grad.addColorStop(0.55, theme.bgMid);
  grad.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // paper grain + soft vignette
  ctx.globalAlpha = 0.035;
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#ffffff' : '#2b2b25';
    ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1);
  }
  ctx.globalAlpha = 1;
  const vignette = ctx.createRadialGradient(W / 2, H * 0.4, W * 0.2, W / 2, H * 0.5, W * 0.85);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(10,16,18,.22)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, H);
}
function drawCardFrame(ctx, W, H, palette) {
  ctx.strokeStyle = palette.line;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.strokeStyle = palette.glow;
  ctx.globalAlpha = 0.8;
  ctx.strokeRect(46, 46, W - 92, H - 92);
  ctx.globalAlpha = 1;
  // corner ticks
  ctx.strokeStyle = palette.ink;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1;
  const corners = [[46,46,1,1],[W-46,46,-1,1],[46,H-46,1,-1],[W-46,H-46,-1,-1]];
  for (const [x,y,dx,dy] of corners) {
    ctx.beginPath(); ctx.moveTo(x,y+dy*11); ctx.lineTo(x,y); ctx.lineTo(x+dx*11,y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function archPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}
function paperCutPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x, y + h);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
}
function vellumPath(ctx, x, y, w, h) {
  ctx.beginPath();
  ctx.moveTo(x, y + 18);
  for (let i = 0; i <= 24; i++) {
    const px = x + (w * i) / 24;
    const py = y + Math.sin(i * 0.8) * 5;
    ctx.lineTo(px, py);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}
function paperBase(ctx, W, H) {
  ctx.fillStyle = '#fbf3e4';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.035;
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#6b5a43' : '#ffffff';
    ctx.fillRect(Math.random() * W, Math.random() * H, 1, 1);
  }
  ctx.restore();
  const edge = ctx.createRadialGradient(W / 2, H * 0.45, W * 0.2, W / 2, H * 0.45, W * 0.82);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(80,60,40,.10)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);
}
function drawCutoutMotif(ctx, entry, x, y, w, h, accent) {
  const scene = entry.sceneId || 'cloud';
  ctx.save();
  ctx.strokeStyle = '#c9a15e';
  ctx.fillStyle = '#fbf3e4';
  ctx.lineWidth = 1.5;
  if (scene === 'cloud') {
    for (const [dx,dy,r] of [[0,0,34],[34,-12,28],[-30,8,22]]) {
      ctx.beginPath(); ctx.arc(x+dx,y+dy,r,0,Math.PI*2); ctx.fill(); ctx.stroke();
    }
  } else if (scene === 'canopy') {
    for (let i=0;i<3;i++) {
      ctx.save(); ctx.translate(x+i*26,y-i*10); ctx.rotate(-0.45+i*0.2);
      ctx.beginPath(); ctx.ellipse(0,0,28,11,0,0,Math.PI*2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  } else if (scene === 'dune') {
    ctx.beginPath(); ctx.moveTo(x-40,y); ctx.quadraticCurveTo(x,y-55,x+75,y); ctx.stroke();
  } else if (scene === 'tundra') {
    for (let i=0;i<3;i++) { ctx.beginPath(); ctx.arc(x+i*28,y-10-i*8,18,Math.PI,0); ctx.fill(); ctx.stroke(); }
  } else {
    for (let i=0;i<3;i++) { ctx.beginPath(); ctx.arc(x+i*30,y-8,24,Math.PI*0.15,Math.PI*0.85); ctx.stroke(); }
  }
  ctx.restore();
}
const DECOR_IMAGES = {};
const ASSET_BASE = import.meta.env.BASE_URL || '/';
const DECOR_SOURCES = {
  cloudTrail: `${ASSET_BASE}decor/cloud-trail.png`,
  cloudScroll: `${ASSET_BASE}decor/cloud-scroll.png`,
  canopyLeaf: `${ASSET_BASE}decor/canopy-leaf.png`,
  canopyVine: `${ASSET_BASE}decor/canopy-vine.png`,
  duneGrass: `${ASSET_BASE}decor/dune-grass.png`,
  duneRock: `${ASSET_BASE}decor/dune-rock.png`,
  tundraGrass: `${ASSET_BASE}decor/tundra-grass.png`,
  tundraIce: `${ASSET_BASE}decor/tundra-ice.png`,
  cliffWave: `${ASSET_BASE}decor/cliff-wave.png`,
  cliffSeaweed: `${ASSET_BASE}decor/cliff-seaweed.png`,
  cliffShell: `${ASSET_BASE}decor/cliff-shell.png`,
};
for (const [key, src] of Object.entries(DECOR_SOURCES)) {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  DECOR_IMAGES[key] = img;
}
const DECOR_READY = Promise.all(Object.entries(DECOR_IMAGES).map(([key, img]) => new Promise((resolve) => {
  if (img.complete) return resolve();
  img.onload = () => resolve();
  img.onerror = () => resolve();
})));
function drawDecorImage(ctx, key, x, y, w, h, rotation = 0) {
  const img = DECOR_IMAGES[key];
  if (!img || !img.complete || !img.naturalWidth) return false;
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(rotation);
  ctx.shadowColor = 'rgba(60,45,30,.22)';
  ctx.shadowBlur = 11;
  ctx.shadowOffsetY = 5;
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
  return true;
}
function drawScenePattern(ctx, entry, sx, sy, sw, sh, gold, alpha) {
  const scene = entry.sceneId || 'cloud';
  ctx.save();
  // warm gold haze, always behind the island
  const wash = ctx.createRadialGradient(sx + sw * 0.45, sy + sh * 0.45, 20, sx + sw * 0.45, sy + sh * 0.45, sw * 0.8);
  wash.addColorStop(0, 'rgba(201,161,94,.10)');
  wash.addColorStop(0.55, 'rgba(201,161,94,.035)');
  wash.addColorStop(1, 'rgba(201,161,94,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(sx, sy, sw, sh);

  const grad = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
  grad.addColorStop(0, gold);
  grad.addColorStop(0.5, '#D8B678');
  grad.addColorStop(1, gold);
  ctx.strokeStyle = grad;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.35;
  if (scene === 'cloud') {
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(sx + sw / 2, sy + sh + 90 + i * 34, sw * 0.52 - i * 24, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(sx + sw * 0.5, sy + sh * 0.38, 80 + i * 28, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
  } else if (scene === 'canopy') {
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.08 + i * 30, sy + sh * 0.16);
      ctx.quadraticCurveTo(sx + sw * 0.42, sy + sh * 0.42 + i * 18, sx + sw * 0.83, sy + sh * 0.78);
      ctx.stroke();
    }
  } else if (scene === 'dune') {
    for (let i = 0; i < 8; i++) {
      const yy = sy + sh * 0.40 + i * 38;
      ctx.beginPath();
      ctx.moveTo(sx - 12, yy);
      ctx.bezierCurveTo(sx + sw * 0.26, yy - 26, sx + sw * 0.56, yy + 28, sx + sw + 12, yy - 10);
      ctx.stroke();
    }
  } else if (scene === 'tundra') {
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(sx + sw * 0.5, sy + sh * 0.78, sw * 0.24 + i * 30, 18 + i * 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.15 + i * 32, sy + sh * 0.2);
      ctx.lineTo(sx + sw * 0.45 + i * 32, sy + sh * 0.7);
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(sx + sw * 0.45, sy + sh * 0.82, 60 + i * 34, Math.PI * 1.03, Math.PI * 1.97);
      ctx.stroke();
    }
  }
  // short foil strokes give the large arcs a textured, hand-cut feel
  ctx.globalAlpha = alpha * 0.85;
  for (let i = 0; i < 9; i++) {
    const px = sx + sw * (0.08 + (i * 0.11) % 0.82);
    const py = sy + sh * (0.32 + (i * 0.17) % 0.48);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + 18 + (i % 3) * 9, py - 4 - (i % 2) * 5);
    ctx.stroke();
  }
  ctx.globalAlpha = Math.min(0.32, alpha * 1.35);
  ctx.fillStyle = '#E2C184';
  const dots = [[0.12,0.22],[0.18,0.68],[0.28,0.82],[0.36,0.18],[0.43,0.52],[0.52,0.76],[0.58,0.24],[0.64,0.62],[0.72,0.42],[0.78,0.72],[0.86,0.28],[0.9,0.58]];
  dots.forEach(([dx,dy], i) => {
    const px = sx + sw * dx, py = sy + sh * dy;
    // keep the right-top emblem area quieter
    if (px > sx + sw * 0.62 && py < sy + sh * 0.3) return;
    ctx.beginPath(); ctx.arc(px, py, i % 3 === 0 ? 1.6 : 1, 0, Math.PI * 2); ctx.fill();
  });
  ctx.restore();
}
function drawPaperCluster(ctx, entry, x, y, s, accent) {
  const scene = entry.sceneId || 'cloud';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.shadowColor = 'rgba(70,50,35,.22)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#fbf3e4';
  ctx.strokeStyle = '#c9a15e';
  ctx.lineWidth = 1.4;
  if (scene === 'cloud') {
    for (const [dx,dy,r] of [[0,0,26],[27,-9,21],[-22,8,17],[10,12,15]]) {
      ctx.beginPath(); ctx.arc(dx,dy,r,0,Math.PI*2); ctx.fill(); ctx.stroke();
    }
  } else if (scene === 'canopy') {
    for (let i=0;i<4;i++) {
      ctx.save(); ctx.rotate(-0.55+i*0.24);
      ctx.beginPath(); ctx.ellipse(i*17, -i*5, 27, 10, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  } else if (scene === 'dune') {
    for (let i=0;i<4;i++) {
      ctx.beginPath(); ctx.moveTo(-10+i*9, 0); ctx.quadraticCurveTo(i*10, -34-i*7, 8+i*9, -54-i*5); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, 8, 28, 9, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  } else if (scene === 'tundra') {
    ctx.beginPath(); ctx.ellipse(0, 5, 35, 15, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
    for (let i=0;i<3;i++) {
      ctx.beginPath(); ctx.moveTo(-15+i*14, -2); ctx.lineTo(-15+i*14, -24-i*4); ctx.stroke();
    }
  } else {
    for (let i=0;i<3;i++) {
      ctx.beginPath(); ctx.arc(0,0,18+i*11,Math.PI*0.1,Math.PI*0.9); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, 4, 25, 9, 0, 0, Math.PI*2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
function textOverlap(a, b) {
  const clean = (s) => String(s || '').replace(/[^\u4e00-\u9fa5A-Za-z0-9]/g, '');
  const make = (s) => {
    const t = clean(s); const set = new Set();
    for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2));
    return set;
  };
  const A = make(a), B = make(b);
  if (!A.size || !B.size) return 0;
  let hit = 0;
  for (const x of A) if (B.has(x)) hit++;
  return hit / Math.min(A.size, B.size);
}
const CARD_ART_CACHE = new Map();
const CARD_ART_CACHE_LIMIT = 12;
const CARD_ART_THUMB_CACHE = new Map();
const CARD_ART_THUMB_CACHE_LIMIT = 24;

function loadImageSource(url) {
  return new Promise((resolve) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function loadCardThumb(card) {
  if (CARD_ART_THUMB_CACHE.has(card.id)) {
    const cached = CARD_ART_THUMB_CACHE.get(card.id);
    CARD_ART_THUMB_CACHE.delete(card.id);
    CARD_ART_THUMB_CACHE.set(card.id, cached);
    return cached;
  }
  const promise = loadImageSource(card.thumb || card.image);
  CARD_ART_THUMB_CACHE.set(card.id, promise);
  while (CARD_ART_THUMB_CACHE.size > CARD_ART_THUMB_CACHE_LIMIT) {
    CARD_ART_THUMB_CACHE.delete(CARD_ART_THUMB_CACHE.keys().next().value);
  }
  return promise;
}

function loadCardArtForEntry(entry) {
  const card = cardFor(entry);
  if (!card?.image) return Promise.resolve(null);
  if (CARD_ART_CACHE.has(card.id)) {
    const cached = CARD_ART_CACHE.get(card.id);
    CARD_ART_CACHE.delete(card.id);
    CARD_ART_CACHE.set(card.id, cached);
    return cached;
  }
  const promise = loadImageSource(card.image)
    .then((image) => image || loadCardThumb(card))
    .then((image) => {
      // Never keep a thumbnail in the full-art slot; a later online attempt should retry full art.
      if (!image || image.naturalWidth < 1000) CARD_ART_CACHE.delete(card.id);
      return image;
    });
  CARD_ART_CACHE.set(card.id, promise);
  while (CARD_ART_CACHE.size > CARD_ART_CACHE_LIMIT) {
    CARD_ART_CACHE.delete(CARD_ART_CACHE.keys().next().value);
  }
  return promise;
}

function hasHighResolutionArt(image) {
  return Boolean(image && image.naturalWidth >= 1000);
}

function drawImageCover(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawW = image.naturalWidth * scale;
  const drawH = image.naturalHeight * scale;
  ctx.drawImage(image, x + (width - drawW) / 2, y + (height - drawH) / 2, drawW, drawH);
}
const CARD_CONTROL_LABELS = {
  sun: '日光', haze: '薄雾', bloom: '花开', wind: '风', cloud: '云量', soft: '柔光',
  gloom: '阴云', gust: '阵风', rain: '雨', wet: '湿度', mist: '雾', density: '雾浓度',
  height: '雾高', drift: '雾移', snow: '雪', accum: '积雪', lightning: '闪电', thunder: '雷声',
};
function cardParamLine(entry) {
  const emotion = entry?.ai?.primary || entry?.selectedEmotion || '说不清';
  const intensity = entry?.ai?.intensity || Math.max(1, Math.min(5, Math.round(moodPrimaryValue(entry) / 20)));
  const controls = entry?.controls || weatherValues[entry?.weather] || {};
  const order = WEATHER_CONTROLS[entry?.weather] || WEATHER_CONTROLS.classic || [];
  const parts = [`情绪 ${emotion} ${intensity}/5`];
  for (const control of order) {
    const value = Number(controls[control.id]);
    if (Number.isFinite(value)) parts.push(`${CARD_CONTROL_LABELS[control.id] || control.label} ${Math.round(value * 100)}`);
  }
  return parts.join(' · ');
}
function drawCardFront(entry, cardArt = null) {
  const W = 1080, H = 1560, ART_H = 1440;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  paperBase(ctx, W, H);

  // Full card illustration: exact 3:4, never cropped or overlaid.
  if (cardArt && cardArt.complete && cardArt.naturalWidth) {
    ctx.drawImage(cardArt, 0, 0, W, ART_H);
  } else {
    const fallback = captureSceneForCard(W, ART_H, entry);
    if (fallback) ctx.drawImage(fallback, 0, 0, W, ART_H);
  }

  // Separate paper area below the artwork.
  ctx.fillStyle = '#f7efe1';
  ctx.fillRect(0, ART_H, W, H - ART_H);
  ctx.strokeStyle = 'rgba(177,132,72,.62)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, ART_H + 1); ctx.lineTo(W, ART_H + 1); ctx.stroke();

  const meta = quoteMetaFor(entry);
  const quote = meta.text;
  ctx.fillStyle = '#2d3733';
  ctx.font = '400 26px "LXGW WenKai TC", "Kaiti SC", "STKaiti", serif';
  ctx.textAlign = 'center';
  const quoteLines = wrapTextLines(ctx, quote, W - 128, 2);
  quoteLines.forEach((line, index) => ctx.fillText(line, W / 2, ART_H + 34 + index * 30));

  const byline = [meta.author, meta.source].filter(Boolean).join(' ');
  if (byline) {
    ctx.fillStyle = 'rgba(45,55,51,.55)';
    ctx.font = '400 12px "PingFang SC", "Noto Sans SC", sans-serif';
    ctx.fillText(`—— ${byline}`, W / 2, ART_H + (quoteLines.length > 1 ? 84 : 74), W - 128);
  }

  ctx.fillStyle = 'rgba(45,55,51,.60)';
  ctx.font = '400 10.5px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText(cardParamLine(entry), W / 2, H - 13, W - 128);
  ctx.textAlign = 'left';
  return canvas;
}
function drawCardBack(entry) {
  const W = 1080, H = 1620;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const p = cardPalette(entry);
  drawCardBackdrop(ctx, p, W, H);
  drawCardFrame(ctx, W, H, p);

  // paper panel
  ctx.fillStyle = 'rgba(251,243,228,.94)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(62, 62, W - 124, H - 124, 18); else ctx.rect(62, 62, W - 124, H - 124);
  ctx.fill();
  ctx.strokeStyle = 'rgba(47,55,51,.18)';
  ctx.stroke();

  const ink = '#2f3733', muted = 'rgba(47,55,51,.55)', accent = p.accent;
  const scene = SCENES[entry.sceneId] || SCENES.cloud;
  const phase = TIME_PHASES[entry.timePhase || timePhaseFor(entry.timeMinutes ?? 720)];
  const time = Number.isFinite(entry.timeMinutes) ? formatClock(entry.timeMinutes) : '—';
  const weather = VARIANTS[entry.weather] || VARIANTS.classic;
  ctx.fillStyle = muted;
  ctx.font = '600 16px ui-sans-serif, -apple-system, sans-serif';
  ctx.fillText('天气台 / ' + (entry.date || '').replaceAll('-', '.'), 100, 118);
  ctx.fillStyle = ink;
  ctx.font = '500 42px "Songti SC", "Noto Serif SC", serif';
  ctx.fillText('今天的观测', 100, 180);
  ctx.strokeStyle = 'rgba(47,55,51,.18)';
  ctx.beginPath(); ctx.moveTo(100, 208); ctx.lineTo(W - 100, 208); ctx.stroke();

  const rows = [
    ['情绪', `${entry.ai?.primary || entry.selectedEmotion || '说不清'} · ${entry.ai?.intensity || Math.max(1, Math.min(5, Math.round(moodPrimaryValue(entry) / 20)))}/5`],
    ['场景', scene.label],
    ['天气', `${weather.label} · ${phase.label} · ${time}`],
  ];
  ctx.font = '15px ui-sans-serif, -apple-system, sans-serif';
  rows.forEach(([k, v], i) => {
    const y = 260 + i * 44;
    ctx.fillStyle = muted; ctx.fillText(k, 100, y);
    ctx.fillStyle = ink; ctx.fillText(v, 200, y);
  });

  let y = 430;
  const section = (label, body, lines = 2) => {
    ctx.fillStyle = accent;
    ctx.font = '600 14px ui-sans-serif, -apple-system, sans-serif';
    ctx.fillText(label, 100, y);
    y += 36;
    ctx.fillStyle = ink;
    ctx.font = '400 25px "Songti SC", "Noto Serif SC", serif';
    drawWrappedText(ctx, body, 100, y, W - 200, 37, lines);
    y += lines * 37 + 46;
  };
  section('我写下的', entry.note || entry.text || '今天没有留下文字。', 3);
  section('天气读到的', cardReading(entry), 2);

  ctx.fillStyle = accent;
  ctx.font = '600 14px ui-sans-serif, -apple-system, sans-serif';
  ctx.fillText('天气证据', 100, y);
  y += 36;
  ctx.font = '400 21px "Songti SC", "Noto Serif SC", serif';
  ctx.fillStyle = ink;
  cardEvidence(entry).forEach((item) => {
    ctx.fillText('· ' + item, 100, y);
    y += 32;
  });
  y += 28;
  ctx.fillStyle = accent;
  ctx.font = '600 14px ui-sans-serif, -apple-system, sans-serif';
  ctx.fillText('给明天的一句话', 100, y);
  y += 38;
  ctx.fillStyle = ink;
  ctx.font = '400 23px "Songti SC", "Noto Serif SC", serif';
  ctx.fillText(tomorrowLineFor(entry), 100, y);

  if (entry.tags?.length) {
    ctx.fillStyle = muted;
    ctx.font = '15px ui-sans-serif, -apple-system, sans-serif';
    ctx.fillText(entry.tags.slice(0,3).map((t) => '#' + t).join('  '), 100, H - 180);
  }
  ctx.strokeStyle = 'rgba(47,55,51,.18)';
  ctx.beginPath(); ctx.moveTo(100, H - 132); ctx.lineTo(W - 100, H - 132); ctx.stroke();
  ctx.fillStyle = muted;
  ctx.font = '13px ui-sans-serif, -apple-system, sans-serif';
  ctx.fillText('天气台', 100, H - 100);
  ctx.textAlign = 'right';
  ctx.fillText('把每一天留成一场天气', W - 100, H - 100);
  ctx.textAlign = 'left';
  return canvas;
}
async function exportMoodCard() {
  const entry = getTodayMood();
  if (!entry) return;
  // Export today's plaque from the current observation selection, then keep the record in sync.
  entry.sceneId = state.scene;
  entry.weather = state.weather;
  entry.timeMinutes = timeState.minutes;
  entry.timePhase = timeState.phase;
  entry.timeMode = timeState.mode;
  entry.cardId = cardIdFor(entry);
  entry.cardTheme = captureCardTheme();
  entry.controls = { ...weatherValues[state.weather] };
  saveMoods();
  showToast('正在生成纸雕签牌…');
  try {
    if (document.fonts?.load) await document.fonts.load('400 78px "LXGW WenKai TC"');
    if (document.fonts?.ready) await document.fonts.ready;
    await DECOR_READY;
  } catch (error) {}
  const cardArt = await loadCardArtForEntry(entry);
  if (!hasHighResolutionArt(cardArt)) {
    showToast('高清卡图未缓存 · 联网后再导出');
    return;
  }
  const canvas = drawCardFront(entry, cardArt);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 0.97));
  if (!blob) return;
  const base = `天气台_${entry.date}_${SCENES[entry.sceneId]?.label || '云台'}_${VARIANTS[entry.weather]?.label || '天气'}_签牌`;
  const file = new File([blob], `${base}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '天气台 · 情绪签牌', text: '我的天气签牌' });
      return;
    } catch (error) {}
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${base}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('手写签牌已生成');
}
if (exportCardBtn) exportCardBtn.addEventListener('click', exportMoodCard);
if (offlineDownloadBtn) offlineDownloadBtn.addEventListener('click', downloadFullOfflineDeck);
if (offlineClearBtn) offlineClearBtn.addEventListener('click', async () => {
  if (fullDownloadInProgress) return;
  await caches.delete(FULL_ART_CACHE);
  showToast('已清理完整离线卡册');
  renderOfflineCachePanel();
});

const OFFLINE_THUMB_CACHE = 'weather-station-thumbs-v1';
let thumbWarmStarted = false;
let thumbWarmScheduled = false;

function setOfflineCacheStatus(text) {
  if (storageStatus) storageStatus.textContent = text;
}

async function warmOfflineThumbs() {
  if (thumbWarmStarted || !navigator.onLine) return;
  if (navigator.connection?.saveData) return;
  if (['slow-2g', '2g'].includes(navigator.connection?.effectiveType)) return;
  thumbWarmStarted = true;
  try {
    const cache = await caches.open(OFFLINE_THUMB_CACHE);
    const urls = CARD_CATALOG.map((card) => card.thumb).filter(Boolean);
    let completed = 0;
    for (let index = 0; index < urls.length; index += 4) {
      if (!navigator.onLine) {
        thumbWarmStarted = false;
        return;
      }
      await Promise.allSettled(urls.slice(index, index + 4).map(async (url) => {
        const request = new Request(url);
        if (await cache.match(request)) return;
        const response = await fetch(url, { cache: 'no-store' });
        if (response.ok) await cache.put(request, response);
      }));
      completed = (await cache.keys()).length;
      setOfflineCacheStatus(`离线卡册准备中 · 缩略图 ${completed}/${urls.length}`);
      if (completed >= urls.length) break;
    }
    completed = (await cache.keys()).length;
    if (completed >= urls.length) {
      setOfflineCacheStatus(`离线卡册已就绪 · 缩略图 ${urls.length}/${urls.length}`);
    } else {
      thumbWarmStarted = false;
      setOfflineCacheStatus(`离线卡册部分就绪 · 缩略图 ${completed}/${urls.length} · 联网后继续`);
    }
  } catch (error) {
    thumbWarmStarted = false;
    setOfflineCacheStatus('离线卡册准备中断 · 联网后重试');
  }
}

function scheduleThumbWarmup() {
  if (thumbWarmScheduled) return;
  thumbWarmScheduled = true;
  const run = () => {
    thumbWarmScheduled = false;
    warmOfflineThumbs();
  };
  if ('requestIdleCallback' in window) {
    requestIdleCallback(run, { timeout: 4000 });
  } else {
    setTimeout(run, 1600);
  }
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL || '/'}sw.js`, { scope: import.meta.env.BASE_URL || '/', updateViaCache: 'none' })
      .then(() => scheduleThumbWarmup())
      .catch(() => {});
  });
  window.addEventListener('offline', () => {
    thumbWarmStarted = false;
    showToast('离线模式 · 记录与缩略图可用');
  });
  window.addEventListener('online', () => {
    showToast('已恢复联网');
    scheduleThumbWarmup();
  });
}
if (settingsBtn) settingsBtn.addEventListener('click', openSettings);
if (sceneCurrent) sceneCurrent.addEventListener('click', (event) => { event.stopPropagation(); toggleSceneMenu(); });
if (sceneMenuBackdrop) sceneMenuBackdrop.addEventListener('click', (event) => { event.stopPropagation(); closeSceneMenu(); });
if (sceneMenu) {
  sceneMenu.addEventListener('click', (event) => event.stopPropagation());
  if (sceneMenuClose) sceneMenuClose.addEventListener('click', closeSceneMenu);
  sceneOptions.forEach((option) => option.addEventListener('click', () => {
    if (!option.disabled) {
      // T3: HUD scene pick marks hand-ownership of the scene dimension for the current view.
      userScenePick = option.dataset.scene;
      switchScene(option.dataset.scene);
    }
  }));
}
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSceneMenu();
});
// Time picker
const timePill = document.querySelector('#time-pill');
const timePopover = document.querySelector('#time-popover');
const timeRange = document.querySelector('#time-range');
const timeAutoBtn = document.querySelector('#time-auto');
if (timePill && timePopover) {
  timePill.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = !timePopover.classList.contains('is-open');
    timePopover.classList.toggle('is-open', open);
    timePill.setAttribute('aria-expanded', String(open));
  });
  timePopover.addEventListener('click', (event) => event.stopPropagation());
}
if (timeRange) {
  timeRange.addEventListener('input', () => setTimeMinutes(Number(timeRange.value), 'manual'));
}
document.querySelectorAll('[data-time]').forEach((button) => {
  button.addEventListener('click', () => setTimeMinutes(Number(button.dataset.time), 'manual'));
});
if (timeAutoBtn) timeAutoBtn.addEventListener('click', () => {
  setTimeAuto();
  timePopover?.classList.remove('is-open');
  timePill?.setAttribute('aria-expanded', 'false');
});
document.addEventListener('click', () => {
  closeSceneMenu();
  timePopover?.classList.remove('is-open');
  timePill?.setAttribute('aria-expanded', 'false');
});
applyTimeUI();
// T5: home secondary panels — weather presets / decor tools / more (sound, reset, settings).
const homePanels = {
  'weather-panel': document.querySelector('#weather-panel'),
  'decor-panel': document.querySelector('#decor-panel'),
  'more-panel': document.querySelector('#more-panel'),
};
const homePanelButtons = {
  'weather-panel': document.querySelector('#weather-panel-btn'),
  'decor-panel': document.querySelector('#decor-panel-btn'),
  'more-panel': document.querySelector('#more-panel-btn'),
};
function closeHomePanels() {
  for (const id of Object.keys(homePanels)) {
    const panel = homePanels[id];
    if (panel) panel.hidden = true;
    const btn = homePanelButtons[id];
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
}
function toggleHomePanel(id) {
  const panel = homePanels[id];
  if (!panel) return;
  const willOpen = panel.hidden;
  closeHomePanels();
  panel.hidden = !willOpen;
  const btn = homePanelButtons[id];
  if (btn) btn.setAttribute('aria-expanded', String(willOpen));
  // T9 I4: each panel opens out of its own entry button.
  if (willOpen && panel.animate && !reducedMotion) {
    const trigger = btn ? btn.getBoundingClientRect() : panel.getBoundingClientRect();
    const rect = panel.getBoundingClientRect();
    panel.style.transformOrigin = `${Math.round(trigger.left + trigger.width / 2 - rect.left)}px ${Math.round(trigger.top - rect.top)}px`;
    panel.animate(
      [{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 1, transform: 'scale(1)' }],
      { duration: 170, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  }
}
for (const [id, btn] of Object.entries(homePanelButtons)) {
  if (btn) btn.addEventListener('click', (event) => {
    event.stopPropagation();
    toggleHomePanel(id);
  });
}
document.querySelectorAll('.home-panel-close').forEach((btn) => btn.addEventListener('click', (event) => {
  event.stopPropagation();
  const panel = btn.closest('.home-panel');
  if (panel) panel.hidden = true;
  const id = panel && panel.id;
  const entryBtn = id ? homePanelButtons[id] : null;
  if (entryBtn) entryBtn.setAttribute('aria-expanded', 'false');
}));
document.querySelectorAll('.home-panel').forEach((panel) => panel.addEventListener('click', (event) => event.stopPropagation()));
if (settingsClose) settingsClose.addEventListener('click', closeSettings);
if (aiTestBtn) aiTestBtn.addEventListener('click', async () => {
  const fields = readSettingsFields();
  if (!fields.apiKey) {
    if (settingsStatusEl) settingsStatusEl.textContent = '请先填写 DeepSeek API Key';
    return;
  }
  await saveAIConfig(fields);
  if (settingsStatusEl) settingsStatusEl.textContent = '正在连接 DeepSeek…';
  const result = await testAIConnection();
  if (settingsStatusEl) {
    settingsStatusEl.textContent = result.source === 'remote'
      ? '已连接 DeepSeek · 已加密保存在本机'
      : `连接失败：${result.error || '请检查 Key / 模型 / 网络'}`;
  }
  updateAIPrivacyNote();
});
if (backupExport) backupExport.addEventListener('click', () => exportBackup({ encrypted: true }).catch(() => {}));
if (backupPlain) backupPlain.addEventListener('click', () => exportBackup({ encrypted: false }).catch(() => {}));
if (backupImport && backupFile) {
  backupImport.addEventListener('click', () => backupFile.click());
  backupFile.addEventListener('change', () => {
    const file = backupFile.files && backupFile.files[0];
    if (file) importBackup(file);
    backupFile.value = '';
  });
}
if (installAppBtn) installAppBtn.addEventListener('click', async () => {
  if (!deferredInstallPrompt) {
    if (installHelp) installHelp.hidden = false;
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installAppBtn.hidden = true;
});
setupInstallUI();
if (usageClear) usageClear.addEventListener('click', () => {
  if (!window.confirm('清空本地足迹？日记和卡册不会受影响。')) return;
  usageEvents = [];
  saveUsage();
  renderUsage();
});
if (aiClearBtn) aiClearBtn.addEventListener('click', () => {
  clearAIConfig();
  if (aiKeyInput) aiKeyInput.value = '';
  if (settingsStatusEl) settingsStatusEl.textContent = '密钥已清除';
  updateAIPrivacyNote();
});

function buildDemoEntries() {
  const now = new Date();
  const demoMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const samples = [
    { day: 1, hour: 9, minute: 20, scene: 'cloud', weather: 'classic', phase: 'dawn', emotion: '平静', intensity: 3, valence: 0.28, arousal: 0.3, context: ['独处'], note: '新的一月，先把桌面收拾干净了。', tags: ['日常'], quote: '行到水穷处，坐看云起时。' },
    { day: 2, hour: 8, minute: 15, scene: 'cloud', weather: 'classic', phase: 'dawn', emotion: '开心', intensity: 3, valence: 0.6, arousal: 0.45, context: ['生活'], note: '早上去楼下买了热豆浆，突然觉得今天可以慢一点。', tags: ['早餐'], quote: '山气日夕佳，飞鸟相与还。' },
    { day: 3, hour: 14, minute: 10, scene: 'tundra', weather: 'overcast', phase: 'day', emotion: '烦', intensity: 3, valence: -0.35, arousal: 0.6, context: ['工作'], note: '开会开到一半走神了，脑子里全是没回的消息。', tags: ['工作'], quote: '飘风不终朝，骤雨不终日。' },
    { day: 4, hour: 19, minute: 40, scene: 'dune', weather: 'wind', phase: 'dusk', emotion: '平静', intensity: 2, valence: 0.2, arousal: 0.35, context: ['散步'], note: '晚上绕远路回家，风很凉，但人清醒了。', tags: ['散步'], quote: '行到水穷处，坐看云起时。' },
    { day: 5, hour: 22, minute: 5, scene: 'tundra', weather: 'snow', phase: 'night', emotion: '累', intensity: 4, valence: -0.42, arousal: 0.2, context: ['工作', '睡眠'], note: '今天什么都没做成，承认这一点反而轻松。', tags: ['疲惫'], quote: '回首向来萧瑟处，归去，也无风雨也无晴。' },
    { day: 6, hour: 21, minute: 30, scene: 'canopy', weather: 'cloudy', phase: 'night', emotion: '开心', intensity: 4, valence: 0.7, arousal: 0.55, context: ['关系'], note: '朋友突然发来一句“在吗”，聊到很晚。', tags: ['朋友'], quote: '山气日夕佳，飞鸟相与还。' },
    { day: 7, hour: 18, minute: 20, scene: 'canopy', weather: 'classic', phase: 'dusk', emotion: '平静', intensity: 2, valence: 0.3, arousal: 0.2, context: ['独处'], note: '一个人吃了火锅，也没觉得尴尬。', tags: ['独处'], quote: '深林人不知，明月来相照。' },
    { day: 8, hour: 11, minute: 10, scene: 'cliff', weather: 'rain', phase: 'day', emotion: '委屈', intensity: 3, valence: -0.52, arousal: 0.4, context: ['关系'], note: '被一句无心的话刺到，后来想想算了。', tags: ['关系'], quote: '一蓑烟雨任平生。' },
    { day: 9, hour: 16, minute: 45, scene: 'cloud', weather: 'cloudy', phase: 'day', emotion: '开心', intensity: 4, valence: 0.5, arousal: 0.5, context: ['工作'], note: '把拖了很久的邮件发出去了，像放下了一块石头。', tags: ['工作'], quote: '山气日夕佳，飞鸟相与还。' },
    { day: 10, hour: 15, minute: 0, scene: 'dune', weather: 'classic', phase: 'day', emotion: '平静', intensity: 2, valence: 0.32, arousal: 0.25, context: ['独处'], note: '下午的光落在墙上，发了十分钟呆。', tags: ['发呆'], quote: '行到水穷处，坐看云起时。' },
    { day: 11, hour: 17, minute: 35, scene: 'tundra', weather: 'fog', phase: 'dusk', emotion: '烦', intensity: 4, valence: -0.4, arousal: 0.7, context: ['工作'], note: '有点烦，什么都不想解释。', tags: ['烦'], quote: '飘风不终朝，骤雨不终日。' },
    { day: 12, hour: 7, minute: 55, scene: 'cliff', weather: 'storm', phase: 'dawn', emotion: '焦虑', intensity: 4, valence: -0.62, arousal: 0.85, context: ['工作'], note: '早上被闹钟吓醒，心跳快得离谱。', tags: ['焦虑'], quote: '飘风不终朝，骤雨不终日。' },
    { day: 12, hour: 22, minute: 10, scene: 'cloud', weather: 'cloudy', phase: 'night', emotion: '平静', intensity: 3, valence: 0.3, arousal: 0.2, context: ['独处'], note: '晚上散步，看到月亮很圆，心情慢慢平了。', tags: ['散步'], quote: '深林人不知，明月来相照。' },
    { day: 13, hour: 10, minute: 30, scene: 'canopy', weather: 'classic', phase: 'day', emotion: '雀跃', intensity: 4, valence: 0.8, arousal: 0.65, context: ['工作'], note: '今天效率很高，难得。', tags: ['顺利'], quote: '山气日夕佳，飞鸟相与还。' },
    { day: 14, hour: 23, minute: 0, scene: 'cliff', weather: 'fog', phase: 'night', emotion: '孤独', intensity: 3, valence: -0.4, arousal: 0.2, context: ['关系'], note: '突然很想念一个很久没联系的人。', tags: ['想念'], quote: '深林人不知，明月来相照。' },
    { day: 15, hour: 13, minute: 20, scene: 'cloud', weather: 'rain', phase: 'day', emotion: '平静', intensity: 2, valence: 0.15, arousal: 0.15, context: ['独处'], note: '雨下了一整天，适合待在屋里。', tags: ['雨天'], quote: '行到水穷处，坐看云起时。' },
    { day: 16, hour: 16, minute: 5, scene: 'dune', weather: 'wind', phase: 'day', emotion: '开心', intensity: 4, valence: 0.58, arousal: 0.55, context: ['生活'], note: '做了一件一直不敢做的小事。', tags: ['突破'], quote: '山气日夕佳，飞鸟相与还。' },
    { day: 17, hour: 21, minute: 40, scene: 'tundra', weather: 'overcast', phase: 'night', emotion: '累', intensity: 4, valence: -0.45, arousal: 0.2, context: ['工作'], note: '累到不想说话，但还是回了消息。', tags: ['工作'], quote: '回首向来萧瑟处，归去，也无风雨也无晴。' },
    { day: 18, hour: 8, minute: 40, scene: 'cliff', weather: 'storm', phase: 'dawn', emotion: '愤怒', intensity: 3, valence: -0.65, arousal: 0.85, context: ['工作'], note: '早上觉得一切都很吵。', tags: ['烦躁'], quote: '飘风不终朝，骤雨不终日。' },
    { day: 18, hour: 22, minute: 15, scene: 'canopy', weather: 'rain', phase: 'night', emotion: '难过', intensity: 3, valence: -0.55, arousal: 0.25, context: ['关系'], note: '晚上听歌，情绪突然软下来。', tags: ['音乐'], quote: '回首向来萧瑟处，归去，也无风雨也无晴。' },
    { day: 19, hour: 12, minute: 10, scene: 'canopy', weather: 'classic', phase: 'day', emotion: '开心', intensity: 3, valence: 0.62, arousal: 0.45, context: ['工作'], note: '同事夸了我一句，偷偷开心了很久。', tags: ['工作'], quote: '山气日夕佳，飞鸟相与还。' },
    { day: 20, hour: 15, minute: 50, scene: 'dune', weather: 'wind', phase: 'day', emotion: '愤怒', intensity: 4, valence: -0.7, arousal: 0.9, context: ['工作'], note: '计划被打乱，火气上来了。', tags: ['工作'], quote: '飘风不终朝，骤雨不终日。' },
    { day: 21, hour: 19, minute: 0, scene: 'cloud', weather: 'classic', phase: 'dusk', emotion: '平静', intensity: 2, valence: 0.25, arousal: 0.2, context: ['生活'], note: '给自己煮了面，加了两个蛋。', tags: ['生活'], quote: '行到水穷处，坐看云起时。' },
    { day: 22, hour: 17, minute: 25, scene: 'tundra', weather: 'snow', phase: 'dusk', emotion: '麻木', intensity: 2, valence: 0, arousal: 0.1, context: ['独处'], note: '今天很普通，但也没有坏事发生。', tags: ['日常'], quote: '花看半开，酒饮微醉。' },
    { day: 23, hour: 20, minute: 30, scene: 'cliff', weather: 'fog', phase: 'night', emotion: '说不清', intensity: 3, valence: 0, arousal: 0.3, context: ['独处'], note: '想了很多，最后什么也没结论。', tags: ['思考'], quote: '行到水穷处，坐看云起时。' },
    { day: 24, hour: 14, minute: 15, scene: 'canopy', weather: 'classic', phase: 'day', emotion: '平静', intensity: 2, valence: 0.3, arousal: 0.2, context: ['自然'], note: '路过一棵树，停下来看了会儿叶子。', tags: ['散步'], quote: '深林人不知，明月来相照。' },
    { day: 25, hour: 11, minute: 45, scene: 'cloud', weather: 'classic', phase: 'day', emotion: '开心', intensity: 4, valence: 0.65, arousal: 0.5, context: ['生活'], note: '终于把房间彻底整理了一遍。', tags: ['整理'], quote: '山气日夕佳，飞鸟相与还。' },
    { day: 26, hour: 9, minute: 30, scene: 'dune', weather: 'overcast', phase: 'dawn', emotion: '焦虑', intensity: 3, valence: -0.4, arousal: 0.7, context: ['工作'], note: '和人说话时有点紧张，怕说错。', tags: ['工作'], quote: '飘风不终朝，骤雨不终日。' },
    { day: 27, hour: 20, minute: 50, scene: 'cliff', weather: 'rain', phase: 'night', emotion: '孤独', intensity: 3, valence: -0.42, arousal: 0.2, context: ['独处'], note: '一个人去看电影，散场时天已经黑了。', tags: ['电影'], quote: '深林人不知，明月来相照。' },
    { day: 28, hour: 18, minute: 10, scene: 'tundra', weather: 'wind', phase: 'dusk', emotion: '孤独', intensity: 2, valence: -0.35, arousal: 0.25, context: ['独处'], note: '今天有点空，像风穿过房间。', tags: ['独处'], quote: '深林人不知，明月来相照。' },
    { day: 29, hour: 12, minute: 0, scene: 'canopy', weather: 'classic', phase: 'day', emotion: '雀跃', intensity: 5, valence: 0.82, arousal: 0.7, context: ['关系'], note: '收到一个好消息，第一时间想告诉谁。', tags: ['好消息'], quote: '山气日夕佳，飞鸟相与还。' },
    { day: 30, hour: 22, minute: 0, scene: 'cloud', weather: 'classic', phase: 'night', emotion: '平静', intensity: 3, valence: 0.3, arousal: 0.2, context: ['独处'], note: '这个月就这样过去了，想给自己留一句：慢一点也没关系。', tags: ['月末'], quote: '行到水穷处，坐看云起时。' },
  ];
  return samples.map((sample, index) => {
    const date = new Date(demoMonth.getFullYear(), demoMonth.getMonth(), sample.day);
    const controls = { ...(weatherValues[sample.weather] || {}) };
    return {
      id: `demo-${index + 1}`,
      date: dateKeyOf(date),
      createdAt: new Date(date.getFullYear(), date.getMonth(), date.getDate(), sample.hour, sample.minute).getTime(),
      updatedAt: Date.now(),
      sceneId: sample.scene,
      weather: sample.weather,
      timeMinutes: sample.hour * 60 + sample.minute,
      timePhase: sample.phase,
      timeMode: 'manual',
      cardId: cardIdFor({ sceneId: sample.scene, weather: sample.weather, timePhase: sample.phase }),
      controls,
      text: sample.note,
      note: sample.note,
      selectedEmotion: sample.emotion,
      tags: sample.tags,
      signatureQuote: sample.quote,
      backfilled: true,
      ai: {
        primary: sample.emotion,
        secondary: [],
        intensity: sample.intensity,
        valence: sample.valence,
        arousal: sample.arousal,
        context: sample.context,
        confidence: 0.82,
        source: 'demo',
        crisis: false,
      },
    };
  });
}

// ---------- T1: startup view restore (snapshot > today migration > fallback) ----------
function semanticView(view) {
  if (!view || typeof view !== 'object') return null;
  if (!SCENES[view.sceneId] || !SCENES[view.sceneId].available) return null;
  if (!VARIANTS[view.weather]) return null;
  if (!TIME_PHASES[view.timePhase]) return null;
  if (view.timeMode !== 'auto' && view.timeMode !== 'manual') return null;
  if (!Number.isFinite(view.timeMinutes) || view.timeMinutes < 0 || view.timeMinutes > 1439) return null;
  return view;
}
function resolveStartupView() {
  const stored = semanticView(loadCurrentView());
  if (stored) return { view: stored, source: 'snapshot' };
  const migrated = semanticView(viewFromEntry(getTodayMood()));
  if (migrated) return { view: migrated, source: 'migrated' };
  const minutes = localMinutes();
  return {
    view: {
      version: 1,
      savedAt: Date.now(),
      entryId: '',
      sceneId: 'cloud',
      weather: VARIANTS[VARIANT_ID] ? VARIANT_ID : 'classic',
      timeMinutes: minutes,
      timeMode: 'auto',
      timePhase: timePhaseFor(minutes),
      controls: {},
    },
    source: 'fallback',
  };
}
function applyStartupView(view) {
  const weatherId = VARIANTS[view.weather] ? view.weather : 'classic';
  if (view.controls && weatherValues[weatherId]) Object.assign(weatherValues[weatherId], view.controls);
  if (weatherId !== state.weather) {
    setWeather(weatherId, { instant: true, syncUrl: false });
    applyWeatherControls();
  } else {
    syncUI();
    applyWeatherControls();
  }
  renderedControlWeather = null;
  renderWeatherControls();
  updateWeatherUI();
  const minutes = Number.isFinite(view.timeMinutes) ? view.timeMinutes : localMinutes();
  setTimeMinutes(minutes, view.timeMode === 'manual' ? 'manual' : 'auto');
  const sceneId = SCENES[view.sceneId] && SCENES[view.sceneId].available ? view.sceneId : 'cloud';
  if (sceneId !== activeSceneId) switchScene(sceneId, { instant: true });
}

// hydrate local logs after all systems are initialized
updateAIPrivacyNote();
requestPersistentStorage().catch(() => {});
await hydratePrimaryData();
moodEntries = IS_DEMO ? buildDemoEntries() : loadMoods().filter((e) => e && e.weather && VARIANTS[e.weather]);
if (IS_DEMO) { reportPeriod = 'month'; reportAnchor = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1); }
cardUnlocks = IS_DEMO ? {} : loadCardUnlocks();
usageEvents = IS_DEMO ? [] : loadUsage();
rebuildCardUnlocks();
if (!IS_DEMO) restoreSceneModules();
if (!IS_DEMO) {
  const startup = resolveStartupView();
  if (startup.source === 'migrated') saveCurrentView(startup.view);
  applyStartupView(startup.view);
}
if (IS_DEMO) setTimeout(() => { openArchive(); switchLibraryTab('reports'); }, 500);
logUsage('app_open');
updateProductUI();
const pendingReport = localStorage.getItem('weather-station.open-report.v1');
if (pendingReport) {
  try {
    const info = JSON.parse(pendingReport);
    if (info.period) reportPeriod = info.period;
    if (Number.isFinite(info.anchor)) reportAnchor = new Date(info.anchor);
    localStorage.removeItem('weather-station.open-report.v1');
    setTimeout(() => { openArchive(); switchLibraryTab('reports'); }, 450);
  } catch (e) { localStorage.removeItem('weather-station.open-report.v1'); }
}
if (recordBtn) {
  recordBtn.addEventListener('click', () => {
    if (viewingMoodId) returnToToday();
    else openMoodSheet(null, { date: localDateKey() });
  });
}
if (archiveEntryBtn) archiveEntryBtn.addEventListener('click', openArchive);
if (backfillBtn) backfillBtn.addEventListener('click', () => openMoodSheet(null, { date: localDateKey() }));
libraryTabs.forEach((button) => button.addEventListener('click', () => switchLibraryTab(button.dataset.library)));
if (archiveSearch) archiveSearch.addEventListener('input', renderArchive);
if (entryDetailClose) entryDetailClose.addEventListener('click', closeEntryDetail);
if (cardDetailClose) cardDetailClose.addEventListener('click', closeCardDetail);
if (entryReturnBtn) entryReturnBtn.addEventListener('click', () => {
  if (!currentDetailEntry) return;
  const entry = currentDetailEntry;
  closeEntryDetail();
  previewArchiveEntry(entry);
});
if (entryEditBtn) entryEditBtn.addEventListener('click', () => {
  if (!currentDetailEntry) return;
  const entry = currentDetailEntry;
  // Focus after the edit sheet closes should land on the archive row that opened the detail.
  const backRow = modalStack.find((frame) => frame.id === 'entry-detail')?.opener || entryEditBtn;
  closeEntryDetail();
  openMoodSheet(entry, { opener: backRow });
});
if (entryCardBtn) entryCardBtn.addEventListener('click', () => {
  if (currentDetailEntry) exportCardForEntry(currentDetailEntry);
});
if (entryDeleteBtn) entryDeleteBtn.addEventListener('click', () => {
  if (!currentDetailEntry) return;
  const entry = currentDetailEntry;
  if (!window.confirm(`删除 ${formatMoodDate(entry.date)} 的这条记录？`)) return;
  moodEntries = moodEntries.filter((item) => item.id !== entry.id);
  saveMoods();
  rebuildCardUnlocks();
  closeEntryDetail();
  renderArchive();
  renderCardCollection();
  updateProductUI();
  invalidateReport();
  logUsage('entry_deleted', entry.id);
  showToast('已删除这条记录');
});
if (cardSearch) cardSearch.addEventListener('input', renderCardCollection);
if (cardSort) cardSort.addEventListener('change', () => { cardSortMode = cardSort.value; renderCardCollection(); });
if (cardFavoriteFilter) cardFavoriteFilter.addEventListener('click', () => {
  cardFavoriteOnly = !cardFavoriteOnly;
  cardFavoriteFilter.classList.toggle('is-active', cardFavoriteOnly);
  renderCardCollection();
});
if (cardFavoriteBtn) cardFavoriteBtn.addEventListener('click', () => {
  if (!currentDetailCard) return;
  const unlock = cardUnlocks[currentDetailCard.id];
  if (!unlock) return;
  unlock.favorite = !unlock.favorite;
  saveCardUnlocks();
  cardFavoriteBtn.innerHTML = unlock.favorite ? `${uiIcon('star')} 已收藏` : '收藏';
  cardFavoriteBtn.classList.remove('is-popping');
  void cardFavoriteBtn.offsetWidth;
  cardFavoriteBtn.classList.add('is-popping');
  renderCardCollection();
});
if (cardExportBtn) cardExportBtn.addEventListener('click', () => {
  if (!currentDetailCard) return;
  const entry = entriesForCard(currentDetailCard.id)[0];
  if (!entry) { showToast('还没有关联记录'); return; }
  exportCardForEntry(entry);
});
if (entryDetail) entryDetail.addEventListener('click', (event) => { if (event.target === entryDetail) closeEntryDetail(); });
if (cardDetail) cardDetail.addEventListener('click', (event) => { if (event.target === cardDetail) closeCardDetail(); });
if (signedCardBackdrop) signedCardBackdrop.addEventListener('click', hideSignedCard);
if (signedCardClose) signedCardClose.addEventListener('click', hideSignedCard);
if (signedCardDone) signedCardDone.addEventListener('click', hideSignedCard);
if (signedCardDownload) signedCardDownload.addEventListener('click', downloadSignedCard);
if (reportPeriods.length) {
  reportPeriods.forEach((button) => button.addEventListener('click', () => {
    reportPeriod = button.dataset.period;
    reportNarrative = null;
    renderReport({ animate: true });
  }));
}
if (reportPrev) reportPrev.addEventListener('click', () => shiftReport(reportPeriod, -1));
if (reportNext) reportNext.addEventListener('click', () => shiftReport(reportPeriod, 1));
if (reportAiBtn) reportAiBtn.addEventListener('click', generateReport);
if (reportExportBtn) reportExportBtn.addEventListener('click', exportReportCard);

if (moodDateInput) moodDateInput.addEventListener('change', () => {
  currentEntryDate = moodDateInput.value || localDateKey();
});
if (sheetClose) sheetClose.addEventListener('click', closeMoodSheet);
if (sheetCancel) sheetCancel.addEventListener('click', closeMoodSheet);
if (sheetSave) sheetSave.addEventListener('click', () => {
  if (sheetSave.disabled) return;
  // T9 I4: the commit button reports its own progress right away.
  sheetSave.disabled = true;
  sheetSave.textContent = '保存中…';
  const saved = saveMood();
  if (saved === false) {
    sheetSave.disabled = false;
    sheetSave.textContent = '存入天气台';
  }
});
// T6A: the sheet handle is a real pointer/touch drag-to-close (threshold + pointercancel),
// not a decorative fake. Keyboard users still close via Esc / 关闭 / 取消.
const sheetHandleEl = document.querySelector('.sheet-handle');
if (sheetHandleEl && moodSheet) {
  const DRAG_CLOSE_THRESHOLD = 96;
  let handleDrag = null;
  const endHandleDrag = (event) => {
    if (!handleDrag) return;
    const dy = Math.max(0, event.clientY - handleDrag.y);
    try { sheetHandleEl.releasePointerCapture?.(event.pointerId); } catch (e) {}
    handleDrag = null;
    moodSheet.style.transform = '';
    if (dy > DRAG_CLOSE_THRESHOLD) closeMoodSheet();
  };
  sheetHandleEl.addEventListener('pointerdown', (event) => {
    if (!sheetOpen) return;
    event.preventDefault();
    handleDrag = { y: event.clientY, pointerId: event.pointerId };
    try { sheetHandleEl.setPointerCapture?.(event.pointerId); } catch (e) {}
  });
  sheetHandleEl.addEventListener('pointermove', (event) => {
    if (!handleDrag) return;
    event.preventDefault();
    const dy = Math.max(0, event.clientY - handleDrag.y);
    moodSheet.style.transform = `translateY(${Math.min(dy, 240)}px)`;
  });
  sheetHandleEl.addEventListener('pointerup', endHandleDrag);
  sheetHandleEl.addEventListener('pointercancel', (event) => {
    if (!handleDrag) return;
    handleDrag = null;
    moodSheet.style.transform = '';
    try { sheetHandleEl.releasePointerCapture?.(event.pointerId); } catch (e) {}
  });
  sheetHandleEl.addEventListener('lostpointercapture', () => {
    if (handleDrag) {
      handleDrag = null;
      moodSheet.style.transform = '';
    }
  });
}
if (aiAnalyzeBtn) aiAnalyzeBtn.addEventListener('click', analyzeMood);
if (moodTextEl) moodTextEl.addEventListener('input', () => {
  bumpDraft();
  scheduleAutoAnalyze();
});
if (archiveClose) archiveClose.addEventListener('click', closeArchive);
if (overlayEl) overlayEl.addEventListener('click', () => {
  // T6A: backdrop closes only the top-most modal layer.
  if (closeTopModal()) return;
});
window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  // T6A: Escape closes only the top-most modal layer; home panels only when none are open.
  if (closeTopModal()) return;
  closeHomePanels();
});

// ---------- Add component tray (drag ghost -> slot) ----------
const addBtn = document.querySelector(".add-btn");
const addTray = document.querySelector(".add-tray");
const addSlots = [
  { x: 1.45, y: 0.4, z: 1.1, occupied: false },
  { x: -1.35, y: 0.8, z: -0.2, occupied: false },
  { x: 0.85, y: 1.14, z: 0.7, occupied: false },
];
let addDrag = null;
let addSlotRings = [];

function closeAddTray() {
  if (addTray) hideTrayElement(addTray);
}

function createPropGroup(type) {
  const g = new THREE.Group();
  if (type === "tree") tree(g, { x: 0, y: 0, z: 0, s: 0.7, round: true });
  else if (type === "cactus") cactus(g, { x: 0, y: 0, z: 0, s: 0.7 });
  else {
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), mat(C.sage));
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  }
  return g;
}

function addPropAt(type, slot) {
  const g = createPropGroup(type);
  g.position.set(slot.x, slot.y + 0.22, slot.z);
  island.add(g);
  g.userData = { moduleId: "added-" + type, label: "新增 " + type };
  g.scale.setScalar(0.15);
  tween(420, (e) => {
    g.position.y = slot.y + 0.22 * (1 - e);
    g.scale.setScalar(0.15 + 0.85 * e);
  }, () => {
    g.position.y = slot.y;
    g.scale.setScalar(1);
  }, easeOutBack);
  slot.occupied = true;
  sfxChime();
  showToast("已添加 " + type);
}

function disposeGroup(group) {
  group.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}

function makeAddSlotRings() {
  clearAddSlotRings();
  for (const slot of addSlots) {
    if (slot.occupied) continue;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.20, 0.012, 6, 24),
      new THREE.MeshBasicMaterial({ color: C.goldLight, transparent: true, opacity: 0.75, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(slot.x, slot.y + 0.02, slot.z);
    island.add(ring);
    addSlotRings.push(ring);
  }
}
function clearAddSlotRings() {
  addSlotRings.forEach((r) => {
    island.remove(r);
    r.geometry.dispose();
    r.material.dispose();
  });
  addSlotRings = [];
}

function startAddDrag(type, event) {
  const free = addSlots.filter((s) => !s.occupied);
  if (!free.length) {
    showToast("没有空位了");
    return;
  }
  event.preventDefault();
  closeAddTray();
  ensureAudio();
  const ghost = createPropGroup(type);
  ghost.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.transparent = true;
    o.material.opacity = 0.42;
    o.material.depthWrite = false;
    o.castShadow = false;
    o.receiveShadow = false;
  });
  ghost.scale.setScalar(0.9);
  island.add(ghost);
  addDrag = { type, ghost, slot: null, pointerId: event.pointerId };
  makeAddSlotRings();
  setCursor("adding", "拖到槽位");
  if (cursorEl) cursorEl.classList.add("is-visible");
  window.addEventListener("pointermove", moveAddDrag);
  window.addEventListener("pointerup", endAddDrag);
  window.addEventListener("pointercancel", endAddDrag);
}

const addPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.8);
const addRay = new THREE.Raycaster();
const addPointer = new THREE.Vector2();
const addWorld = new THREE.Vector3();

function slotScreenPosition(slot) {
  addWorld.set(slot.x, slot.y + 0.15, slot.z);
  island.localToWorld(addWorld);
  addWorld.project(camera);
  return {
    x: (addWorld.x * 0.5 + 0.5) * window.innerWidth,
    y: (-addWorld.y * 0.5 + 0.5) * window.innerHeight,
  };
}

function nearestFreeSlot(clientX, clientY) {
  let best = null;
  let bestDist = 90;
  for (const slot of addSlots) {
    if (slot.occupied) continue;
    const p = slotScreenPosition(slot);
    const d = Math.hypot(clientX - p.x, clientY - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = slot;
    }
  }
  return best;
}

function moveAddDrag(event) {
  if (!addDrag) return;
  pointerInside = true;
  cursorTargetX = event.clientX;
  cursorTargetY = event.clientY;
  addPointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  addPointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  addRay.setFromCamera(addPointer, camera);
  const slot = nearestFreeSlot(event.clientX, event.clientY);
  addDrag.slot = slot;
  if (slot) {
    addDrag.ghost.position.set(slot.x, slot.y + 0.18, slot.z);
  } else if (addRay.ray.intersectPlane(addPlane, addWorld)) {
    addDrag.ghost.position.set(addWorld.x, 1.0, addWorld.z);
  }
}

function endAddDrag(event) {
  if (!addDrag) return;
  window.removeEventListener("pointermove", moveAddDrag);
  window.removeEventListener("pointerup", endAddDrag);
  window.removeEventListener("pointercancel", endAddDrag);
  const drag = addDrag;
  addDrag = null;
  const slot = drag.slot && !drag.slot.occupied ? drag.slot : null;
  if (slot) {
    island.remove(drag.ghost);
    disposeGroup(drag.ghost);
    addPropAt(drag.type, slot);
  } else {
    tween(260, (e) => { drag.ghost.scale.setScalar(1 - e); }, () => {
      island.remove(drag.ghost);
      disposeGroup(drag.ghost);
    }, easeOutCubic);
    showToast("拖到亮起的槽位再松手");
  }
  clearAddSlotRings();
  setCursor("idle");
}

if (addBtn && addTray) {
  addBtn.addEventListener("click", () => {
    if (activeSceneId !== 'cloud') {
      hideTrayElement(addTray);
      toggleSceneModuleTray();
      return;
    }
    if (addTray.classList.contains('is-open')) hideTrayElement(addTray);
    else showTrayElement(addTray);
  });
  addTray.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("pointerdown", (event) => {
      event.stopPropagation();
      startAddDrag(btn.dataset.add, event);
    });
  });
}

// ---------- Tween helpers ----------// ---------- Tween helpers ----------
const activeTweens = [];
function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function easeOutBack(t) { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function tween(duration, onUpdate, onComplete = null, ease = easeInOutCubic) {
  activeTweens.push({ start: performance.now(), duration, onUpdate, onComplete, ease });
}
function updateTweens(now) {
  for (let i = activeTweens.length - 1; i >= 0; i--) {
    const tw = activeTweens[i];
    const p = Math.min(1, (now - tw.start) / tw.duration);
    tw.onUpdate(tw.ease(p), p);
    if (p >= 1) {
      activeTweens.splice(i, 1);
      if (tw.onComplete) tw.onComplete();
    }
  }
}

// ---------- Interaction: free rotation + zoom + pick ----------
const resetBtn = document.querySelector(".rotate-btn");
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const pointers = new Map();
let selectionRing = null;
let toastTimer = null;
let dragging = false;
let dragStartTime = 0;
let dragLastX = 0;
let dragDistance = 0;
let yawVelocity = 0;
let pinchStart = 0;
let pinchZoom = 1;
let zoomTarget = sceneZoomForViewport();
let zoomCurrent = zoomTarget;
let resetTween = null;
camera.zoom = zoomCurrent;
camera.updateProjectionMatrix();
if (PARAMS.get('scene') && SCENES[PARAMS.get('scene')]?.available) switchScene(PARAMS.get('scene'), { instant: true });

function showToast(text, anchor = null) {
  const toast = document.querySelector(".toast");
  if (!toast) return;
  toast.textContent = text;
  // T9 I4: success/failure copy lands near its trigger when one is given.
  if (anchor && anchor.getBoundingClientRect) {
    const rect = anchor.getBoundingClientRect();
    toast.style.left = `${Math.round(Math.min(window.innerWidth - 160, Math.max(16, rect.left + rect.width / 2)))}px`;
    toast.style.top = `${Math.round(Math.max(12, rect.top - 40))}px`;
    toast.style.bottom = 'auto';
    toast.style.transform = 'translateX(-50%)';
    toast.classList.add('is-anchored');
  } else {
    toast.style.left = '';
    toast.style.top = '';
    toast.style.bottom = '';
    toast.style.transform = '';
    toast.classList.remove('is-anchored');
  }
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1200);
}

function resetView() {
  const current = activeSceneGroup.rotation.y;
  const target = Math.round(current / (Math.PI * 2)) * Math.PI * 2;
  yawVelocity = 0;
  zoomTarget = sceneZoomForViewport();
  if (resetTween) resetTween.cancelled = true;
  const token = { cancelled: false };
  resetTween = token;
  tween(650, (e) => {
    if (token.cancelled) return;
    activeSceneGroup.rotation.y = current + (target - current) * e;
  }, () => {
    if (!token.cancelled) activeSceneGroup.rotation.y = target;
  });
}
if (resetBtn) resetBtn.addEventListener("click", resetView);
renderer.domElement.addEventListener("dblclick", resetView);
window.addEventListener("keydown", (e) => {
  if (e.key === "0") resetView();
  if (e.key === "q" || e.key === "Q") activeSceneGroup.rotation.y -= 0.12;
  if (e.key === "e" || e.key === "E") activeSceneGroup.rotation.y += 0.12;
});

function isVisible(obj) {
  let o = obj;
  while (o) {
    if (o.visible === false) return false;
    o = o.parent;
  }
  return true;
}

function pickAt(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  const interactionHit = findInteractionHit();
  if (interactionHit) {
    interactionHit.interaction.onClick();
    showToast(interactionHit.interaction.label);
    return;
  }

  if (activeSceneId === 'canopy' || activeSceneId === 'dune' || activeSceneId === 'tundra' || activeSceneId === 'cliff') {
    const sceneHits = raycaster.intersectObjects(activeSceneGroup.children, true);
    for (const hit of sceneHits) {
      if (!isVisible(hit.object)) continue;
      let obj = hit.object;
      while (obj) {
        if (obj.userData && obj.userData.sceneModuleLabel) {
          const instance = [...sceneModuleInstances.values()].find((item) => item.group === obj);
          if (instance) openSceneModuleActions(instance);
          else showToast(obj.userData.sceneModuleLabel);
          return;
        }
        if (obj.userData && obj.userData.canopyAction) {
          const result = activeSceneId === 'dune'
            ? duneScene.interact(obj.userData.canopyAction)
            : activeSceneId === 'tundra'
              ? tundraScene.interact(obj.userData.canopyAction)
              : activeSceneId === 'cliff'
                ? cliffScene.interact(obj.userData.canopyAction)
                : canopyScene.interact(obj.userData.canopyAction);
          showToast(result);
          return;
        }
        obj = obj.parent;
      }
    }
  }

  const hits = raycaster.intersectObjects(island.children, true);
  for (const hit of hits) {
    if (!isVisible(hit.object)) continue;
    let obj = hit.object;
    while (obj && obj !== island) {
      if (obj.userData && obj.userData.moduleId) {
        const id = obj.userData.moduleId;
        if (id === 'bird') triggerBird();
        else if (id === 'loose-rock') triggerRock();
        else if (id === 'walker') walkerPaused = !walkerPaused;
        showToast(obj.userData.label || id);
        selectModule(obj);
        return;
      }
      obj = obj.parent;
    }
  }
}

function selectModule(obj) {
  if (selectionRing) {
    island.remove(selectionRing);
    selectionRing.geometry.dispose();
    selectionRing.material.dispose();
    selectionRing = null;
  }
  const box = new THREE.Box3().setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const radius = Math.max(size.x, size.z) * 0.55;
  const local = island.worldToLocal(new THREE.Vector3(center.x, box.min.y + 0.012, center.z));
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.82, radius, 40),
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.95,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(local);
  ring.userData.isSelectionRing = true;
  island.add(ring);
  selectionRing = ring;
  tween(180, (e) => { ring.scale.setScalar(0.85 + 0.15 * e); });
  setTimeout(() => {
    if (selectionRing === ring) {
      island.remove(ring);
      ring.geometry.dispose();
      ring.material.dispose();
      selectionRing = null;
    }
  }, 1300);
}

renderer.domElement.addEventListener("pointerdown", (event) => {
  closeModuleTray();
  closeAddTray();
  ensureAudio();
  if (cursorEl) {
    pointerInside = true;
    cursorTargetX = event.clientX;
    cursorTargetY = event.clientY;
    if (!cursorInitialized) {
      cursorX = cursorTargetX;
      cursorY = cursorTargetY;
      cursorInitialized = true;
    }
    cursorEl.classList.add("is-visible");
  }
  renderer.domElement.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointers.size === 1) {
    dragging = true;
    setCursor("drag");
    dragStartTime = performance.now();
    dragLastX = event.clientX;
    dragDistance = 0;
    yawVelocity = 0;
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchStart = Math.hypot(a.x - b.x, a.y - b.y);
    pinchZoom = zoomTarget;
  }
});

renderer.domElement.addEventListener("pointermove", (event) => {
  if (cursorEl) {
    pointerInside = true;
    cursorTargetX = event.clientX;
    cursorTargetY = event.clientY;
    if (!cursorInitialized) {
      cursorX = cursorTargetX;
      cursorY = cursorTargetY;
      cursorInitialized = true;
    }
    cursorEl.classList.add("is-visible");
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  }
  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointers.size === 2 && pinchStart > 0) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    zoomTarget = THREE.MathUtils.clamp(pinchZoom * (pinchStart / dist), 0.85, 1.6);
    return;
  }
  if (!dragging) return;
  const dx = event.clientX - dragLastX;
  dragLastX = event.clientX;
  dragDistance += Math.abs(dx);
  if (dragDistance > 6) setCursor("drag");
  activeSceneGroup.rotation.y -= dx * 0.01;
  yawVelocity = -dx * 0.01 / 0.016;
});

renderer.domElement.addEventListener("pointerup", (event) => {
  const wasSingle = pointers.size === 1;
  pointers.delete(event.pointerId);
  if (pointers.size < 2) pinchStart = 0;
  if (!wasSingle || !dragging) return;
  dragging = false;
  const held = performance.now() - dragStartTime;
  if (dragDistance < 6 && held < 380) {
    yawVelocity = 0;
    pickAt(event.clientX, event.clientY);
  } else {
    yawVelocity = THREE.MathUtils.clamp(yawVelocity, -2.4, 2.4);
  }
  if (hoveredInteraction) setCursor(hoveredInteraction.cursor || "hover", hoveredInteraction.label || "");
  else setCursor("idle");
  updateHover();
});
renderer.domElement.addEventListener("pointercancel", (event) => {
  pointers.delete(event.pointerId);
  dragging = false;
  pinchStart = 0;
  setCursor("idle");
  updateHover();
});
renderer.domElement.addEventListener("wheel", (event) => {
  event.preventDefault();
  zoomTarget = THREE.MathUtils.clamp(zoomTarget - event.deltaY * 0.0012, 0.85, 1.6);
  const zoomDir = event.deltaY < 0 ? "in" : "out";
  setCursor("zoom", zoomDir === "in" ? "放大" : "缩小", zoomDir);
  clearTimeout(cursorZoomTimer);
  cursorZoomTimer = setTimeout(() => {
    cursorZoomTimer = null;
    if (dragging) setCursor("drag");
    else {
      setCursor("idle");
      updateHover();
    }
  }, 600);
}, { passive: false });

renderer.domElement.addEventListener("pointerleave", () => {
  pointerInside = false;
  cursorInitialized = false;
  clearHover();
  setCursor("idle");
  if (cursorEl) cursorEl.classList.remove("is-visible");
});
renderer.domElement.addEventListener("pointerenter", () => {
  pointerInside = true;
  if (cursorEl) cursorEl.classList.add("is-visible");
});

// ---------- Ambient motion & events ----------
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const lowPowerAmbient = !reducedMotion && (
  window.matchMedia('(max-width: 640px)').matches ||
  (Number(navigator.deviceMemory) > 0 && Number(navigator.deviceMemory) <= 4) ||
  (Number(navigator.hardwareConcurrency) > 0 && Number(navigator.hardwareConcurrency) <= 4) ||
  Boolean(navigator.connection?.saveData)
);
let ambientFrame = 0;
function mulberry32(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSwallowCurve(rx, rz, height, phase, seed) {
  const rand = mulberry32(seed);
  const points = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + phase;
    const rMul = 0.96 + rand() * 0.10;
    const zMul = 0.96 + rand() * 0.10;
    points.push(new THREE.Vector3(
      Math.cos(a) * rx * rMul,
      height + Math.sin(a * 2 + phase) * 0.18 + (rand() - 0.5) * 0.12,
      Math.sin(a) * rz * zMul
    ));
  }
  return new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.35);
}

const swallowAgents = [
  { group: bird, curve: makeSwallowCurve(2.35, 1.95, 1.90, 0.0, 11), t: 0.0, duration: 16.5, phase: 0.0, preferredY: 1.90 },
  { group: bird2, curve: makeSwallowCurve(2.12, 1.78, 2.08, 0.55, 23), t: 0.33, duration: 18.0, phase: 2.1, preferredY: 2.08 },
  { group: bird3, curve: makeSwallowCurve(2.52, 2.05, 1.74, 1.0, 37), t: 0.66, duration: 17.2, phase: 4.2, preferredY: 1.74 },
  { group: bird4, curve: makeSwallowCurve(2.08, 1.78, 2.25, 1.5, 41), t: 0.18, duration: 19.0, phase: 1.2, preferredY: 2.25 },
  { group: bird5, curve: makeSwallowCurve(2.45, 2.0, 1.65, 2.0, 53), t: 0.78, duration: 15.8, phase: 3.4, preferredY: 1.65 },
];
for (const agent of swallowAgents) {
  agent.wingL = agent.group.getObjectByName("wingL");
  agent.wingR = agent.group.getObjectByName("wingR");
}
// ---------- Custom cursor / interaction registry ----------
const cursorEl = document.querySelector("#cursor");
const cursorLabel = cursorEl ? cursorEl.querySelector(".cursor-label") : null;
const pointerFine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const cursorChipDisabled = !pointerFine
  || window.matchMedia("(prefers-reduced-motion: reduce)").matches
  || window.matchMedia("(forced-colors: active)").matches;
if (cursorEl && !cursorChipDisabled) document.body.classList.add("cursor-ready");
else if (cursorEl) cursorEl.remove();
if (cursorChipDisabled) document.body.classList.add("cursor-fallback");

let cursorTargetX = window.innerWidth / 2;
let cursorTargetY = window.innerHeight / 2;
let cursorX = cursorTargetX;
let cursorY = cursorTargetY;
let cursorInitialized = false;
let pointerInside = false;
let cursorZoomTimer = null;
let hoveredInteraction = null;
let hoverAccumulator = 0;

// T9 I2: the canvas cursor is semantic (grab / grabbing / pointer / zoom-in / zoom-out).
// The #cursor chip only carries the object name (and the transient zoom hint).
const CANVAS_CURSOR = {
  idle: 'grab',
  drag: 'grabbing',
  adding: 'grabbing',
  hover: 'pointer',
  enter: 'pointer',
  'zoom-in': 'zoom-in',
  'zoom-out': 'zoom-out',
};
function setCursor(state, label = "", zoomDir = "in") {
  const key = state === 'zoom' ? `zoom-${zoomDir}` : state;
  const cursorValue = CANVAS_CURSOR[key] || 'grab';
  if (renderer?.domElement && !cursorChipDisabled) renderer.domElement.style.cursor = cursorValue;
  document.body.classList.toggle('is-canvas-dragging', key === 'drag' || key === 'adding');
  document.body.classList.toggle('is-canvas-hovering', key === 'hover' || key === 'enter');
  document.body.classList.toggle('is-canvas-adding', key === 'adding');
  document.body.classList.toggle('is-zooming-in', key === 'zoom-in');
  document.body.classList.toggle('is-zooming-out', key === 'zoom-out');
  if (cursorEl) cursorEl.dataset.state = key;
  if (cursorLabel) cursorLabel.textContent = label;
}

const hoverSprite = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: portalGlowTex,
    color: C.goldLight,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
hoverSprite.scale.setScalar(0.55);
scene.add(hoverSprite);

const interactiveObjects = [];
const interactions = [];
const hitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, visible: false });

function addInteraction(parent, position, radius, config) {
  const hit = new THREE.Mesh(new THREE.SphereGeometry(radius, 8, 6), hitMaterial);
  hit.position.set(position[0], position[1], position[2]);
  hit.userData.interaction = config;
  parent.add(hit);
  interactiveObjects.push(hit);
  interactions.push(config);
  return hit;
}

// audio: soft synthesized cues, initialized on first gesture
let audioCtx = null;
let soundOn = true;
function ensureAudio() {
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}
function tone(freq, duration = 0.08, type = "sine", gain = 0.035, delay = 0) {
  if (!soundOn) return;
  ensureAudio();
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}
function sfxClick() { tone(520, 0.055, "triangle", 0.025); }
function sfxPortal() {
  tone(240, 0.42, "sine", 0.035);
  tone(480, 0.28, "sine", 0.022, 0.09);
  tone(720, 0.18, "triangle", 0.012, 0.18);
}
function sfxQuack() {
  tone(180, 0.1, "sawtooth", 0.022);
  tone(140, 0.12, "sawtooth", 0.018, 0.1);
}
function sfxRipple() { tone(660, 0.14, "sine", 0.018); }
function sfxChime() { tone(740, 0.2, "sine", 0.018); }
function sfxThunder() {
  const gain = 0.02 + currentWeatherValue('thunder', 0.7) * 0.05;
  tone(52, 0.75, "sawtooth", gain);
  tone(86, 0.5, "triangle", 0.03, 0.04);
  tone(40, 0.9, "sine", 0.025, 0.1);
}

let portalPreview = false;
function previewGate() {
  portalPreview = true;
  playPortal();
  setTimeout(() => { portalPreview = false; }, 900);
}

function toggleLantern(lantern) {
  const on = !lantern.userData.lanternOn;
  lantern.userData.lanternOn = on;
  const glow = lantern.userData.glow;
  if (glow && glow.material) glow.material.emissiveIntensity = on ? 1.5 : 0.15;
  if (lantern === frontLantern) lanternLight.intensity = on ? 0.85 : 0.05;
  sfxClick();
}

const ripples = [];
const rippleMatBase = new THREE.MeshBasicMaterial({
  color: C.water,
  transparent: true,
  opacity: 0.0,
  side: THREE.DoubleSide,
  depthWrite: false,
});
function triggerRipple() {
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.12 + i * 0.08, 0.14 + i * 0.08, 32),
      rippleMatBase.clone()
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(water.position.x, water.position.y + 0.02 + i * 0.002, water.position.z);
    island.add(ring);
    ripples.push({ mesh: ring, age: -i * 0.12 });
  }
  sfxRipple();
}
function updateRipples(dt) {
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.age += dt;
    if (r.age < 0) continue;
    const p = Math.min(1, r.age / 1.1);
    r.mesh.scale.setScalar(0.6 + p * 1.8);
    r.mesh.material.opacity = 0.7 * (1 - p);
    if (p >= 1) {
      island.remove(r.mesh);
      r.mesh.geometry.dispose();
      r.mesh.material.dispose();
      ripples.splice(i, 1);
    }
  }
}

function toggleTowerWindows() {
  const group = towerVariants[state.tower];
  if (!group || !group.userData.windows) return;
  group.userData.windowsOn = !group.userData.windowsOn;
  group.userData.windows.color.set(group.userData.windowsOn ? "#ffd27a" : C.tealDark);
  sfxChime();
}

function quackDuck() {
  tween(260, (e) => {
    goldDuck.rotation.z = Math.sin(e * Math.PI * 2) * 0.12;
    goldDuck.scale.y = 0.9 + Math.sin(e * Math.PI) * 0.08;
  }, () => {
    goldDuck.rotation.z = 0;
    goldDuck.scale.y = 0.9;
  }, easeOutCubic);
  sfxQuack();
}

function toggleWalkerPause() {
  walkerPaused = !walkerPaused;
  sfxClick();
}

function pulseSun() {
  tween(500, (e) => {
    sun.scale.setScalar(1 + Math.sin(e * Math.PI) * 0.12);
  }, () => sun.scale.setScalar(1), easeOutCubic);
  sfxChime();
}

function nudgeRock(rock) {
  const baseY = rock.userData.baseY ?? rock.position.y;
  tween(420, (e) => {
    rock.position.y = baseY + Math.sin(e * Math.PI) * 0.18;
    rock.rotation.y += 0.03;
  }, () => { rock.position.y = baseY; }, easeOutCubic);
  sfxClick();
}

// hit targets
addInteraction(island, [0.05, 1.85, -0.12], 0.55, { id: "tower", label: "更换塔", cursor: "hover", onClick: () => openModuleTray("tower") });
addInteraction(island, [0.05, 1.25, 0.95], 0.45, { id: "gate", label: "更换门廊", cursor: "hover", onClick: () => openModuleTray("gate") });
addInteraction(island, [1.12, 1.62, 0.66], 0.28, { id: "duck", label: "金鸭", cursor: "hover", onClick: quackDuck });
addInteraction(island, [-0.82, 0.52, 0.72], 0.62, { id: "water", label: "涟漪", cursor: "hover", onClick: triggerRipple });
for (const [i, lantern] of lanterns.entries()) {
  const base = lantern.position;
  addInteraction(island, [base.x, base.y + 0.12, base.z], 0.24, {
    id: "lantern-" + i, label: "点亮灯笼", cursor: "hover", onClick: () => toggleLantern(lantern),
  });
}
addInteraction(walker, [0, 0.16, 0], 0.42, { id: "walker", label: "暂停小精灵", cursor: "hover", onClick: toggleWalkerPause });
for (let i = 0; i < swallowAgents.length; i++) {
  addInteraction(swallowAgents[i].group, [0, 0.02, 0], 0.34, {
    id: "bird-" + i, label: "燕子", cursor: "hover", onClick: triggerBird,
  });
}
for (let i = 0; i < Math.min(4, rocks.length); i++) {
  addInteraction(island, [rocks[i].position.x, rocks[i].position.y, rocks[i].position.z], 0.22, {
    id: "rock-" + i, label: "浮石", cursor: "hover", onClick: () => nudgeRock(rocks[i]),
  });
}
addInteraction(island, [1.35, 1.58, 0.28], 0.25, { id: "loose-rock", label: "落石", cursor: "hover", onClick: triggerRock });
addInteraction(island, [-0.82, 0.64, 0.72], 0.4, { id: "bridge", label: "更换桥", cursor: "hover", onClick: () => openModuleTray("bridge") });
addInteraction(scene, [1.55, 2.25, -1.4], 0.38, { id: "sun", label: "太阳", cursor: "hover", onClick: pulseSun });

function findInteractionHit() {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(interactiveObjects, false);
  for (const hit of hits) {
    if (!isVisible(hit.object)) continue;
    const interaction = hit.object.userData.interaction;
    if (interaction) return { interaction, object: hit.object, point: hit.point };
  }
  return null;
}

function clearHover() {
  if (hoveredInteraction && hoveredInteraction.onLeave) hoveredInteraction.onLeave();
  hoveredInteraction = null;
  hoverSprite.material.opacity = 0;
}

function updateHover() {
  if (!pointerInside || dragging || cursorZoomTimer) return;
  pointer.x = (cursorTargetX / window.innerWidth) * 2 - 1;
  pointer.y = -(cursorTargetY / window.innerHeight) * 2 + 1;
  const hit = findInteractionHit();
  if (!hit) {
    if (hoveredInteraction) clearHover();
    setCursor("idle");
    return;
  }
  if (hit.interaction !== hoveredInteraction) {
    if (hoveredInteraction && hoveredInteraction.onLeave) hoveredInteraction.onLeave();
    hoveredInteraction = hit.interaction;
    if (hoveredInteraction.onHover) hoveredInteraction.onHover();
  }
  // Re-assert the hover pointer every tick: drag/zoom/press may have changed
  // the state while this same object stayed under the pointer.
  setCursor(hoveredInteraction.cursor || "hover", hoveredInteraction.label || "");
  hoverSprite.material.opacity = 0.7;
  hit.object.getWorldPosition(hoverSprite.position);
  hoverSprite.scale.setScalar(0.45);
}

function updateCursor() {
  if (!cursorEl || !cursorInitialized) return;
  cursorX = cursorTargetX;
  cursorY = cursorTargetY;
  cursorEl.style.transform = `translate3d(${cursorX}px, ${cursorY}px, 0)`;
}

const soundBtn = document.querySelector(".sound-btn");
if (soundBtn) {
  soundBtn.addEventListener("click", () => {
    soundOn = !soundOn;
    soundBtn.innerHTML = uiIcon('volume') + (soundOn ? ' 开' : ' 关');
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    if (soundOn) sfxClick();
  });
}

let birdBoost = 1;
let birdBoostTimer = null;
let flockPulse = 0;
let flockTimer = 0;
let birdAccumulator = 0;

function triggerBird() {
  sfxClick();
  birdBoost = 1.7;
  clearTimeout(birdBoostTimer);
  birdBoostTimer = setTimeout(() => { birdBoost = 1; }, 4200);
}

function terraceTopAt(x, z) {
  for (let i = BASE_SPEC.tiers.length - 1; i >= 0; i--) {
    const tier = BASE_SPEC.tiers[i];
    if (Math.abs(x - tier.x) <= tier.w / 2 && Math.abs(z - tier.z) <= tier.d / 2) {
      return tier.y + tier.h;
    }
  }
  return 0.4;
}

function triggerRock() {
  if (rockDrop) return;
  sfxClick();
  rockDrop = {
    x: 1.35,
    y: 1.58,
    z: 0.28,
    vx: 0.22,
    vy: 0,
    vz: 0.1,
    spin: 1.5,
    bounces: 0,
    resting: false,
    restTimer: 0,
  };
  rockAccumulator = 0;
  looseRock.visible = true;
  looseRock.position.set(rockDrop.x, rockDrop.y, rockDrop.z);
  looseRock.rotation.set(0, 0, 0);
}

let rockAccumulator = 0;
const FIXED_STEP = 1 / 60;

function stepRock(h) {
  if (!rockDrop) return;
  if (rockDrop.resting) {
    rockDrop.restTimer -= h;
    if (rockDrop.restTimer <= 0) {
      rockDrop = null;
      looseRock.visible = false;
      looseRock.position.set(1.35, 1.58, 0.28);
      looseRock.rotation.set(0, 0, 0);
    }
    return;
  }
  rockDrop.vy -= 7.5 * h;
  rockDrop.x += rockDrop.vx * h;
  rockDrop.z += rockDrop.vz * h;
  rockDrop.y += rockDrop.vy * h;
  const ground = terraceTopAt(rockDrop.x, rockDrop.z) + 0.105;
  if (rockDrop.y <= ground && rockDrop.vy < 0) {
    rockDrop.y = ground;
    rockDrop.vy = -rockDrop.vy * 0.34;
    rockDrop.vx *= 0.72;
    rockDrop.vz *= 0.72;
    rockDrop.spin *= 0.62;
    rockDrop.bounces++;
    if (Math.abs(rockDrop.vy) < 0.34 || rockDrop.bounces > 3) {
      rockDrop.resting = true;
      rockDrop.vy = 0;
      rockDrop.restTimer = 4.0;
    }
  }
  looseRock.position.set(rockDrop.x, rockDrop.y, rockDrop.z);
  looseRock.rotation.x += rockDrop.spin * h;
  looseRock.rotation.z += rockDrop.spin * 0.7 * h;
}

let lanternBoost = 1;
let eventClock = 0;
const lastEvent = { bird: -Infinity, rock: -Infinity, look: -Infinity, lantern: -Infinity };
const eventDefs = [
  { id: "bird", weight: 0.35, cooldown: 18000, main: true, run: triggerBird },
  { id: "rock", weight: 0.2, cooldown: 35000, main: true, run: triggerRock },
  { id: "look", weight: 0.25, cooldown: 20000, main: false, run: () => { if (!walkerPaused) walkerLook = 1.5; } },
  { id: "lantern", weight: 0.15, cooldown: 8000, main: false, run: () => { lanternBoost = 1.6; } },
];

function scheduleAmbientEvent(dt) {
  if (reducedMotion) return;
  eventClock += dt;
  if (eventClock < 5) return;
  eventClock = 0;
  const now = performance.now();
  const mainBusy = !!rockDrop;
  const candidates = eventDefs.filter((e) => {
    if (now - lastEvent[e.id] <= e.cooldown) return false;
    if (mainBusy && e.main) return false;
    return true;
  });
  if (!candidates.length) return;
  const total = candidates.reduce((sum, e) => sum + e.weight, 0);
  let pick = Math.random() * total;
  for (const event of candidates) {
    pick -= event.weight;
    if (pick <= 0) {
      lastEvent[event.id] = now;
      event.run();
      return;
    }
  }
}

function keepBirdOutsideIsland(p) {
  const bx = 1.95;
  const bz = 1.6;
  if (Math.abs(p.x) < bx && Math.abs(p.z) < bz) {
    if (Math.abs(p.x) / bx > Math.abs(p.z) / bz) {
      p.x = Math.sign(p.x || 1) * (bx + 0.12);
    } else {
      p.z = Math.sign(p.z || 1) * (bz + 0.12);
    }
  }
  return p;
}

function updateBirds(dt, t) {
  const snapshot = swallowAgents.map((agent) => agent.group.position.clone());
  const frames = swallowAgents.map((agent) => {
    const p = agent.curve.getPoint(agent.t);
    const tan = agent.curve.getTangent(agent.t);
    return { p, tan };
  });
  const desiredPositions = [];

  for (let i = 0; i < swallowAgents.length; i++) {
    const agent = swallowAgents[i];
    agent.t = (agent.t + (dt * birdBoost) / agent.duration) % 1;
    const base = agent.curve.getPoint(agent.t);
    const tan = agent.curve.getTangent(agent.t);
    const desired = base.clone();
    const separation = new THREE.Vector3();
    const cohesion = new THREE.Vector3();
    const alignment = new THREE.Vector3();
    let neighbors = 0;

    for (let j = 0; j < swallowAgents.length; j++) {
      if (i === j) continue;
      const dx = snapshot[i].x - snapshot[j].x;
      const dy = snapshot[i].y - snapshot[j].y;
      const dz = snapshot[i].z - snapshot[j].z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.9) {
        neighbors++;
        cohesion.add(snapshot[j]);
        alignment.add(frames[j].tan);
        if (dist < 0.36) {
          const inv = 1 - dist / 0.36;
          separation.x += (dx / (dist || 1)) * inv;
          separation.y += (dy / (dist || 1)) * inv;
          separation.z += (dz / (dist || 1)) * inv;
        }
        if (Math.abs(dy) < 0.2 && Math.hypot(dx, dz) < 0.68) {
          separation.y += (dy >= 0 ? 1 : -1) * (1 - Math.abs(dy) / 0.2) * 0.18;
        }
      }
    }

    if (neighbors > 0) {
      cohesion.multiplyScalar(1 / neighbors).sub(base).multiplyScalar(0.08 + flockPulse * 0.20);
      alignment.normalize().multiplyScalar(0.04);
      desired.add(cohesion).add(alignment);
    }
    desired.add(separation.multiplyScalar(0.22));
    desired.y += (agent.preferredY - snapshot[i].y) * 0.35;
    desired.y = THREE.MathUtils.clamp(desired.y, 1.4, 2.6);
    desired.x = THREE.MathUtils.clamp(desired.x, base.x - 0.55, base.x + 0.55);
    desired.z = THREE.MathUtils.clamp(desired.z, base.z - 0.55, base.z + 0.55);
    keepBirdOutsideIsland(desired);
    desiredPositions.push(desired);
  }

  for (let i = 0; i < swallowAgents.length; i++) {
    const agent = swallowAgents[i];
    if (!agent.velocity) agent.velocity = new THREE.Vector3();
    const delta = desiredPositions[i].clone().sub(agent.group.position);
    const targetVelocity = delta.multiplyScalar(1.35);
    targetVelocity.clampLength(0, 0.9);
    agent.velocity.lerp(targetVelocity, 1 - Math.exp(-dt * 3.2));
    agent.group.position.addScaledVector(agent.velocity, dt);
    const baseNow = agent.curve.getPoint(agent.t);
    agent.group.position.x = THREE.MathUtils.clamp(agent.group.position.x, baseNow.x - 0.75, baseNow.x + 0.75);
    agent.group.position.z = THREE.MathUtils.clamp(agent.group.position.z, baseNow.z - 0.75, baseNow.z + 0.75);
    if (!Number.isFinite(agent.group.position.x) || !Number.isFinite(agent.group.position.y)) {
      agent.group.position.copy(baseNow);
      agent.velocity.set(0, 0, 0);
    }
    keepBirdOutsideIsland(agent.group.position);

    const tan = agent.curve.getTangent(agent.t);
    const tan2 = agent.curve.getTangent((agent.t + 0.008) % 1);
    agent.group.rotation.y = Math.atan2(-tan.z, tan.x);
    const turn = tan.x * tan2.z - tan.z * tan2.x;
    agent.group.rotation.z = THREE.MathUtils.clamp(turn * 3.5, -0.35, 0.35);

    const glide = ((agent.t * 2 + agent.phase / 6) % 1) < 0.25;
    const flap = glide ? 0.05 : Math.sin(t * 18 + agent.phase) * 0.5;
    if (agent.wingL) agent.wingL.rotation.x = flap;
    if (agent.wingR) agent.wingR.rotation.x = -flap;
  }
}

function updateWalker(dt, t) {
  if (walkerPaused) return;
  if (walkerState === "idle") {
    walkerWait -= dt;
    walkerLegL.rotation.x *= 0.88;
    walkerLegR.rotation.x *= 0.88;
    walkerArmL.rotation.x *= 0.88;
    walkerArmR.rotation.x *= 0.88;
    if (walkerWait <= 0) walkerState = "walk";
    return;
  }
  if (walkerState === "enter") return;
  if (walkerState === "walk") {
    const target = WALKER_PATH[walkerPathIndex];
    if (!target) {
      walkerState = "enter";
      return;
    }
    const dx = target.x - walker.position.x;
    const dy = target.y - walker.position.y;
    const dz = target.z - walker.position.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.006) {
      walkerPathIndex++;
      if (walkerPathIndex >= WALKER_PATH.length) {
        walkerState = "enter";
        walker.position.copy(WALKER_PATH[WALKER_PATH.length - 1]);
        playPortal();
        const startY = walker.position.y;
        const startZ = walker.position.z;
        tween(520, (e) => {
          walker.position.y = startY + (0.78 - startY) * e;
          walker.position.z = startZ + (1.08 - startZ) * e;
          walker.scale.setScalar(0.42 * (1 - e * 0.90));
        }, () => {
          walker.visible = false;
          setTimeout(resetWalker, 1250);
        }, easeOutCubic);
      }
      return;
    }
    const speed = 0.16;
    const step = Math.min(dist, speed * dt);
    walker.position.x += (dx / dist) * step;
    walker.position.y += (dy / dist) * step;
    walker.position.z += (dz / dist) * step;
    walker.rotation.y = Math.PI;
    walkerPhase += step * 58;
    const moving = dist > 0.0001;
    walkerLegL.rotation.x = moving ? Math.sin(walkerPhase) * 0.55 : 0;
    walkerLegR.rotation.x = moving ? -Math.sin(walkerPhase) * 0.55 : 0;
    walkerArmL.rotation.x = moving ? -Math.sin(walkerPhase) * 0.35 : 0;
    walkerArmR.rotation.x = moving ? Math.sin(walkerPhase) * 0.35 : 0;
  }
}

function updateRock(dt) {
  if (!rockDrop) return;
  rockAccumulator += dt;
  let guard = 0;
  while (rockAccumulator >= FIXED_STEP && guard < 4) {
    stepRock(FIXED_STEP);
    rockAccumulator -= FIXED_STEP;
    guard++;
  }
}

// ---------- Intro: frozen gate, then a horizontal box opening ----------
const introVeil = document.querySelector('#intro-veil');
const introStart = document.querySelector('#intro-start');
const INTRO_SEEN_KEY = 'weather-station.intro.seen.v2';
let introSeen = false;
try { introSeen = sessionStorage.getItem(INTRO_SEEN_KEY) === '1'; } catch (error) {}
const introEnabled = !reducedMotion && !PARAMS.has('nointro') && (!introSeen || PARAMS.has('intro'));
let introActive = false;
let introStarted = false;

function finishIntro() {
  introActive = false;
  if (introVeil) {
    introVeil.classList.remove('is-opening');
    introVeil.hidden = true;
  }
  document.body.classList.remove('intro');
  setTimeout(revealLocalNotice, 120);
}

function beginIntro() {
  if (introStarted) return;
  introStarted = true;
  introActive = true;
  try { sessionStorage.setItem(INTRO_SEEN_KEY, '1'); } catch (error) {}
  if (introStart) {
    introStart.disabled = true;
    introStart.innerHTML = '正在进入<span>…</span>';
  }
  if (introVeil) introVeil.classList.add('is-opening');

  const introGroup = activeSceneGroup;
  const introScale = activeSceneId === 'canopy' ? 0.84 : 1;
  const baseY = 0.1;
  introGroup.position.y = baseY - 0.28;
  introGroup.scale.setScalar(introScale);

  const introEndZoom = sceneZoomForViewport();
  camera.zoom = 1.06;
  camera.updateProjectionMatrix();

  // The station rises out of the opened box. Move the scene group, not the canvas,
  // so the WebGL image stays crisp.
  tween(1050, (e) => {
    introGroup.position.y = baseY - 0.28 + 0.28 * e;
  }, () => {
    introGroup.position.y = baseY;
  }, easeOutCubic);

  tween(1000, (e) => {
    camera.zoom = 1.06 - (1.06 - introEndZoom) * e;
    camera.updateProjectionMatrix();
  }, () => {
    camera.zoom = introEndZoom;
    zoomTarget = introEndZoom;
    zoomCurrent = introEndZoom;
    camera.updateProjectionMatrix();
  }, easeOutCubic);

  // HUD starts after the box mouth is open, while the station continues to rise.
  setTimeout(() => document.body.classList.remove('intro'), 550);
  setTimeout(finishIntro, 1800);
}

if (introEnabled) {
  if (introStart) introStart.addEventListener('click', beginIntro);
  if (introVeil) {
    introVeil.addEventListener('click', (event) => {
      if (event.target.closest('.intro-inner')) return;
      beginIntro();
    });
  }
} else {
  // Refresh / screenshots / reduced motion: skip the full entrance.
  document.body.classList.remove('intro');
  if (introVeil) introVeil.hidden = true;
  if (introStart) introStart.disabled = true;
}

// A one-time, dismissible disclosure for direct visitors. It does not block the scene.
const LOCAL_NOTICE_KEY = 'weather-station.local-notice.v2';
function revealLocalNotice() {
  if (!localNotice) return;
  try {
    if (localStorage.getItem(LOCAL_NOTICE_KEY) === '1') return;
  } catch (error) {}
  localNotice.hidden = false;
  requestAnimationFrame(() => localNotice.classList.add('is-visible'));
}
function dismissLocalNotice() {
  if (!localNotice) return;
  try { localStorage.setItem(LOCAL_NOTICE_KEY, '1'); } catch (error) {}
  localNotice.classList.remove('is-visible');
  setTimeout(() => { localNotice.hidden = true; }, 180);
}
if (localNoticeDismiss) {
  localNoticeDismiss.addEventListener('click', (event) => {
    event.stopPropagation();
    dismissLocalNotice();
  });
}
if (!introEnabled) setTimeout(revealLocalNotice, 700);

// ---------- Animate ----------// ---------- Animate ----------// ---------- Animate ----------
const t0 = performance.now();
let last = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const t = (now - t0) * 0.001;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (autoWeather && !weatherBlend) {
    autoTimer += dt;
    if (autoTimer > 9) {
      autoTimer = 0;
      const index = WEATHER_CYCLE.indexOf(state.weather);
      setWeather(WEATHER_CYCLE[(index + 1) % WEATHER_CYCLE.length]);
    }
  }
  if (weatherBlend) {
    weatherBlend.t = Math.min(1, (now - weatherBlend.startedAt) / weatherBlend.duration);
    const e = weatherBlend.t * weatherBlend.t * (3 - 2 * weatherBlend.t);
    applyWeatherBlend(weatherBlend.from, weatherBlend.to, e);
    if (weatherBlend.t >= 1) {
      applyWeatherBlend(weatherBlend.to, weatherBlend.to, 1);
      weatherBlend = null;
    }
    updateWeatherUI();
  }
  updateTweens(now);
  if (!dragging) {
    activeSceneGroup.rotation.y += yawVelocity * dt;
    yawVelocity *= Math.exp(-dt * 4.5);
    if (Math.abs(yawVelocity) < 0.01) yawVelocity = 0;
  }
  if (!introActive && Math.abs(zoomCurrent - zoomTarget) > 0.0005) {
    zoomCurrent += (zoomTarget - zoomCurrent) * (1 - Math.exp(-dt * 10));
    camera.zoom = zoomCurrent;
    camera.updateProjectionMatrix();
  }
  const ambient = !reducedMotion;
  updateWeatherSurface(dt, ambient);
  ambientFrame += 1;
  updateFogLayers(dt, ambient);
  updateCloudAndWind(dt, ambient);
  if (ambient) updateSceneModules(dt, t);
  if (ambient) {
    if (canopyScene.group.visible) canopyScene.update(dt, state.weather, weatherValues[state.weather]);
    if (duneScene.group.visible) duneScene.update(dt, state.weather, weatherValues[state.weather]);
    if (tundraScene.group.visible) tundraScene.update(dt, state.weather, weatherValues[state.weather]);
    if (cliffScene.group.visible) cliffScene.update(dt, state.weather, weatherValues[state.weather]);
  }
  updateRain(dt);
  updateSnow(dt);
  updateStorm(dt);

  if (ambient) {
    cloudVane.rotation.y += dt * (0.18 + (currentWeatherValue('wind', 0.2) * 0.8));
    goldDuck.rotation.y = -0.5 + Math.sin(t * 0.6) * 0.06;
    duckHead.rotation.x = Math.sin(t * 0.9) * 0.04;
    flockTimer += dt;
    if (flockTimer > 24) { flockTimer = 0; flockPulse = 1; }
    flockPulse = Math.max(0, flockPulse - dt * 0.32);
    birdAccumulator = Math.min(birdAccumulator + dt, 0.05);
    let birdSteps = 0;
    // Low-power devices keep the flock but update it at half rate.
    if (!lowPowerAmbient || ambientFrame % 2 === 0) {
      while (birdAccumulator >= 1 / 60 && birdSteps < 3) {
        updateBirds(1 / 60, t);
        birdAccumulator -= 1 / 60;
        birdSteps++;
      }
    }
    updateWalker(dt, t);
    updatePortal(dt);
    updateRipples(dt);
    updateCape(dt, walkerState === 'walk' ? 1 : 0, walkerState === 'enter' ? 1 : 0);
    water.position.y = 0.42 + Math.sin(t * 1.7) * 0.003;
    rocks.forEach((r, i) => {
      r.position.y = r.userData.baseY + Math.sin(t * 0.9 + i * 1.7) * 0.035;
      r.rotation.y += 0.0012;
    });
  }

  updateCursor();
  hoverAccumulator += dt;
  if (hoverAccumulator > 0.06) {
    hoverAccumulator = 0;
    updateHover();
  }
  updateRock(dt);
  scheduleAmbientEvent(dt);
  const lanternBase = VARIANTS[state.weather].rain ? 0.85 : 0.45;
  lanternBoost += (1 - lanternBoost) * Math.min(1, dt * 2.2);
  lanternLight.intensity = ambient
    ? lanternBase * (0.92 + Math.sin(t * 3.1) * 0.05) * lanternBoost
    : lanternBase * lanternBoost;
  tickTime();
  applyTimeScene(timeLightBase());
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);

window.__SPIKE__ = { scene, camera, renderer, setWeather, swapModule, state, previewCard: async () => { await DECOR_READY; const entry = getTodayMood(); if (!entry) return null; const cardArt = await loadCardArtForEntry(entry); return drawCardFront(entry, cardArt).toDataURL('image/png'); } };
