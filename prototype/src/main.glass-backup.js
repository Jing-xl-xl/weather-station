import * as THREE from 'three';

const app = document.querySelector('#app');

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);

// ---------- Scene & camera ----------
const scene = new THREE.Scene();
scene.background = makeBackdrop();

const camera = new THREE.OrthographicCamera(-5.6, 5.6, 5.6, -5.6, 0.1, 100);
camera.position.set(14, 12, 14);
camera.lookAt(0, 0.2, 0);

// ---------- Lights ----------
const hemi = new THREE.HemisphereLight('#fff6ea', '#8fb7b3', 1.55);
scene.add(hemi);

const key = new THREE.DirectionalLight('#ffe3bf', 2.0);
key.position.set(-6, 12, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 1;
key.shadow.camera.far = 40;
key.shadow.camera.left = -6;
key.shadow.camera.right = 6;
key.shadow.camera.top = 7;
key.shadow.camera.bottom = -6;
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.02;
scene.add(key);

const fill = new THREE.DirectionalLight('#bfe0e8', 1.35);
fill.position.set(9, 5, -5);
scene.add(fill);

const frontFill = new THREE.DirectionalLight('#ffe9d0', 0.85);
frontFill.position.set(2, 5, 10);
scene.add(frontFill);

const rim = new THREE.DirectionalLight('#ffd6b0', 0.55);
rim.position.set(-7, 6, -9);
scene.add(rim);

// ---------- Helpers ----------
function makeBackdrop() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#e8b7a2');
  g.addColorStop(0.55, '#f3d3bf');
  g.addColorStop(1, '#fdf4e8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);

  const glow = ctx.createRadialGradient(512, 410, 60, 512, 410, 600);
  glow.addColorStop(0, 'rgba(255,248,232,0.62)');
  glow.addColorStop(0.55, 'rgba(255,244,226,0.18)');
  glow.addColorStop(1, 'rgba(255,244,226,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 1024);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePatternTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(217,171,92,0.78)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.strokeStyle = 'rgba(63,127,122,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      const cx = 42 + i * 58;
      const cy = 42 + j * 58;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx + 14, cy);
      ctx.lineTo(cx, cy + 14);
      ctx.lineTo(cx - 14, cy);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(217,171,92,0.65)';
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.arc(42 + i * 58, 42 + j * 58, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const materialCache = new Map();
const mat = (color, extra = {}) => {
  const key = color + '|' + JSON.stringify(extra);
  if (!materialCache.has(key)) {
    materialCache.set(
      key,
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness: 0.88,
        metalness: 0.02,
        flatShading: true,
        ...extra,
      })
    );
  }
  return materialCache.get(key);
};

const C = {
  cream: '#fbf2e4',
  cream2: '#f6e7d4',
  sand: '#f2d4bd',
  peach: '#f4bda4',
  coral: '#d97a6a',
  mint: '#d5e9dc',
  sage: '#a9cbb8',
  teal: '#3e7f79',
  tealDark: '#285b58',
  gold: '#d9ab5c',
  goldLight: '#f2cf86',
  dark: '#2f4f4c',
};

const goldMat = new THREE.MeshStandardMaterial({
  color: '#d8a84f',
  roughness: 0.34,
  metalness: 0.62,
  emissive: '#3a2200',
  emissiveIntensity: 0.18,
  flatShading: true,
});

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
  return addMesh(
    parent,
    new THREE.CylinderGeometry(rt, rb, h, seg),
    mat(color, extra),
    [x, y, z]
  );
}

// ---------- Base ----------
const base = new THREE.Group();
base.position.y = 0;
scene.add(base);

// narrow stand; the cut glass opening sits directly in the brass cup
cylinder(base, 0.85, 1.0, 0.2, 8, '#efe4d2', 0, -2.62, 0);
cylinder(base, 1.0, 1.15, 0.18, 8, '#c9a45c', 0, -2.79, 0, {
  roughness: 0.3,
  metalness: 0.5,
});
cylinder(base, 0.34, 0.48, 0.3, 8, '#c9a45c', 0, -2.39, 0, {
  roughness: 0.3,
  metalness: 0.5,
});
cylinder(base, 0.82, 0.6, 0.18, 8, '#c9a45c', 0, -2.35, 0, {
  roughness: 0.3,
  metalness: 0.5,
});
const glassRim = new THREE.Mesh(
  new THREE.TorusGeometry(0.73, 0.022, 8, 32),
  mat('#8a5a34', { roughness: 0.35, metalness: 0.4 })
);
glassRim.rotation.x = Math.PI / 2;
glassRim.position.y = -2.258;
glassRim.castShadow = true;
base.add(glassRim);

const glassFoot = new THREE.Mesh(
  new THREE.TorusGeometry(0.84, 0.04, 8, 32),
  mat('#e0bd74', { roughness: 0.28, metalness: 0.55 })
);
glassFoot.rotation.x = Math.PI / 2;
glassFoot.position.y = -2.25;
glassFoot.castShadow = true;
base.add(glassFoot);

// ---------- Island ----------
const island = new THREE.Group();
island.position.y = 0.05;
island.scale.setScalar(1.0);
scene.add(island);

const patternTex = makePatternTexture();
const patternMat = new THREE.MeshBasicMaterial({
  map: patternTex,
  transparent: true,
  opacity: 0.8,
  depthWrite: false,
  side: THREE.DoubleSide,
});

function patternPanel(parent, w, h, x, y, z, rotY = 0) {
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), patternMat);
  panel.position.set(x, y, z);
  panel.rotation.y = rotY;
  panel.renderOrder = 2;
  parent.add(panel);
  return panel;
}

