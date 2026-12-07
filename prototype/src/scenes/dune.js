import * as THREE from 'three';

const C = {
  sand: '#d8ba8b', sandLight: '#ecd4a5', sandDark: '#b88f60', sandShade: '#9e7651',
  rock: '#8a6a4e', rockDark: '#604b38', stone: '#a89a83',
  cream: '#f0e1c4', cream2: '#ddcba9', wood: '#98714b', woodDark: '#6e4f34',
  teal: '#3d7771', tealDark: '#294f4c', gold: '#cba05a', goldLight: '#efd08c',
  coral: '#c97866', water: '#78aaa0', window: '#ffd28a',
  fox: '#d38f56', foxLight: '#eac49c', foxDark: '#8d5738',
  cactus: '#6e8b62', cactusLight: '#9aaf7f', snow: '#e6ece4',
};

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.88, metalness: 0.02, flatShading: true, ...extra });
}
function mesh(geo, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...position);
  m.rotation.set(...rotation);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function box(parent, w, h, d, color, x, y, z, extra) {
  const m = mesh(new THREE.BoxGeometry(w, h, d), mat(color, extra), [x, y, z]);
  parent.add(m);
  return m;
}
function cyl(parent, r1, r2, h, color, x, y, z, seg = 7, extra) {
  const m = mesh(new THREE.CylinderGeometry(r2, r1, h, seg), mat(color, extra), [x, y, z]);
  parent.add(m);
  return m;
}
function cone(parent, r, h, color, x, y, z, seg = 6) {
  const m = mesh(new THREE.ConeGeometry(r, h, seg), mat(color), [x, y, z]);
  parent.add(m);
  return m;
}
function ico(parent, r, color, x, y, z, detail = 0) {
  const m = mesh(new THREE.IcosahedronGeometry(r, detail), mat(color), [x, y, z]);
  parent.add(m);
  return m;
}
function branch(parent, a, b, r1, r2, color) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const dir = end.clone().sub(start);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, dir.length(), 6), mat(color));
  m.position.copy(start).add(end).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function buildDuneScene() {
  const group = new THREE.Group();
  group.name = 'dune-station';
  group.scale.setScalar(0.9);

  // Keep all sand inside the island rim.
  const TOP = 0.3;
  const RIM_R = 2.16;
  const flattenAt = (x, z, cx, cz, radius) => smoothstep(radius * 0.64, radius * 1.3, Math.hypot(x - cx, z - cz));
  function heightAt(x, z) {
    const r = Math.hypot(x, z);
    let h = 0;
    // main crescent ridge
    const crest = -0.18 + Math.sin(x * 2.25 + 0.4) * 0.3 + Math.cos(x * 4.4) * 0.08;
    h += 0.6 * Math.exp(-((z - crest) ** 2) / (2 * 0.34 * 0.34));
    // secondary windward ridge
    const crest2 = 0.55 + Math.sin(x * 3.1 - 0.3) * 0.14;
    h += 0.27 * Math.exp(-((z - crest2) ** 2) / (2 * 0.25 * 0.25));
    // small back-left dune
    h += 0.13 * Math.exp(-(((x + 1.18) ** 2) + ((z + 0.8) ** 2)) / (2 * 0.3 * 0.3));
    // new crescent dune at the back-right
    h += 0.38 * Math.exp(-(((x - 0.95) ** 2) / 0.38) - (((z + 1.15) ** 2) / 0.14));
    // flat clearings for tower, pavilion, oasis and paths
    h *= flattenAt(x, z, 0.92, 0.18, 0.74);
    h *= flattenAt(x, z, -1.12, 0.42, 0.82);
    h *= flattenAt(x, z, 1.32, -0.72, 0.56);
    h *= flattenAt(x, z, 0.05, 1.0, 0.48);
    // rim falloff
    h *= 1 - smoothstep(RIM_R * 0.83, RIM_R, r);
    return TOP + h;
  }

  // Sandstone base / strata
  const rock = cone(group, 2.36, 1.85, C.rockDark, 0, -1.07, 0, 9);
  rock.rotation.x = Math.PI;
  cyl(group, 2.4, 2.5, 0.22, '#8e6f50', 0, -0.16, 0, 9);
  cyl(group, 2.32, 2.36, 0.2, '#a47d58', 0, 0.02, 0, 9);
  cyl(group, 2.2, 2.24, 0.17, C.sandShade, 0, 0.18, 0, 9);
  cyl(group, 2.24, 2.3, 0.12, C.sandDark, 0, 0.28, 0, 9);
  // rim stones / broken sandstone
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const rr = 2.17 + (i % 2) * 0.08;
    const stone = ico(group, 0.11 + (i % 3) * 0.04, i % 2 ? C.rock : C.sandShade, Math.cos(a) * rr, 0.21, Math.sin(a) * rr, 0);
    stone.scale.y = 0.6;
  }

  // Radial terrain mesh, clipped to the rim and coloured by height.
  const rings = 11;
  const segments = 40;
  const positions = [];
  const colors = [];
  const indices = [];
  const colorBase = new THREE.Color(C.sand);
  const colorLight = new THREE.Color(C.sandLight);
  const colorDark = new THREE.Color(C.sandDark);
  positions.push(0, heightAt(0, 0), 0);
  colors.push(colorBase.r, colorBase.g, colorBase.b);
  for (let ring = 1; ring <= rings; ring++) {
    const rr = (ring / rings) * RIM_R;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const x = Math.cos(a) * rr;
      const z = Math.sin(a) * rr;
      const y = heightAt(x, z);
      positions.push(x, y, z);
      const t = Math.max(0, Math.min(1, (y - TOP) / 0.55));
      const c = colorBase.clone().lerp(colorLight, t * 0.8).lerp(colorDark, (1 - t) * 0.18);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let s = 0; s < segments; s++) {
    const a = 1 + s;
    const b = 1 + ((s + 1) % segments);
    indices.push(0, b, a);
  }
  for (let ring = 1; ring < rings; ring++) {
    const base = 1 + (ring - 1) * segments;
    const next = base + segments;
    for (let s = 0; s < segments; s++) {
      const s2 = (s + 1) % segments;
      const a = base + s;
      const b = base + s2;
      const c = next + s;
      const d = next + s2;
      indices.push(a, b, c, b, d, c);
    }
  }
  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92, metalness: 0 }));
  terrain.receiveShadow = true;
  terrain.castShadow = true;
  group.add(terrain);

  // Snow cover follows the same ridge geometry.
  const snowTerrain = new THREE.Mesh(terrainGeo.clone(), mat(C.snow, { roughness: 0.96 }));
  snowTerrain.position.y = 0.018;
  snowTerrain.visible = false;
  group.add(snowTerrain);
  const snowAccents = [];

  // A pale crest line and wind ripples.
  const crestPoints = [];
  for (let i = -16; i <= 16; i++) {
    const x = i * 0.1;
    const z = -0.18 + Math.sin(x * 2.25 + 0.4) * 0.3 + Math.cos(x * 4.4) * 0.08;
    crestPoints.push(new THREE.Vector3(x, heightAt(x, z) + 0.012, z));
  }
  const crestLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(crestPoints), new THREE.LineBasicMaterial({ color: '#f4dfb2', transparent: true, opacity: 0.42 }));
  group.add(crestLine);
  const rippleGroup = new THREE.Group();
  group.add(rippleGroup);
  for (let i = 0; i < 7; i++) {
    const pts = [];
    const z0 = -0.7 + i * 0.16;
    for (let j = -13; j <= 13; j++) {
      const x = j * 0.11;
      const z = z0 + Math.sin(x * 4.3 + i) * 0.04;
      pts.push(new THREE.Vector3(x, heightAt(x, z) + 0.008, z));
    }
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#e9d0a2', transparent: true, opacity: 0.24 }));
    rippleGroup.add(line);
  }

  // Observation tower: octagonal plinth, tapered shaft, copper ribs, segmented dome.
  const tower = new THREE.Group();
  group.add(tower);
  cyl(tower, 0.82, 0.9, 0.18, C.stone, 0.92, 0.4, 0.18, 8);
  cyl(tower, 0.72, 0.78, 0.16, C.cream2, 0.92, 0.52, 0.18, 8);
  cyl(tower, 0.34, 0.5, 1.22, C.cream, 0.92, 1.18, 0.18, 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    branch(tower, [0.92 + Math.cos(a) * 0.38, 0.55, 0.18 + Math.sin(a) * 0.38], [0.92 + Math.cos(a) * 0.44, 1.72, 0.18 + Math.sin(a) * 0.44], 0.012, 0.006, C.gold);
  }
  cyl(tower, 0.5, 0.5, 0.1, C.gold, 0.92, 1.79, 0.18, 8);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.47, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(C.teal));
  dome.position.set(0.92, 1.84, 0.18);
  dome.castShadow = true;
  tower.add(dome);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    branch(tower, [0.92, 1.96, 0.18], [0.92 + Math.cos(a) * 0.43, 1.85, 0.18 + Math.sin(a) * 0.43], 0.009, 0.005, C.tealDark);
  }
  cyl(tower, 0.018, 0.018, 0.38, C.gold, 0.92, 2.17, 0.18, 5);
  const anemometer = new THREE.Group();
  anemometer.position.set(0.92, 2.35, 0.18);
  tower.add(anemometer);
  box(anemometer, 0.68, 0.025, 0.025, C.gold, 0, 0, 0);
  for (const dx of [-0.32, 0.32]) {
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.075, 5, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(C.goldLight));
    cup.position.set(dx, 0, 0);
    cup.rotation.z = dx < 0 ? Math.PI : 0;
    anemometer.add(cup);
  }
  const vane = new THREE.Group();
  vane.position.set(0.92, 2.18, 0.18);
  tower.add(vane);
  box(vane, 0.36, 0.022, 0.022, C.gold, 0, 0, 0);
  box(vane, 0.05, 0.1, 0.16, C.gold, -0.15, 0, 0);
  // windows and door
  for (const [wx, wz, wy] of [[0.72, 0.66, 1.0], [1.14, 0.62, 1.1], [0.92, 0.7, 1.38]]) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.16), new THREE.MeshBasicMaterial({ color: C.window }));
    w.position.set(wx, wy, wz);
    w.lookAt(wx * 2, wy, 4);
    tower.add(w);
    box(tower, 0.11, 0.19, 0.012, C.gold, wx, wy, wz + 0.005);
  }
  box(tower, 0.25, 0.4, 0.04, C.woodDark, 0.92, 0.78, 0.69);
  box(tower, 0.31, 0.05, 0.12, C.gold, 0.92, 0.98, 0.7);
  for (let i = 0; i < 5; i++) box(tower, 0.22, 0.02, 0.02, C.woodDark, 0.56, 0.55 + i * 0.18, 0.52);
  const towerLight = new THREE.PointLight('#ffca7f', 0.72, 3.2, 2);
  towerLight.position.set(1.2, 1.0, 0.55);
  tower.add(towerLight);
  // small sand drift against the plinth
  for (let i = 0; i < 4; i++) {
    const a = i * 1.3;
    const drift = ico(tower, 0.16, C.sand, 0.92 + Math.cos(a) * 0.68, 0.34, 0.18 + Math.sin(a) * 0.68, 0);
    drift.scale.y = 0.22;
  }

  // Shade pavilion with sagging cloth roof.
  const pavilion = new THREE.Group();
  group.add(pavilion);
  pavilion.position.set(-1.12, 0, 0.42);
  for (const [x, z] of [[-0.52, -0.38], [0.52, -0.38], [-0.52, 0.38], [0.52, 0.38]]) {
    cyl(pavilion, 0.038, 0.05, 0.76, C.woodDark, x, 0.58, z, 5);
    box(pavilion, 0.08, 0.05, 0.08, C.gold, x, 0.96, z);
  }
  const cloth = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.28, 4), mat(C.teal));
  cloth.position.set(0, 1.03, 0);
  cloth.rotation.y = Math.PI / 4;
  pavilion.add(cloth);
  box(pavilion, 1.2, 0.04, 0.82, C.cream2, 0, 0.86, 0);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), new THREE.MeshBasicMaterial({ color: '#b86f58', transparent: true, opacity: 0.7 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.34, 0.05);
  pavilion.add(rug);
  box(pavilion, 0.65, 0.08, 0.25, C.cream, 0, 0.4, 0.08);
  for (const x of [-0.34, 0.34]) {
    const cushion = ico(pavilion, 0.12, C.coral, x, 0.43, 0.28, 0);
    cushion.scale.set(1.2, 0.35, 1);
  }
  const lantern = new THREE.Group();
  pavilion.add(lantern);
  lantern.position.set(0.36, 0.9, 0.22);
  cyl(lantern, 0.008, 0.008, 0.2, C.gold, 0, 0.1, 0, 4);
  ico(lantern, 0.09, C.window, 0, -0.04, 0, 1);
  const lanternGlow = new THREE.PointLight('#ffca7d', 0.8, 3.0, 2);
  lantern.add(lanternGlow);
  const pavilionGlow = new THREE.PointLight('#ffbe72', 0.38, 2.6, 2);
  pavilionGlow.position.set(0, 0.58, 0.12);
  pavilion.add(pavilionGlow);

  // Oasis
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.34, 10), new THREE.MeshBasicMaterial({ color: C.water, transparent: true, opacity: 0.7 }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(1.32, 0.305, -0.72);
  group.add(pool);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ico(group, 0.08 + (i % 2) * 0.03, i % 3 ? C.stone : C.sandShade, 1.32 + Math.cos(a) * 0.38, 0.3, -0.72 + Math.sin(a) * 0.28, 0).scale.y = 0.32;
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.4;
    cone(group, 0.012, 0.3, '#789268', 1.32 + Math.cos(a) * 0.43, 0.46, -0.72 + Math.sin(a) * 0.33, 3).rotation.z = 0.2;
  }

  // Cacti and desert shrubs
  const cactusSway = [];
  function cactus(x, z, s = 1, arms = true) {
    const base = heightAt(x, z);
    const g = new THREE.Group();
    g.position.set(x, base, z);
    group.add(g);
    cyl(g, 0.11 * s, 0.14 * s, 1.0 * s, C.cactus, 0, 0.5 * s, 0, 7);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const rib = cyl(g, 0.012, 0.012, 0.92 * s, C.cactusLight, Math.cos(a) * 0.12 * s, 0.5 * s, Math.sin(a) * 0.12 * s, 4);
      rib.rotation.z = Math.cos(a) * 0.08;
    }
    if (arms) {
      const arm = cyl(g, 0.06 * s, 0.08 * s, 0.35 * s, C.cactus, -0.2 * s, 0.58 * s, 0, 6);
      arm.rotation.z = 1.15;
      const up = cyl(g, 0.05 * s, 0.065 * s, 0.32 * s, C.cactus, -0.36 * s, 0.78 * s, 0, 6);
      up.rotation.z = 0.15;
      const arm2 = cyl(g, 0.05 * s, 0.07 * s, 0.3 * s, C.cactus, 0.19 * s, 0.48 * s, 0, 6);
      arm2.rotation.z = -1.1;
    }
    ico(g, 0.05 * s, C.coral, 0, 1.02 * s, 0, 0);
    const cactusSnow = ico(g, 0.09 * s, C.snow, 0, 1.08 * s, 0, 0);
    cactusSnow.scale.y = 0.25;
    cactusSnow.visible = false;
    snowAccents.push(cactusSnow);
    cactusSway.push({ object: g, phase: Math.random() * Math.PI * 2 });
    g.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'cactus'; });
    return g;
  }
  cactus(-0.55, -1.0, 0.9);
  cactus(1.45, 0.62, 0.68, false);
  cactus(-1.22, -0.72, 0.62);
  cactus(0.25, -1.12, 0.5, false);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.7;
    const r = 1.2 + (i % 3) * 0.3;
    addSparseGrass(a, r, i);
  }
  function addSparseGrass(a, r, i) {
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const y = heightAt(x, z);
    const tuft = new THREE.Group();
    tuft.position.set(x, y, z);
    for (let j = 0; j < 3; j++) {
      const blade = cone(tuft, 0.012, 0.18 + (j % 2) * 0.08, i % 2 ? '#899b74' : '#aaab7c', (j - 1) * 0.04, 0.07, 0, 3);
      blade.rotation.z = (j - 1) * 0.25;
    }
    group.add(tuft);
    cactusSway.push({ object: tuft, phase: Math.random() * Math.PI * 2 });
  }

  // Scattered rocks
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const rr = 1.45 + (i % 2) * 0.25;
    ico(group, 0.1 + (i % 3) * 0.05, i % 2 ? C.rock : C.stone, Math.cos(a) * rr, heightAt(Math.cos(a) * rr, Math.sin(a) * rr) - 0.03, Math.sin(a) * rr, 0).scale.y = 0.55;
  }

  // Resting fox under the pavilion: long body, pointed muzzle, big brush tail.
  const fox = new THREE.Group();
  group.add(fox);
  fox.position.set(-0.95, 0.38, 0.78);
  const foxBody = ico(fox, 0.13, C.fox, 0, 0.12, 0, 1);
  foxBody.scale.set(0.95, 0.62, 1.8);
  const foxChest = ico(fox, 0.1, C.foxLight, 0, 0.12, 0.14, 1);
  foxChest.scale.set(0.8, 0.55, 0.7);
  const foxHead = ico(fox, 0.1, C.fox, 0, 0.22, 0.24, 1);
  const foxMuzzle = ico(fox, 0.055, C.foxLight, 0, 0.19, 0.32, 0);
  foxMuzzle.scale.set(0.8, 0.55, 1.3);
  const earL = cone(fox, 0.05, 0.14, C.fox, -0.07, 0.3, 0.2, 4);
  earL.rotation.z = -0.15;
  const earR = cone(fox, 0.05, 0.14, C.fox, 0.07, 0.3, 0.2, 4);
  earR.rotation.z = 0.15;
  const foxNose = new THREE.Mesh(new THREE.SphereGeometry(0.016, 5, 4), new THREE.MeshBasicMaterial({ color: '#3b2d28' }));
  foxNose.position.set(0, 0.18, 0.39);
  fox.add(foxNose);
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 5, 4), new THREE.MeshBasicMaterial({ color: '#3b2d28' }));
    eye.position.set(side * 0.043, 0.23, 0.315);
    fox.add(eye);
    const paw = ico(fox, 0.035, C.foxLight, side * 0.08, 0.025, 0.17, 0);
    paw.scale.set(0.8, 0.45, 1.5);
  }
  const foxTail = new THREE.Group();
  fox.add(foxTail);
  foxTail.position.set(0.04, 0.1, -0.18);
  const foxTailMesh = ico(foxTail, 0.08, C.foxLight, 0.03, 0, -0.18, 1);
  foxTailMesh.scale.set(0.8, 0.7, 2.1);
  const foxTip = ico(foxTail, 0.045, C.cream, 0.03, 0, -0.34, 0);
  fox.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'fox'; });

  // Camel: low-poly body, hump, long neck, saddle blanket, legs and tail.
  const camel = new THREE.Group();
  group.add(camel);
  const camelBase = heightAt(-0.1, 1.0);
  camel.position.set(-0.1, camelBase, 1.0);
  const camelBody = ico(camel, 0.24, C.sandDark, 0, 0.55, 0, 1);
  camelBody.scale.set(1.0, 0.9, 1.7);
  const hump = ico(camel, 0.17, C.sand, 0, 0.77, -0.12, 1);
  hump.scale.set(0.9, 1.15, 0.9);
  const neck = branch(camel, [0, 0.62, 0.3], [0.04, 1.05, 0.52], 0.1, 0.075, C.sandDark);
  const camelHead = ico(camel, 0.13, C.sandDark, 0.04, 1.14, 0.58, 1);
  camelHead.scale.set(0.8, 0.9, 1.3);
  const muzzle = ico(camel, 0.085, C.sand, 0.04, 1.09, 0.7, 0);
  muzzle.scale.set(0.8, 0.6, 1.1);
  for (const side of [-1, 1]) {
    const ear = cone(camel, 0.025, 0.07, C.sandDark, 0.04 + side * 0.08, 1.22, 0.55, 4);
    ear.rotation.z = side * 0.25;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 5, 4), new THREE.MeshBasicMaterial({ color: '#332b27' }));
    eye.position.set(0.04 + side * 0.06, 1.16, 0.66);
    camel.add(eye);
  }
  for (const [x, z] of [[-0.14, 0.25], [0.14, 0.25], [-0.14, -0.25], [0.14, -0.25]]) {
    cyl(camel, 0.025, 0.035, 0.42, C.sandDark, x, 0.22, z, 5);
    ico(camel, 0.045, C.woodDark, x, 0.02, z + 0.02, 0);
  }
  const saddle = box(camel, 0.3, 0.05, 0.38, C.coral, 0, 0.84, 0.03);
  box(camel, 0.34, 0.03, 0.42, C.teal, 0, 0.81, 0.03);
  const camelSnow = ico(camel, 0.15, C.snow, 0, 0.86, -0.12, 1);
  camelSnow.scale.set(1.0, 0.14, 0.75);
  camelSnow.visible = false;
  snowAccents.push(camelSnow);
  const camelTail = new THREE.Group();
  camel.add(camelTail);
  camelTail.position.set(0, 0.55, -0.38);
  const tailMesh = ico(camelTail, 0.025, C.woodDark, 0, -0.12, 0, 0);
  tailMesh.scale.set(1, 2.2, 1);
  camel.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'camel'; });

  // Sign / sundial
  cyl(group, 0.05, 0.065, 0.18, C.woodDark, -0.72, heightAt(-0.72, -0.7) + 0.09, -0.7, 5);
  const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.025, 10), mat(C.gold));
  dial.position.set(-0.72, heightAt(-0.72, -0.7) + 0.2, -0.7);
  group.add(dial);
  box(group, 0.02, 0.14, 0.02, C.gold, -0.72, heightAt(-0.72, -0.7) + 0.27, -0.7);

  // Wind-blown sand streaks
  const sandGroup = new THREE.Group();
  group.add(sandGroup);
  const sandMat = new THREE.LineBasicMaterial({ color: '#e9d2a5', transparent: true, opacity: 0 });
  const sandStreaks = [];
  for (let i = 0; i < 14; i++) {
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.5 + Math.random() * 0.8, 0, 0)]);
    const line = new THREE.Line(geo, sandMat);
    line.position.set(-2.2 + Math.random() * 4.4, 0.45 + Math.random() * 1.1, -1.2 + Math.random() * 2.4);
    line.userData.speed = 0.5 + Math.random();
    sandGroup.add(line);
    sandStreaks.push(line);
  }

  // Cloud shadow and oasis ripples.
  const cloudShadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 24),
    new THREE.MeshBasicMaterial({ color: '#4f4233', transparent: true, opacity: 0.08, depthWrite: false })
  );
  cloudShadow.rotation.x = -Math.PI / 2;
  cloudShadow.position.set(-0.8, 0.42, -0.1);
  cloudShadow.visible = false;
  group.add(cloudShadow);
  const poolRipples = [];
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.2 + i * 0.08, 0.215 + i * 0.08, 18),
      new THREE.MeshBasicMaterial({ color: '#c8e8df', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(1.32, 0.315, -0.72);
    group.add(ring);
    poolRipples.push(ring);
  }

  // Tumbleweeds: simple wire spheres that only roll when the wind is up.
  const tumbleweeds = [];
  for (let i = 0; i < 2; i++) {
    const tw = new THREE.Group();
    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.18 + i * 0.04, 1)),
      new THREE.LineBasicMaterial({ color: '#a8875d', transparent: true, opacity: 0.65 })
    );
    tw.add(wire);
    tw.position.set(-2.2 + i * 0.8, 0.55, 0.9 - i * 0.5);
    tw.visible = false;
    group.add(tw);
    tumbleweeds.push({ object: tw, phase: i * 2.1, speed: 0.9 + i * 0.3 });
  }

  // ---------- Background ruins: sandstone arch + hoodoo + cairn ----------
  const arch = new THREE.Group();
  const archX = -1.3, archZ = -1.45;
  arch.position.set(archX, heightAt(archX, archZ) - 0.05, archZ);
  group.add(arch);
  const archMat = '#a97555';
  for (const side of [-1, 1]) {
    const p = branch(arch, [side * 0.55, 0, 0], [side * 0.42, 1.25, 0.02], 0.18, 0.13, archMat);
    p.scale.z = 0.8;
  }
  const lintel = box(arch, 1.2, 0.28, 0.34, archMat, 0, 1.32, 0.02);
  ico(arch, 0.2, C.rock, -0.5, 1.5, 0.02, 0).scale.y = 0.4;
  ico(arch, 0.16, C.sandShade, 0.55, 1.46, 0.02, 0).scale.y = 0.4;
  for (let i = 0; i < 3; i++) {
    const stone = ico(arch, 0.12 + i * 0.03, i % 2 ? C.rock : C.stone, 0.42 + i * 0.16, 0.1 + i * 0.06, 0.16, 0);
    stone.scale.y = 0.5;
  }
  arch.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'ruins'; });

  const hoodoo = new THREE.Group();
  const hx = -1.88, hz = -0.98;
  hoodoo.position.set(hx, heightAt(hx, hz) - 0.03, hz);
  group.add(hoodoo);
  cyl(hoodoo, 0.18, 0.28, 0.75, C.rock, 0, 0.38, 0, 6);
  cyl(hoodoo, 0.22, 0.18, 0.45, C.sandShade, 0, 0.95, 0, 6);
  ico(hoodoo, 0.3, C.rock, 0, 1.2, 0, 0).scale.y = 0.35;
  const cairn = new THREE.Group();
  const cx = -1.8, cz = 1.05;
  cairn.position.set(cx, heightAt(cx, cz) + 0.01, cz);
  group.add(cairn);
  for (let i = 0; i < 4; i++) {
    const st = ico(cairn, 0.15 - i * 0.025, i % 2 ? C.stone : C.rock, 0, 0.1 + i * 0.11, 0, 0);
    st.scale.y = 0.55;
  }

  // ---------- Camp: tent, bedroll, water jar and fire ----------
  const camp = new THREE.Group();
  const campX = -1.55, campZ = 1.22;
  camp.position.set(campX, heightAt(campX, campZ), campZ);
  group.add(camp);
  const tent = new THREE.Group();
  camp.add(tent);
  const tentCloth = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.62, 4), mat(C.cream2));
  tentCloth.position.y = 0.32;
  tentCloth.rotation.y = Math.PI / 4;
  tentCloth.castShadow = true;
  tent.add(tentCloth);
  const tentDoor = new THREE.Mesh(new THREE.CircleGeometry(0.19, 3), mat(C.tealDark));
  tentDoor.position.set(0, 0.25, 0.3);
  tent.add(tentDoor);
  for (const side of [-1, 1]) branch(tent, [side * 0.35, 0, 0], [side * 0.36, 0.62, 0.02], 0.012, 0.008, C.woodDark);
  const bedroll = box(camp, 0.28, 0.06, 0.6, '#b9785e', 0.36, 0.06, 0.12);
  bedroll.rotation.y = 0.3;
  box(camp, 0.22, 0.03, 0.35, C.cream, 0.38, 0.1, 0.12).rotation.y = 0.3;
  cyl(camp, 0.09, 0.11, 0.18, C.stone, -0.28, 0.1, 0.3, 7);
  cyl(camp, 0.06, 0.07, 0.05, C.woodDark, -0.28, 0.2, 0.3, 6);
  // small campfire
  const fire = new THREE.Group();
  fire.position.set(0.55, 0.02, 0.55);
  camp.add(fire);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ico(fire, 0.075 + (i % 2) * 0.02, C.stone, Math.cos(a) * 0.2, 0.04, Math.sin(a) * 0.2, 0).scale.y = 0.45;
  }
  for (let i = 0; i < 3; i++) branch(fire, [-0.12, 0.06, 0], [0.12, 0.06, 0], 0.025, 0.018, C.woodDark);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#f0a44d', transparent: true, opacity: 0.9 });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 5), flameMat);
  flame.position.y = 0.18;
  fire.add(flame);
  const flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.17, 5), new THREE.MeshBasicMaterial({ color: '#ffe3a1' }));
  flameInner.position.y = 0.19;
  fire.add(flameInner);
  const fireLight = new THREE.PointLight('#ff9e55', 0.7, 2.3, 2);
  fireLight.position.y = 0.35;
  fire.add(fireLight);
  const smoke = new THREE.Group();
  fire.add(smoke);
  for (let i = 0; i < 3; i++) {
    const puff = ico(smoke, 0.055 + i * 0.02, '#c5b8a4', 0, 0.38 + i * 0.14, 0, 1);
    puff.material.transparent = true;
    puff.material.opacity = 0.2;
    puff.userData.baseY = puff.position.y;
    puff.userData.phase = i * 1.7;
  }
  tent.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'tent'; });
  fire.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'campfire'; });

  // ---------- Oasis life: lilies, reeds, dragonflies ----------
  const lilyMat = mat('#79a27d');
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.075, 6), lilyMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(1.32 + Math.cos(a) * 0.18, 0.315, -0.72 + Math.sin(a) * 0.14);
    group.add(pad);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.4;
    const r = 0.46 + (i % 2) * 0.07;
    const reed = cone(group, 0.012, 0.35 + (i % 3) * 0.08, '#6f8c65', 1.32 + Math.cos(a) * r, 0.46, -0.72 + Math.sin(a) * r, 3);
    reed.rotation.z = Math.cos(a) * 0.15;
  }
  const dragonflies = [];
  for (let i = 0; i < 2; i++) {
    const df = new THREE.Group();
    const body = cyl(df, 0.012, 0.018, 0.16, C.tealDark, 0, 0, 0, 5);
    body.rotation.z = Math.PI / 2;
    const wings = [];
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.035), new THREE.MeshBasicMaterial({ color: '#d9f1ea', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      wing.position.set(0, 0, side * 0.08);
      wing.rotation.x = side * 0.5;
      df.add(wing);
      wings.push(wing);
    }
    group.add(df);
    dragonflies.push({ object: df, wings, phase: i * 2.6 });
  }

  // ---------- Two desert birds ----------
  function makeDuneBird(color, scale = 1) {
    const b = new THREE.Group();
    const body = ico(b, 0.11, color, 0, 0, 0, 1);
    body.scale.set(1, 0.7, 1.4);
    ico(b, 0.065, color, 0, 0.065, 0.08, 1);
    const beak = cone(b, 0.025, 0.07, C.gold, 0, 0.065, 0.155, 4);
    beak.rotation.x = Math.PI / 2;
    const tail = cone(b, 0.035, 0.12, color, 0, 0, -0.16, 4);
    tail.rotation.x = -Math.PI / 2;
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    const wg = new THREE.BoxGeometry(0.14, 0.01, 0.06);
    wingL.add(new THREE.Mesh(wg, mat(color)));
    wingR.add(new THREE.Mesh(wg, mat(color)));
    wingL.position.set(-0.08, 0.02, 0);
    wingR.position.set(0.08, 0.02, 0);
    wingL.children[0].position.x = -0.06;
    wingR.children[0].position.x = 0.06;
    b.add(wingL, wingR);
    b.scale.setScalar(scale);
    b.userData.wings = { wingL, wingR };
    b.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'bird'; });
    return b;
  }
  const perchedBird = makeDuneBird(C.cream, 0.8);
  perchedBird.position.set(0.92, 2.56, 0.18);
  perchedBird.rotation.y = -0.6;
  const perchedWings = perchedBird.userData.wings;
  if (perchedWings) {
    perchedWings.wingL.rotation.z = 1.2;
    perchedWings.wingR.rotation.z = -1.2;
  }
  group.add(perchedBird);
  const flyingBird = makeDuneBird(C.teal, 0.8);
  group.add(flyingBird);

  // Closed, eased paths keep the flyers out of the tower and give them banking.
  const dragonflyCurves = [
    new THREE.CatmullRomCurve3([
      [1.52, 0.58, -0.45], [1.7, 0.62, -0.72], [1.45, 0.56, -1.0], [1.1, 0.6, -0.86],
      [0.98, 0.54, -0.55], [1.2, 0.62, -0.35],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.45),
    new THREE.CatmullRomCurve3([
      [1.2, 0.62, -0.45], [0.98, 0.58, -0.68], [1.1, 0.64, -1.0], [1.45, 0.58, -0.98],
      [1.62, 0.55, -0.7], [1.46, 0.6, -0.42],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.45),
  ];
  const birdCurve = new THREE.CatmullRomCurve3([
    [-2.5, 3.0, 1.0], [-0.8, 3.2, 2.5], [2.1, 3.1, 1.7], [2.6, 3.0, -0.8],
    [0.8, 3.25, -2.4], [-1.8, 3.15, -1.9], [-2.8, 3.05, 0.1],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.35);

  // ---------- Footprints along the path ----------
  for (let i = 0; i < 14; i++) {
    const pathX = -0.15 + i * 0.1;
    const pathZ = 1.1 - i * 0.08;
    const print = new THREE.Mesh(new THREE.CircleGeometry(0.035, 5), new THREE.MeshBasicMaterial({ color: C.sandShade, transparent: true, opacity: 0.45 }));
    print.rotation.x = -Math.PI / 2;
    print.scale.set(0.8, 1.3, 1);
    print.position.set(pathX, heightAt(pathX, pathZ) + 0.008, pathZ);
    group.add(print);
  }

  // ---------- Tiny dust devil + sandfall ----------
  const dust = new THREE.Group();
  group.add(dust);
  const dustParticles = [];
  for (let i = 0; i < 16; i++) {
    const p = ico(dust, 0.025 + (i % 3) * 0.015, '#d2b184', 0, 0, 0, 0);
    p.material.transparent = true;
    p.material.opacity = 0.35;
    p.userData.phase = Math.random() * Math.PI * 2;
    p.userData.radius = 0.08 + Math.random() * 0.15;
    p.userData.height = Math.random() * 0.8;
    dustParticles.push(p);
  }
  dust.visible = false;
  const sandfall = new THREE.Group();
  group.add(sandfall);
  const sandfallMat = new THREE.LineBasicMaterial({ color: '#e3c18e', transparent: true, opacity: 0 });
  const sandfallLines = [];
  for (let i = 0; i < 7; i++) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.25 + i * 0.06, -0.2, 0.02)]), sandfallMat);
    line.position.set(0.5 + i * 0.1, heightAt(0.5 + i * 0.1, -1.1) + 0.1, -1.1);
    sandfall.add(line);
    sandfallLines.push(line);
  }
  sandfall.visible = false;

  let lanternOn = true;
  let foxPulse = 0;
  let time = 0;
  function interact(action) {
    if (action === 'lantern') {
      lanternOn = !lanternOn;
      lanternGlow.intensity = lanternOn ? 0.8 : 0;
      lantern.children.forEach((child) => { if (child.isMesh) child.visible = lanternOn; });
      pavilionGlow.intensity = lanternOn ? 0.38 : 0;
      return lanternOn ? '灯亮着' : '灯灭了';
    }
    if (action === 'fox') {
      foxPulse = 1;
      return '沙狐抬起头';
    }
    if (action === 'camel') {
      return '骆驼慢慢转过头';
    }
    if (action === 'cactus') {
      return '仙人掌轻轻晃了一下';
    }
    if (action === 'tent') {
      return '帐篷里有风声';
    }
    if (action === 'campfire') {
      return '篝火轻轻响了一下';
    }
    if (action === 'bird') {
      return '小鸟叫了一声';
    }
    if (action === 'ruins') {
      return '旧石拱门';
    }
    return '沙丘观测站';
  }
  function update(dt, weather, values) {
    time += dt;
    const wind = values?.wind ?? 0.45;
    const rain = weather === 'rain' || weather === 'storm';
    const windWeather = weather === 'wind' || weather === 'storm';
    const breeze = windWeather ? 1 : 0.2;
    cactusSway.forEach(({ object, phase }) => {
      object.rotation.z = Math.sin(time * 1.5 + phase) * 0.03 * breeze;
    });
    foxTail.rotation.y = Math.sin(time * 1.25) * 0.2;
    foxPulse = Math.max(0, foxPulse - dt * 1.4);
    fox.position.y = 0.38 + Math.sin(time * 2.1) * 0.004 + foxPulse * 0.02;
    fox.rotation.y = Math.sin(time * 0.35) * 0.04;
    camel.rotation.y = Math.sin(time * 0.25) * 0.025;
    camelHead.rotation.y = Math.sin(time * 0.6) * 0.12;
    camelTail.rotation.z = Math.sin(time * 1.1) * 0.12;
    foxTail.rotation.z = Math.sin(time * 1.2 + 0.5) * 0.07;
    cloth.rotation.z = Math.sin(time * 1.2) * 0.018 * breeze;
    cloth.rotation.x = Math.cos(time * 0.9) * 0.012 * breeze;
    lantern.rotation.z = Math.sin(time * 1.5) * 0.09 * (0.5 + breeze);
    anemometer.rotation.y += dt * (0.25 + wind * 2.6 + (weather === 'storm' ? 3.0 : 0));
    vane.rotation.y = Math.sin(time * 0.8) * 0.08 + Math.sin(time * 2.1) * 0.02 * breeze;
    snowTerrain.visible = weather === 'snow';
    snowAccents.forEach((accent) => { accent.visible = weather === 'snow'; });
    pool.material.opacity = rain ? 0.84 : 0.62;
    poolRipples.forEach((ring, i) => {
      const pulse = 0.9 + Math.sin(time * (rain ? 2.0 : 1.0) + i * 1.8) * 0.14;
      ring.scale.setScalar(pulse);
      ring.material.opacity = (rain ? 0.35 : 0.18) * (0.8 + Math.sin(time * 1.4 + i) * 0.2);
    });
    cloudShadow.position.x = -0.7 + Math.sin(time * 0.045) * 1.5;
    cloudShadow.position.z = -0.1 + Math.cos(time * 0.04) * 0.8;
    cloudShadow.material.opacity = 0.04 + (weather === 'classic' || weather === 'garden' || weather === 'wind' ? 0.05 : 0.02);
    sandGroup.visible = windWeather;
    sandMat.opacity = windWeather ? 0.24 + wind * 0.24 : 0;
    sandStreaks.forEach((line) => {
      line.position.x += dt * (0.7 + wind * 2.2 + (weather === 'storm' ? 1.4 : 0)) * line.userData.speed;
      if (line.position.x > 2.7) line.position.x = -2.7;
    });
    tumbleweeds.forEach(({ object, phase, speed }, i) => {
      object.visible = windWeather;
      if (!windWeather) return;
      object.position.x += dt * (0.8 + wind * 2.2 + (weather === 'storm' ? 1.8 : 0)) * speed;
      object.position.y = heightAt(object.position.x, object.position.z) + 0.18 + Math.abs(Math.sin(time * 3 + phase)) * 0.08;
      object.position.z += Math.sin(time * 1.3 + phase) * dt * 0.06;
      object.rotation.z -= dt * (1.1 + wind * 2.0);
      object.rotation.x += dt * (0.5 + wind);
      if (object.position.x > 2.45) {
        object.position.x = -2.45;
        object.position.z = 0.8 - i * 0.5;
      }
    });
    tentCloth.rotation.z = Math.sin(time * 1.3) * 0.015 * breeze;
    tentCloth.rotation.x = Math.cos(time * 0.9) * 0.01 * breeze;
    flame.scale.y = 0.9 + Math.sin(time * 8.2) * 0.13;
    flame.scale.x = 0.9 + Math.sin(time * 7.1) * 0.06;
    flameInner.scale.y = 0.9 + Math.sin(time * 10.1 + 1) * 0.16;
    fireLight.intensity = 0.55 + Math.sin(time * 7.4) * 0.12;
    smoke.children.forEach((puff, i) => {
      puff.position.y += dt * (0.08 + i * 0.02);
      puff.position.x = Math.sin(time * 0.7 + puff.userData.phase) * 0.08;
      if (puff.position.y > 1.1) puff.position.y = puff.userData.baseY;
      puff.material.opacity = 0.1 + (1 - (puff.position.y - puff.userData.baseY) / 0.8) * 0.12;
    });
    dragonflies.forEach(({ object, wings, phase }, i) => {
      const curve = dragonflyCurves[i];
      const t = (time * 0.12 + phase * 0.04) % 1;
      if (!curve || !Number.isFinite(t)) return;
      const pos = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      pos.y += Math.sin(time * 3.1 + phase) * 0.045;
      object.position.copy(pos);
      object.rotation.set(0.04, Math.atan2(tangent.x, tangent.z), -Math.sin(t * Math.PI * 2) * 0.18);
      object.visible = !rain;
      wings.forEach((wing, j) => {
        wing.rotation.x = Math.sin(time * 20 + j * Math.PI) * 0.55;
        wing.rotation.z = Math.cos(time * 20 + j * Math.PI) * 0.14;
      });
    });
    const birdT = (time * 0.045) % 1;
    if (!birdCurve || !Number.isFinite(birdT)) return;
    const birdPos = birdCurve.getPointAt(birdT);
    const birdTangent = birdCurve.getTangentAt(birdT);
    flyingBird.position.copy(birdPos);
    flyingBird.rotation.set(0, Math.atan2(birdTangent.x, birdTangent.z), -Math.sin(birdT * Math.PI * 2) * 0.12);
    flyingBird.visible = weather !== 'storm';
    const fw = flyingBird.userData.wings;
    const flap = Math.sin(time * 5.2) * 0.55;
    if (fw) { fw.wingL.rotation.z = 0.1 + flap; fw.wingR.rotation.z = -0.1 - flap; }
    perchedBird.rotation.y = -0.6 + Math.sin(time * 0.5) * 0.08;
    perchedBird.position.y = 2.56 + Math.sin(time * 1.6) * 0.006;
    dust.visible = windWeather;
    if (windWeather) {
      dust.position.set(-1.0 + Math.sin(time * 0.25) * 0.5, 0.35, 0.15);
      dustParticles.forEach((p, i) => {
        const a = time * 3.2 + p.userData.phase;
        p.position.set(Math.cos(a) * p.userData.radius, p.userData.height + Math.sin(time * 2 + i) * 0.05, Math.sin(a) * p.userData.radius);
        p.material.opacity = 0.18 + (1 - p.userData.height / 0.8) * 0.25;
      });
    }
    sandfall.visible = windWeather;
    sandfallMat.opacity = windWeather ? 0.25 : 0;
    sandfallLines.forEach((line, i) => {
      line.position.y = heightAt(0.5 + i * 0.1, -1.1) + 0.1 + Math.sin(time * 1.5 + i) * 0.02;
    });
    const targetGlow = rain ? 0.9 : 0.55;
    towerLight.intensity = targetGlow + Math.sin(time * 2.6) * 0.04;
    lanternGlow.intensity = lanternOn ? (0.65 + Math.sin(time * 2.2) * 0.05) : 0;
    pavilionGlow.intensity = lanternOn ? 0.32 : 0;
  }

  lantern.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'lantern'; });
  tower.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'tower'; });
  camp.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'tent'; });
  fire.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'campfire'; });
  perchedBird.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'bird'; });
  flyingBird.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'bird'; });

  return { group, update, interact, snowCaps: snowTerrain, sandGroup, fox, groundHeightAt: heightAt };
}