function stairs(parent, { x, y, z, w, d, steps, stepH, color = C.cream2, dir = 'z' }) {
  for (let i = 0; i < steps; i++) {
    const h = stepH * (i + 1);
    const sx = x + (dir === 'x' ? i * d : 0);
    const sz = z + (dir === 'z' ? -i * d : 0);
    box(parent, w, h, d, color, sx, y + h / 2, sz);
  }
}

function arch(parent, { x, y, z, w = 1.0, h = 0.95, d = 0.22, rotY = 0, color = C.cream2 }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);

  box(g, w, h, d, color, 0, h / 2, -d / 2);
  const pw = 0.16;
  box(g, pw, h * 0.78, d * 1.16, color, -w * 0.35, h * 0.39, 0.02);
  box(g, pw, h * 0.78, d * 1.16, color, w * 0.35, h * 0.39, 0.02);

  const top = new THREE.Mesh(new THREE.TorusGeometry(w * 0.35, 0.07, 8, 16, Math.PI), mat(color));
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

  box(g, w * 0.74, 0.035, d * 1.18, C.gold, 0, h * 0.78 + 0.075, 0.02);
  box(g, pw * 1.35, 0.05, d * 1.2, C.gold, -w * 0.35, h * 0.78, 0.02);
  box(g, pw * 1.35, 0.05, d * 1.2, C.gold, w * 0.35, h * 0.78, 0.02);
  return g;
}

function tower(parent, { x, y, z, r = 0.3, h = 1.0, color = C.cream, domeColor = C.coral }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);

  cylinder(g, r, r * 1.08, h, 8, color, 0, h / 2, 0);
  cylinder(g, r * 1.2, r * 1.28, 0.08, 8, C.gold, 0, 0.04, 0);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(r * 1.18, 0.022, 8, 24),
    mat(C.gold, { metalness: 0.5, roughness: 0.3 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = h * 0.7;
  g.add(ring);

  const winMat = new THREE.MeshBasicMaterial({ color: C.tealDark });
  for (const [wx, wz] of [[0, r * 0.98], [r * 0.98, 0], [-r * 0.98, 0]]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.17), winMat);
    win.position.set(wx, h * 0.48, wz);
    win.lookAt(wx * 2, h * 0.48, wz * 2);
    g.add(win);
  }

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(r * 1.12, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    mat(domeColor)
  );
  dome.position.y = h;
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);

  cylinder(g, 0.02, 0.02, 0.2, 6, C.gold, 0, h + r * 0.75, 0);
  return g;
}

function obelisk(parent, { x, y, z, h = 1.0, color = C.cream }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  cylinder(g, 0.025, 0.09, h, 4, color, 0, h / 2, 0);
  box(g, 0.15, 0.035, 0.15, C.gold, 0, h, 0);
  box(g, 0.2, 0.05, 0.2, C.gold, 0, 0.025, 0);
  return g;
}

function tree(parent, { x, y, z, s = 1, round = false }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  cylinder(g, 0.05 * s, 0.08 * s, 0.4 * s, 5, '#8a6a4f', 0, 0.2 * s, 0);

  if (round) {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 * s, 0), mat(C.sage));
    crown.position.y = 0.58 * s;
    crown.castShadow = true;
    crown.receiveShadow = true;
    g.add(crown);
    const top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 * s, 0), mat(C.mint));
    top.position.y = 0.78 * s;
    top.castShadow = true;
    g.add(top);
  } else {
    addMesh(g, new THREE.ConeGeometry(0.3 * s, 0.7 * s, 6), mat(C.sage), [0, 0.62 * s, 0]);
    addMesh(g, new THREE.ConeGeometry(0.22 * s, 0.52 * s, 6), mat(C.mint), [0, 0.95 * s, 0]);
    addMesh(g, new THREE.ConeGeometry(0.14 * s, 0.34 * s, 6), mat(C.mint), [0, 1.2 * s, 0]);
  }
  return g;
}

function cactus(parent, { x, y, z, s = 1 }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  cylinder(g, 0.07 * s, 0.085 * s, 0.34 * s, 6, C.sage, 0, 0.17 * s, 0);
  const armL = cylinder(g, 0.04 * s, 0.05 * s, 0.2 * s, 6, C.sage, -0.1 * s, 0.22 * s, 0);
  armL.rotation.z = 0.7;
  const armR = cylinder(g, 0.04 * s, 0.05 * s, 0.17 * s, 6, C.sage, 0.1 * s, 0.18 * s, 0);
  armR.rotation.z = -0.8;
  const flower = new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 6, 4), mat(C.coral));
  flower.position.set(0, 0.37 * s, 0);
  g.add(flower);
  return g;
}

function lantern(parent, { x, y, z, s = 1, lit = true }) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  box(g, 0.14 * s, 0.03 * s, 0.14 * s, C.gold, 0, 0.015 * s, 0);
  box(g, 0.03 * s, 0.2 * s, 0.03 * s, C.gold, 0, 0.13 * s, 0);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(0.1 * s, 0.12 * s, 0.1 * s),
    new THREE.MeshStandardMaterial({
      color: '#ffd27a',
      emissive: '#ff9a3c',
      emissiveIntensity: lit ? 1.3 : 0.15,
      roughness: 0.4,
    })
  );
  glow.position.y = 0.18 * s;
  g.add(glow);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.1 * s, 0.08 * s, 4), mat(C.gold));
  roof.position.y = 0.28 * s;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  return g;
}

function railing(parent, { x, y, z, len, axis = 'x', color = C.gold }) {
  const n = Math.max(2, Math.round(len / 0.32));
  for (let i = 0; i <= n; i++) {
    const t = -len / 2 + (len * i) / n;
    const px = axis === 'x' ? x + t : x;
    const pz = axis === 'z' ? z + t : z;
    box(parent, 0.028, 0.22, 0.028, color, px, y + 0.11, pz);
  }
  if (axis === 'x') box(parent, len, 0.025, 0.025, color, x, y + 0.22, z);
  else box(parent, 0.025, 0.025, len, color, x, y + 0.22, z);
}

// floating rock base
cylinder(island, 1.9, 0.22, 1.35, 6, C.tealDark, 0, -0.95, 0);
// terraces
box(island, 3.8, 0.4, 3.0, C.cream, 0, 0, 0);
box(island, 3.1, 0.4, 2.5, C.sand, 0, 0.4, -0.05);
box(island, 2.4, 0.36, 1.95, C.cream2, 0, 0.98, 0);
box(island, 1.7, 0.36, 1.35, C.mint, 0.08, 1.3, 0.08);
box(island, 1.05, 0.28, 0.85, C.cream, 0.08, 1.6, 0);

// thin gold borders on each terrace top (reads as inlay, not a fence)
function terraceBorder(w, d, x, y, z) {
  const t = 0.022;
  const inset = 0.08;
  box(island, w - inset * 2, t, 0.02, C.gold, x, y, z - d / 2 + inset);
  box(island, w - inset * 2, t, 0.02, C.gold, x, y, z + d / 2 - inset);
  box(island, 0.02, t, d - inset * 2, C.gold, x - w / 2 + inset, y, z);
  box(island, 0.02, t, d - inset * 2, C.gold, x + w / 2 - inset, y, z);
}
terraceBorder(3.66, 2.86, 0, 0.405, 0);
terraceBorder(2.96, 2.36, 0, 0.805, -0.05);
terraceBorder(2.26, 1.86, 0, 1.165, 0);
terraceBorder(1.56, 1.26, 0.08, 1.485, 0.08);
terraceBorder(0.91, 0.76, 0.08, 1.745, 0);

// staircases
stairs(island, { x: 0.08, y: 0.4, z: 1.52, w: 0.62, d: 0.22, steps: 6, stepH: 0.067, color: C.cream2 });
stairs(island, { x: 0.95, y: 0.8, z: 0.98, w: 0.5, d: 0.24, steps: 5, stepH: 0.072, color: C.cream });
stairs(island, { x: -0.62, y: 1.16, z: -0.5, w: 0.36, d: 0.22, steps: 4, stepH: 0.08, color: C.cream2 });
stairs(island, { x: 0.28, y: 1.48, z: 0.38, w: 0.3, d: 0.2, steps: 3, stepH: 0.087, color: C.cream });

// arches
arch(island, { x: 0.08, y: 0.8, z: 0.92, w: 1.3, h: 1.0, d: 0.22, color: C.cream2 });
arch(island, { x: -0.95, y: 0.8, z: -0.82, w: 0.55, h: 0.62, d: 0.18, color: C.cream });
arch(island, { x: -0.35, y: 0.8, z: -0.82, w: 0.55, h: 0.62, d: 0.18, color: C.cream });
arch(island, { x: 0.25, y: 0.8, z: -0.82, w: 0.55, h: 0.62, d: 0.18, color: C.cream });
arch(island, { x: 0.78, y: 1.16, z: 0.55, w: 0.55, h: 0.58, d: 0.16, color: C.cream2 });

// towers
tower(island, { x: 0.5, y: 1.48, z: -0.08, r: 0.24, h: 0.92, color: C.cream, domeColor: C.coral });
tower(island, { x: -0.88, y: 0.8, z: -0.28, r: 0.2, h: 0.62, color: C.cream2, domeColor: C.mint });

// obelisks
obelisk(island, { x: -1.5, y: 0.4, z: 0.35, h: 1.05, color: C.cream });

// trees
tree(island, { x: -1.35, y: 0.4, z: 0.95, s: 1.0 });
tree(island, { x: 1.3, y: 0.8, z: 0.72, s: 0.95 });
tree(island, { x: -1.02, y: 1.16, z: -0.45, s: 0.8 });
tree(island, { x: 1.28, y: 1.16, z: 0.18, s: 0.85, round: true });

// cacti
cactus(island, { x: -0.45, y: 0.4, z: 1.18, s: 1.0 });
cactus(island, { x: 0.42, y: 0.4, z: 1.22, s: 0.8 });
cactus(island, { x: 1.38, y: 0.8, z: 0.08, s: 0.9 });
cactus(island, { x: 0.18, y: 1.16, z: 0.55, s: 0.75 });

// water pool + bridge + waterfall
const water = new THREE.Mesh(
  new THREE.CylinderGeometry(0.66, 0.66, 0.05, 24),
  new THREE.MeshStandardMaterial({ color: '#4f9c9a', roughness: 0.22, metalness: 0.12 })
);
water.position.set(-0.82, 0.42, 0.72);
water.receiveShadow = true;
island.add(water);
const waterRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.028, 8, 24), mat(C.cream));
waterRing.rotation.x = Math.PI / 2;
waterRing.position.set(-0.82, 0.44, 0.72);
island.add(waterRing);
for (let i = 0; i < 2; i++) {
  const ripple = new THREE.Mesh(
    new THREE.TorusGeometry(0.2 + i * 0.16, 0.008, 6, 24),
    new THREE.MeshBasicMaterial({ color: '#bfe7df', transparent: true, opacity: 0.55 - i * 0.18 })
  );
  ripple.rotation.x = Math.PI / 2;
  ripple.position.set(-0.82, 0.455, 0.72);
  island.add(ripple);
}
box(island, 1.0, 0.06, 0.2, C.cream, -0.82, 0.55, 0.72);
const waterfall = new THREE.Mesh(
  new THREE.BoxGeometry(0.18, 0.42, 0.035),
  new THREE.MeshStandardMaterial({ color: '#9ed8d2', roughness: 0.25, metalness: 0.1 })
);
waterfall.position.set(-0.82, 0.62, 1.02);
island.add(waterfall);

// railings

// facade niches + flat gold trim (no fences)
function niche(x, y, z, w = 0.24, h = 0.3) {
  const frame = 0.04;
  box(island, w + 0.08, frame, 0.03, C.cream, x, y + h / 2 + 0.02, z);
  box(island, w + 0.08, frame, 0.03, C.cream, x, y - h / 2 - 0.02, z);
  box(island, frame, h + 0.08, 0.03, C.cream, x - w / 2 - 0.02, y, z);
  box(island, frame, h + 0.08, 0.03, C.cream, x + w / 2 + 0.02, y, z);
  const dark = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: C.tealDark })
  );
  dark.position.set(x, y, z + 0.022);
  island.add(dark);
  box(island, w + 0.12, 0.025, 0.04, C.gold, x, y + h / 2 + 0.05, z + 0.005);
}
niche(-1.45, 0.22, 1.518, 0.26, 0.3);
niche(1.45, 0.22, 1.518, 0.26, 0.3);
niche(-1.0, 0.6, 1.268, 0.22, 0.24);
niche(1.05, 0.6, 1.268, 0.22, 0.24);


// tower door + gold band
box(island, 0.13, 0.22, 0.02, C.tealDark, 0.5, 1.6, 0.17);
box(island, 0.2, 0.03, 0.03, C.gold, 0.5, 1.72, 0.18);
const domeBand = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.018, 6, 24), mat(C.gold));
domeBand.rotation.x = Math.PI / 2;
domeBand.position.set(0.5, 2.4, -0.08);
island.add(domeBand);

// gold inlay path on the main terrace
box(island, 1.1, 0.018, 0.035, C.gold, 0.15, 0.812, 0.66);
box(island, 0.035, 0.018, 0.62, C.gold, 0.68, 0.812, 0.38);
box(island, 0.55, 0.018, 0.035, C.gold, 0.42, 0.812, 0.08);
box(island, 0.035, 0.018, 0.5, C.gold, -0.2, 1.182, 0.28);
box(island, 0.7, 0.018, 0.035, C.gold, 0.08, 1.182, 0.52);

// pattern panels
patternPanel(island, 1.25, 0.28, -0.95, 0.21, 1.512);
patternPanel(island, 0.9, 0.26, 0.35, 0.61, 1.212);
patternPanel(island, 1.0, 0.28, 1.912, 0.21, 0.35, Math.PI / 2);
patternPanel(island, 0.9, 0.16, 0.08, 1.62, 0.948);

// lanterns
lantern(island, { x: 0.02, y: 0.8, z: 1.18, s: 1.0 });
lantern(island, { x: 1.02, y: 1.48, z: 0.42, s: 0.85 });
const lanternLight = new THREE.PointLight('#ffb36b', 0.55, 2.0, 2);
lanternLight.position.set(0.02, 1.05, 1.18);
island.add(lanternLight);

// gold bird on the upper terrace rail
const bird = new THREE.Group();
bird.position.set(1.34, 1.52, 0.84);
island.add(bird);
const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), goldMat);
body.scale.set(1.35, 0.9, 0.9);
bird.add(body);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), goldMat);
head.position.set(0.13, 0.11, 0);
bird.add(head);
const beak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 4), goldMat);
beak.rotation.z = -Math.PI / 2;
beak.position.set(0.22, 0.1, 0);
bird.add(beak);
const tail = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 4), goldMat);
tail.rotation.x = Math.PI / 2;
tail.position.set(-0.13, 0.02, 0.02);
bird.add(tail);
bird.traverse((o) => {
  if (o.isMesh) {
    o.castShadow = true;
    o.receiveShadow = true;
  }
});

// sun disc
const sun = new THREE.Mesh(
  new THREE.CircleGeometry(0.26, 40),
  new THREE.MeshBasicMaterial({ color: '#e7b95f', transparent: true, opacity: 0.95 })
);
sun.position.set(1.3, 1.95, -1.25);
sun.lookAt(camera.position);
scene.add(sun);
const sunRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.33, 0.01, 8, 40),
  new THREE.MeshBasicMaterial({ color: '#f4d68b', transparent: true, opacity: 0.35 })
);
sunRing.visible = false;

// floating rocks
const rocks = [];
for (let i = 0; i < 9; i++) {
  const r = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.1 + Math.random() * 0.09, 0),
    mat(i % 2 === 0 ? C.mint : C.sage)
  );
  const a = (i / 9) * Math.PI * 2 + 0.35;
  r.position.set(Math.cos(a) * (1.9 + Math.random() * 0.45), 0.15 + Math.random() * 1.8, Math.sin(a) * (1.55 + Math.random() * 0.4));
  r.userData.baseY = r.position.y;
  r.castShadow = true;
  island.add(r);
  rocks.push(r);
}

const contactShadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.95, 32),
  new THREE.MeshBasicMaterial({ color: '#5b3b2e', transparent: true, opacity: 0.22, depthWrite: false })
);
contactShadow.rotation.x = -Math.PI / 2;
contactShadow.position.set(0, -2.6, 0);
scene.add(contactShadow);

// soft shadow floor
const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.ShadowMaterial({ color: '#5b3b2e', opacity: 0.09 })
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -3.4;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

// ---------- Glass ----------
const glassScene = new THREE.Scene();
const glassMat = new THREE.ShaderMaterial({
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uRefraction: { value: 0.02 },
    uTint: { value: new THREE.Color('#f9ffff') },
  },
  vertexShader: /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    void main() {
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vViewPosition = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uRefraction;
    uniform vec3 uTint;
    varying vec3 vNormal;
    varying vec3 vViewPosition;

    void main() {
      vec3 n = normalize(vNormal);
      vec3 v = normalize(vViewPosition);
      float fresnel = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      vec2 uv = gl_FragCoord.xy / uResolution;
      vec2 offset = n.xy * uRefraction * (0.35 + 0.75 * fresnel);

      float r = texture2D(tDiffuse, uv + offset * 1.00).r;
      float g = texture2D(tDiffuse, uv + offset * 1.02).g;
      float b = texture2D(tDiffuse, uv + offset * 1.04).b;
      vec3 col = vec3(r, g, b) * uTint;

      col += fresnel * vec3(0.90, 0.97, 1.0) * 0.28;
      col = mix(col, vec3(0.34, 0.46, 0.48), smoothstep(0.82, 1.0, fresnel) * 0.20);

      vec3 l1 = normalize(vec3(-0.55, 0.82, 0.6));
      vec3 l2 = normalize(vec3(0.72, 0.5, 0.58));
      float h1 = pow(max(dot(n, l1), 0.0), 180.0);
      float h2 = pow(max(dot(n, l2), 0.0), 240.0);
      col += (h1 * 0.5 + h2 * 0.32) * vec3(1.0, 0.97, 0.9);

      // warm reflection where the ball meets the brass cradle
      float bottom = smoothstep(0.55, 1.0, -n.y);
      col = mix(col, vec3(0.62, 0.45, 0.32), bottom * 0.10);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
  transparent: false,
  depthWrite: false,
  depthTest: false,
  side: THREE.FrontSide,
});

const glassMesh = new THREE.Mesh(new THREE.SphereGeometry(2.9, 64, 48, 0, Math.PI * 2, 0, Math.PI * 0.92), glassMat);
glassMesh.position.set(0, 0.55, 0);
glassMesh.renderOrder = 20;
glassScene.add(glassMesh);

// ---------- Render target ----------
const rtSize = new THREE.Vector2();
renderer.getDrawingBufferSize(rtSize);
const rt = new THREE.WebGLRenderTarget(rtSize.x, rtSize.y, {
  minFilter: THREE.LinearFilter,
  magFilter: THREE.LinearFilter,
  format: THREE.RGBAFormat,
});
glassMat.uniforms.tDiffuse.value = rt.texture;
glassMat.uniforms.uResolution.value.set(rtSize.x, rtSize.y);

// ---------- Resize ----------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / h;
  const halfH = 4.8;
  renderer.setSize(w, h);
  camera.left = -halfH * aspect;
  camera.right = halfH * aspect;
  camera.top = halfH;
  camera.bottom = -halfH;
  camera.updateProjectionMatrix();

  renderer.getDrawingBufferSize(rtSize);
  rt.setSize(rtSize.x, rtSize.y);
  glassMat.uniforms.uResolution.value.set(rtSize.x, rtSize.y);
}
window.addEventListener('resize', resize);
resize();

// ---------- Animate ----------
const birdBaseY = bird.position.y;
let t0 = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const t = (now - t0) * 0.001;

  bird.position.y = birdBaseY + Math.sin(t * 2.1) * 0.022;
  bird.rotation.y = Math.sin(t * 1.3) * 0.12;
  sun.rotation.z = Math.sin(t * 0.35) * 0.03;
  sunRing.rotation.z = Math.sin(t * 0.35) * 0.03;
  water.position.y = 0.27 + Math.sin(t * 1.7) * 0.004;
  rocks.forEach((r, i) => {
    r.position.y = r.userData.baseY + Math.sin(t * 0.9 + i * 1.7) * 0.04;
    r.rotation.y += 0.0015;
  });

  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.render(scene, camera);

  renderer.autoClear = false;
  renderer.render(glassScene, camera);
  renderer.autoClear = true;
}
requestAnimationFrame(animate);

// expose for debugging / screenshots
window.__SPIKE__ = { scene, camera, renderer, glassMat };
