import * as THREE from 'three';

const C = {
  moss: '#7e927f', mossLight: '#a3b29a', mossDark: '#596f60',
  stone: '#7d7d72', stoneLight: '#a4a79b', stoneDark: '#555b55',
  snow: '#e7ece8', ice: '#a9c8cb', iceLight: '#d7e8e7',
  cream: '#e8e1d1', cream2: '#d5cbb8', wood: '#705a47', woodDark: '#4f4033',
  teal: '#3e6d69', tealDark: '#294b4b', gold: '#c6a05c', coral: '#b86c5d',
  window: '#ffd18a', ox: '#5f5144', oxDark: '#433b32', horn: '#d8c7a5',
};

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.02, flatShading: true, ...extra });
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

export function buildTundraScene() {
  const group = new THREE.Group();
  group.name = 'tundra-station';
  group.scale.setScalar(0.95);

  const TOP = 0.29;
  const RIM_R = 2.5;
  const flatten = (x, z, cx, cz, radius) => smoothstep(radius * 0.58, radius * 1.25, Math.hypot(x - cx, z - cz));
  function heightAt(x, z) {
    const r = Math.hypot(x, z);
    let h = 0.14;
    h += 0.27 * Math.exp(-((x + 0.75) ** 2 + (z + 0.25) ** 2) / (2 * 0.62 * 0.62));
    h += 0.18 * Math.exp(-((x - 0.7) ** 2 + (z + 0.8) ** 2) / (2 * 0.42 * 0.42));
    h += 0.1 * Math.exp(-((x - 0.1) ** 2 + (z + 1.15) ** 2) / (2 * 0.33 * 0.33));
    h *= flatten(x, z, 0.9, 0.0, 0.62);
    h *= flatten(x, z, -1.05, 0.45, 0.74);
    h *= flatten(x, z, 1.22, -0.72, 0.52);
    h *= 1 - smoothstep(RIM_R * 0.8, RIM_R, r);
    return TOP + h;
  }

  // cold rock underside and layered strata
  const rock = cone(group, 2.35, 1.85, C.stoneDark, 0, -1.08, 0, 9);
  rock.rotation.x = Math.PI;
  cyl(group, 2.38, 2.48, 0.24, '#5d665f', 0, -0.16, 0, 9);
  cyl(group, 2.3, 2.36, 0.2, '#71786d', 0, 0.02, 0, 9);
  cyl(group, 2.18, 2.23, 0.17, C.mossDark, 0, 0.18, 0, 9);
  cyl(group, 2.24, 2.3, 0.12, C.moss, 0, 0.27, 0, 9);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const rocklet = ico(group, 0.1 + (i % 3) * 0.05, i % 2 ? C.stone : C.stoneDark, Math.cos(a) * 2.3, 0.25, Math.sin(a) * 2.2, 0);
    rocklet.scale.y = 0.6;
  }

  // low moss/rock terrain
  const rings = 16, segments = 64;
  const positions = [], colors = [], indices = [];
  const base = new THREE.Color(C.moss), light = new THREE.Color(C.mossLight), dark = new THREE.Color(C.stoneDark);
  positions.push(0, heightAt(0, 0), 0);
  colors.push(base.r, base.g, base.b);
  for (let ring = 1; ring <= rings; ring++) {
    const rr = (ring / rings) * RIM_R;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const y = heightAt(x, z);
      positions.push(x, y, z);
      const t = Math.max(0, Math.min(1, (y - TOP) / 0.38));
      const n = Math.abs(Math.sin(x * 12.7 + z * 31.3) * Math.cos(z * 9.1 - x * 5.4));
      const c = base.clone().lerp(light, t * 0.65).lerp(dark, (1 - t) * 0.22 + n * 0.09);
      c.offsetHSL(0, (n - 0.5) * 0.04, (n - 0.5) * 0.035);
      colors.push(c.r, c.g, c.b);
    }
  }
  for (let s = 0; s < segments; s++) {
    const a = 1 + s, b = 1 + ((s + 1) % segments);
    indices.push(0, b, a);
  }
  for (let ring = 1; ring < rings; ring++) {
    const b0 = 1 + (ring - 1) * segments, n0 = b0 + segments;
    for (let s = 0; s < segments; s++) {
      const s2 = (s + 1) % segments;
      indices.push(b0 + s, b0 + s2, n0 + s, b0 + s2, n0 + s2, n0 + s);
    }
  }
  const terrainGeo = new THREE.BufferGeometry();
  terrainGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  terrainGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  terrainGeo.setIndex(indices);
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96, metalness: 0 }));
  group.add(terrain);
  function contactShadow(x, z, radius, opacity = 0.14) {
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 12),
      new THREE.MeshBasicMaterial({ color: '#2b3630', transparent: true, opacity, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, heightAt(x, z) + 0.012, z);
    group.add(shadow);
  }

  const snowTerrain = new THREE.Mesh(terrainGeo.clone(), mat(C.snow, { roughness: 0.98 }));
  snowTerrain.position.y = 0.018;
  snowTerrain.visible = false;
  group.add(snowTerrain);

  // soft snow patches that stay in sun / cloud weather
  const patchCanvas = document.createElement('canvas');
  patchCanvas.width = 64;
  patchCanvas.height = 64;
  const patchCtx = patchCanvas.getContext('2d');
  const patchGrad = patchCtx.createRadialGradient(32, 32, 3, 32, 32, 31);
  patchGrad.addColorStop(0, 'rgba(235,244,240,0.92)');
  patchGrad.addColorStop(0.68, 'rgba(224,237,231,0.7)');
  patchGrad.addColorStop(1, 'rgba(224,237,231,0)');
  patchCtx.fillStyle = patchGrad;
  patchCtx.fillRect(0, 0, 64, 64);
  const patchTexture = new THREE.CanvasTexture(patchCanvas);
  const patches = new THREE.Group();
  group.add(patches);
  for (const [x, z, r] of [[-1.15, 0.2, 0.35], [0.55, -0.95, 0.28], [1.25, 0.45, 0.22], [-0.35, 1.2, 0.3], [0.0, 0.25, 0.22]]) {
    const patch = new THREE.Mesh(new THREE.CircleGeometry(r, 10), new THREE.MeshBasicMaterial({ map: patchTexture, transparent: true, opacity: 0.72, depthWrite: false }));
    patch.rotation.x = -Math.PI / 2;
    patch.position.set(x, heightAt(x, z) + 0.008, z);
    patches.add(patch);
  }

  // lichen and gravel patches give the tundra a textured surface
  let seed = 17;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const lichenColors = ['#b7b18a', '#c9c6a9', '#9da588', '#d3ccb1'];
  for (let i = 0; i < 24; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.35 + rand() * 1.85;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const patch = new THREE.Mesh(new THREE.CircleGeometry(0.08 + rand() * 0.16, 7), new THREE.MeshBasicMaterial({ color: lichenColors[i % 4], transparent: true, opacity: 0.42, depthWrite: false }));
    patch.rotation.x = -Math.PI / 2;
    patch.rotation.z = rand() * Math.PI;
    patch.scale.set(1 + rand() * 0.7, 0.5 + rand() * 0.5, 1);
    patch.position.set(x, heightAt(x, z) + 0.012, z);
    group.add(patch);
  }
  for (let i = 0; i < 22; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.55 + rand() * 1.75;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const gravel = ico(group, 0.025 + rand() * 0.045, i % 3 ? C.stone : C.stoneLight, x, heightAt(x, z) + 0.02, z, 0);
    gravel.scale.y = 0.4;
  }

  // stone weather mast
  const mast = new THREE.Group();
  group.add(mast);
  const mx = 0.9, mz = 0.02;
  mast.position.set(mx, heightAt(mx, mz), mz);
  cyl(mast, 0.34, 0.48, 0.22, C.stone, 0, 0.1, 0, 8);
  cyl(mast, 0.06, 0.09, 1.9, C.cream2, 0, 1.05, 0, 7);
  for (let i = 0; i < 7; i++) box(mast, 0.035, 0.035, 0.28, i % 2 ? C.woodDark : C.gold, 0, 0.32 + i * 0.24, 0);
  // compact instrument platform instead of a large umbrella-like cone
  cyl(mast, 0.2, 0.26, 0.08, C.woodDark, 0, 1.92, 0, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    branch(mast, [0, 1.9, 0], [Math.cos(a) * 0.7, 0.3, Math.sin(a) * 0.7], 0.008, 0.004, '#b8b09a');
  }
  const windsock = new THREE.Group();
  windsock.position.set(0.26, 1.72, 0);
  mast.add(windsock);
  cyl(windsock, 0.018, 0.018, 0.38, C.gold, 0.18, 0, 0, 4);
  const sock = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 7, 1, true), new THREE.MeshBasicMaterial({ color: C.coral, side: THREE.DoubleSide }));
  sock.rotation.z = -Math.PI / 2;
  sock.position.set(0.45, 0, 0);
  windsock.add(sock);
  const sockRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.018, 4, 8), mat(C.gold));
  sockRing.rotation.y = Math.PI / 2;
  sockRing.position.set(0.18, 0, 0);
  windsock.add(sockRing);
  // a real perch platform for the owl
  cyl(mast, 0.28, 0.34, 0.08, C.woodDark, 0, 2.28, 0, 6);
  cyl(mast, 0.3, 0.3, 0.035, C.snow, 0, 2.335, 0, 6);
  const anemometer = new THREE.Group();
  anemometer.position.set(0, 2.58, 0);
  mast.add(anemometer);
  box(anemometer, 0.72, 0.025, 0.025, C.gold, 0, 0, 0);
  for (const dx of [-0.35, 0.35]) {
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.07, 5, 4, 0, Math.PI * 2, 0, Math.PI / 2), mat(C.gold));
    cup.position.set(dx, 0, 0);
    cup.rotation.z = dx < 0 ? Math.PI : 0;
    anemometer.add(cup);
  }
  const vane = new THREE.Group();
  vane.position.set(0, 2.43, 0);
  mast.add(vane);
  box(vane, 0.4, 0.022, 0.022, C.gold, 0, 0, 0);
  box(vane, 0.05, 0.12, 0.15, C.gold, -0.16, 0, 0);
  const mastWindow = new THREE.Mesh(new THREE.CircleGeometry(0.08, 8), new THREE.MeshBasicMaterial({ color: C.window }));
  mastWindow.position.set(0.13, 0.72, 0.23);
  mast.add(mastWindow);
  const mastLight = new THREE.PointLight('#ffca7d', 0.55, 2.6, 2);
  mastLight.position.set(0.2, 0.72, 0.2);
  mast.add(mastLight);
  for (let i = 0; i < 4; i++) box(mast, 0.24, 0.02, 0.02, C.woodDark, 0.25, 0.42 + i * 0.2, 0.28);
  mast.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'mast'; });
  contactShadow(0.9, 0.02, 0.5, 0.1);

  // low stone hut with a warm window, chimney and snow roof
  const hut = new THREE.Group();
  group.add(hut);
  const hx = -1.1, hz = 0.45;
  hut.position.set(hx, heightAt(hx, hz), hz);
  cyl(hut, 0.68, 0.76, 0.72, C.stone, 0, 0.36, 0, 7);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.42, 7), mat(C.woodDark));
  roof.position.y = 0.9;
  hut.add(roof);
  const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(0.72, 0.23, 7), mat(C.snow));
  roofSnow.position.y = 0.98;
  hut.add(roofSnow);
  box(hut, 0.26, 0.4, 0.04, C.woodDark, 0, 0.48, 0.7);
  box(hut, 0.32, 0.05, 0.12, C.cream, 0, 0.68, 0.7);
  const hutWin = new THREE.Mesh(new THREE.CircleGeometry(0.12, 8), new THREE.MeshBasicMaterial({ color: C.window }));
  hutWin.position.set(0.38, 0.6, 0.54);
  hutWin.lookAt(0.38, 0.6, 3);
  hut.add(hutWin);
  cyl(hut, 0.07, 0.09, 0.45, C.stoneDark, 0.35, 1.02, -0.2, 5);
  const hutLight = new THREE.PointLight('#ffca7d', 0.75, 3.2, 2);
  hutLight.position.set(0.32, 0.7, 0.5);
  hut.add(hutLight);
  const smoke = new THREE.Group();
  hut.add(smoke);
  for (let i = 0; i < 3; i++) {
    const puff = ico(smoke, 0.05 + i * 0.02, '#c8c4b7', 0.35, 1.25 + i * 0.16, -0.2, 1);
    puff.material.transparent = true;
    puff.material.opacity = 0.18;
    puff.userData.baseY = puff.position.y;
  }
  // stone courses, timber eave, steps and a snow drift
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + row * 0.18;
      const st = box(hut, 0.18, 0.12, 0.07, i % 2 ? C.stone : C.stoneLight, Math.cos(a) * 0.69, 0.15 + row * 0.18, Math.sin(a) * 0.69);
      st.rotation.y = -a;
    }
  }
  const eave = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.035, 5, 12), mat(C.woodDark));
  eave.position.set(0, 0.86, 0);
  eave.rotation.x = Math.PI / 2;
  hut.add(eave);
  box(hut, 0.5, 0.06, 0.45, C.woodDark, 0, 0.22, 0.82);
  box(hut, 0.4, 0.05, 0.35, C.wood, 0, 0.14, 0.98);
  box(hut, 0.2, 0.24, 0.05, C.woodDark, 0.02, 0.48, 0.76);
  box(hut, 0.27, 0.04, 0.08, C.gold, 0.02, 0.62, 0.78);
  const hutSnow = ico(hut, 0.28, C.snow, -0.1, 0.98, 0.35, 1);
  hutSnow.scale.set(1.1, 0.16, 0.8);
  for (const [x, z, r] of [[-0.7, 0.65, 0.18], [-0.55, 0.75, 0.12], [0.7, 0.3, 0.1]]) {
    ico(hut, r, C.snow, x, 0.1, z, 0).scale.y = 0.3;
  }
  // wood pile
  for (let i = 0; i < 5; i++) {
    cyl(hut, 0.025, 0.035, 0.3, C.wood, -0.65 + (i % 2) * 0.08, 0.08 + Math.floor(i / 2) * 0.06, 0.55, 5).rotation.z = Math.PI / 2;
  }

  hut.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'hut'; });
  contactShadow(-1.1, 0.45, 0.8, 0.16);

  // frozen pond with cracks and reeds
  const pond = new THREE.Mesh(new THREE.CircleGeometry(0.46, 9), new THREE.MeshBasicMaterial({ color: C.ice, transparent: true, opacity: 0.82 }));
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(1.22, 0.305, -0.72);
  group.add(pond);
  const pondRipples = [];
  for (let i = 0; i < 3; i++) {
    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.12 + i * 0.07, 0.135 + i * 0.07, 14),
      new THREE.MeshBasicMaterial({ color: '#d8eeea', transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
    );
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.set(1.22, 0.311, -0.72);
    ripple.visible = false;
    group.add(ripple);
    pondRipples.push(ripple);
  }
  const pondRim = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.CircleGeometry(0.46, 9)),
    new THREE.LineBasicMaterial({ color: '#b6d4d4', transparent: true, opacity: 0.5 })
  );
  pondRim.rotation.x = -Math.PI / 2;
  pondRim.position.set(1.22, 0.307, -0.72);
  group.add(pondRim);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const pts = [new THREE.Vector3(1.22 + Math.cos(a) * 0.1, 0.309, -0.72 + Math.sin(a) * 0.1), new THREE.Vector3(1.22 + Math.cos(a + 0.3) * 0.32, 0.309, -0.72 + Math.sin(a + 0.3) * 0.3)];
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#cbe4e2', transparent: true, opacity: 0.5 })));
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    const r = 0.5 + (i % 2) * 0.08;
    cone(group, 0.012, 0.3 + (i % 3) * 0.08, '#7b9374', 1.22 + Math.cos(a) * r, 0.46, -0.72 + Math.sin(a) * r, 3).rotation.z = Math.cos(a) * 0.12;
  }

  // low moss cushions, lichen stones and cotton grass
  const sway = [];
  for (let i = 0; i < 64; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.55 + rand() * 1.8;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const tuft = new THREE.Group();
    tuft.position.set(x, heightAt(x, z) - 0.018, z);
    for (let j = 0; j < 4 + (i % 3); j++) {
      const blade = cone(tuft, 0.008, 0.14 + rand() * 0.16, j % 2 ? C.moss : C.mossLight, (rand() - 0.5) * 0.1, 0.07, (rand() - 0.5) * 0.08, 3);
      blade.rotation.z = (rand() - 0.5) * 0.55;
      blade.rotation.x = (rand() - 0.5) * 0.35;
    }
    group.add(tuft);
    sway.push({ object: tuft, phase: rand() * Math.PI * 2 });
  }
  // cotton grass: thin stems with white seed heads
  for (let i = 0; i < 24; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.75 + rand() * 1.5;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const tuft = new THREE.Group();
    tuft.position.set(x, heightAt(x, z) - 0.018, z);
    cyl(tuft, 0.006, 0.006, 0.28 + rand() * 0.16, C.mossDark, 0, 0.14, 0, 3);
    ico(tuft, 0.035 + rand() * 0.02, '#ece9d9', 0, 0.3, 0, 0);
    group.add(tuft);
    sway.push({ object: tuft, phase: rand() * Math.PI * 2 });
  }
  // two low wind-shaped shrubs
  for (let i = 0; i < 2; i++) {
    const x = -0.55 + i * 1.2, z = -0.35 - i * 0.3;
    const shrub = new THREE.Group();
    shrub.position.set(x, heightAt(x, z), z);
    for (let j = 0; j < 5; j++) {
      branch(shrub, [0, 0.04, 0], [Math.cos(j * 1.3) * 0.18, 0.24 + (j % 2) * 0.08, Math.sin(j * 1.3) * 0.16], 0.018, 0.007, C.woodDark);
    }
    group.add(shrub);
    sway.push({ object: shrub, phase: rand() * Math.PI * 2 });
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.7;
    const r = 1.35 + (i % 3) * 0.24;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const stone = ico(group, 0.11 + (i % 3) * 0.05, i % 2 ? C.stone : C.stoneDark, x, heightAt(x, z) + 0.05, z, 0);
    stone.scale.y = 0.55;
    ico(group, 0.04, C.snow, x + 0.06, heightAt(x, z) + 0.15, z + 0.03, 0).scale.y = 0.3;
  }

  // musk ox: shaggy low-poly body, horns and legs
  const ox = new THREE.Group();
  group.add(ox);
  const oxBase = heightAt(-0.15, 1.05);
  ox.position.set(-0.15, oxBase, 1.05);
  const oxBody = ico(ox, 0.34, C.ox, 0, 0.44, 0, 1);
  oxBody.scale.set(1.2, 0.9, 1.55);
  ico(ox, 0.22, C.oxDark, 0, 0.52, 0.42, 1);
  const oxHead = ico(ox, 0.16, C.ox, 0.02, 0.43, 0.62, 1);
  for (const side of [-1, 1]) {
    const horn = cone(ox, 0.055, 0.24, C.horn, 0.02 + side * 0.15, 0.58, 0.62, 5);
    horn.rotation.z = side * 0.8;
    horn.rotation.x = -0.2;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 4), new THREE.MeshBasicMaterial({ color: '#2c2b27' }));
    eye.position.set(0.02 + side * 0.065, 0.48, 0.75);
    ox.add(eye);
  }
  for (const [x, z] of [[-0.19, 0.25], [0.19, 0.25], [-0.19, -0.27], [0.19, -0.27]]) {
    cyl(ox, 0.035, 0.045, 0.36, C.oxDark, x, 0.2, z, 5);
    ico(ox, 0.055, C.oxDark, x, 0.02, z + 0.02, 0);
  }
  const oxTail = new THREE.Group();
  ox.add(oxTail);
  oxTail.position.set(0, 0.45, -0.38);
  const oxTailMesh = ico(oxTail, 0.045, C.oxDark, 0, -0.12, 0, 0);
  oxTailMesh.scale.set(0.7, 2.4, 0.7);
  // shaggy fringe
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const hair = cone(ox, 0.05, 0.2, C.oxDark, Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.4, 3);
    hair.rotation.z = Math.cos(a) * 0.35;
  }
  const oxBreath = new THREE.Group();
  ox.add(oxBreath);
  oxBreath.position.set(0.02, 0.42, 0.75);
  const breathPuffs = [];
  for (let i = 0; i < 3; i++) {
    const puff = ico(oxBreath, 0.045 + i * 0.025, '#e6ece7', 0, 0, 0, 1);
    puff.material.transparent = true;
    puff.material.opacity = 0;
    puff.userData.life = i / 3;
    breathPuffs.push(puff);
  }
  ox.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'muskox'; });
  contactShadow(-0.15, 1.05, 0.56, 0.18);

  // snowy owl on the mast + one glider
  function makeOwl(scale = 1) {
    const b = new THREE.Group();
    const body = ico(b, 0.13, C.snow, 0, 0, 0, 1);
    body.scale.set(0.9, 1.25, 0.82);
    const chest = ico(b, 0.09, '#f4f5ed', 0, 0.02, 0.055, 1);
    chest.scale.set(0.9, 1.0, 0.35);
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.2, 0.02);
    b.add(headGroup);
    const head = ico(headGroup, 0.095, C.snow, 0, 0, 0, 1);
    head.scale.set(1, 0.95, 0.95);
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.078, 10), new THREE.MeshBasicMaterial({ color: '#eef1e8' }));
    face.position.set(0, 0.005, 0.095);
    headGroup.add(face);
    for (const side of [-1, 1]) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.033, 8), new THREE.MeshBasicMaterial({ color: '#dfe4db' }));
      disc.position.set(side * 0.034, 0.015, 0.1);
      headGroup.add(disc);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 5, 4), new THREE.MeshBasicMaterial({ color: '#c89b45' }));
      eye.position.set(side * 0.034, 0.018, 0.12);
      headGroup.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 5, 4), new THREE.MeshBasicMaterial({ color: '#1f2422' }));
      pupil.position.set(side * 0.034, 0.018, 0.132);
      headGroup.add(pupil);
      const tuft = cone(headGroup, 0.024, 0.095, C.snow, side * 0.065, 0.085, 0.01, 4);
      tuft.rotation.z = side * 0.22;
    }
    const beak = cone(headGroup, 0.025, 0.065, C.gold, 0, 0.012, 0.145, 4);
    beak.rotation.x = Math.PI / 2;
    // layered wings and a short tail
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    const wingGeo = new THREE.BoxGeometry(0.18, 0.015, 0.12);
    const wingMat = mat('#e1e8e2');
    const wl = new THREE.Mesh(wingGeo, wingMat);
    const wr = new THREE.Mesh(wingGeo, wingMat);
    wl.position.x = -0.08;
    wr.position.x = 0.08;
    wingL.add(wl);
    wingR.add(wr);
    wingL.position.set(-0.1, 0.03, 0);
    wingR.position.set(0.1, 0.03, 0);
    b.add(wingL, wingR);
    const tail = cone(b, 0.05, 0.13, C.snow, 0, -0.04, -0.14, 4);
    tail.rotation.x = -Math.PI / 2;
    for (const side of [-1, 1]) {
      const talon = cyl(b, 0.012, 0.015, 0.04, '#b79051', side * 0.045, -0.16, 0.02, 4);
      talon.rotation.x = Math.PI / 2;
    }
    b.scale.setScalar(scale);
    b.userData.wings = { wingL, wingR };
    b.userData.owlHead = headGroup;
    b.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'owl'; });
    return b;
  }
  const perchedOwl = makeOwl(0.9);
  perchedOwl.position.set(0.9, 2.47, 0.02);
  perchedOwl.rotation.y = -0.5;
  const pw = perchedOwl.userData.wings;
  if (pw) { pw.wingL.rotation.z = 1.2; pw.wingR.rotation.z = -1.2; }
  group.add(perchedOwl);
  const flyingOwl = makeOwl(0.78);
  group.add(flyingOwl);
  const owlCurve = new THREE.CatmullRomCurve3([
    [-2.4, 2.9, 1.1], [-0.8, 3.1, 2.4], [1.9, 2.9, 1.8], [2.5, 2.8, -0.7],
    [0.5, 3.0, -2.4], [-1.8, 3.0, -1.7], [-2.7, 2.9, 0.1],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.4);

  // Snow buntings: a loose, low flock with quick wingbeats.
  function makeBunting(color, scale = 1) {
    const b = new THREE.Group();
    const body = ico(b, 0.075, color, 0, 0, 0, 1);
    body.scale.set(1, 0.7, 1.35);
    ico(b, 0.05, color, 0, 0.045, 0.07, 1);
    const beak = cone(b, 0.018, 0.045, C.gold, 0, 0.045, 0.115, 4);
    beak.rotation.x = Math.PI / 2;
    const tail = cone(b, 0.03, 0.09, '#7b8580', 0, 0, -0.11, 4);
    tail.rotation.x = -Math.PI / 2;
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    const wg = new THREE.BoxGeometry(0.11, 0.008, 0.05);
    wingL.add(new THREE.Mesh(wg, mat('#d7dfd9')));
    wingR.add(new THREE.Mesh(wg, mat('#d7dfd9')));
    wingL.position.set(-0.055, 0.02, 0);
    wingR.position.set(0.055, 0.02, 0);
    wingL.children[0].position.x = -0.045;
    wingR.children[0].position.x = 0.045;
    b.add(wingL, wingR);
    b.scale.setScalar(scale);
    b.userData.wings = { wingL, wingR };
    return b;
  }
  const buntings = [];
  for (let i = 0; i < 3; i++) {
    const b = makeBunting(i === 1 ? '#c7d0cb' : '#e2e4d9', 0.8);
    group.add(b);
    buntings.push({ object: b, phase: i * 2.1, radius: 1.9 + i * 0.22, height: 1.55 + i * 0.16 });
  }

  // wind-weathered marker stones and a small cairn
  const cairn = new THREE.Group();
  cairn.position.set(-1.55, heightAt(-1.55, -0.8), -0.8);
  group.add(cairn);
  for (let i = 0; i < 4; i++) {
    const st = ico(cairn, 0.14 - i * 0.025, i % 2 ? C.stoneLight : C.stone, 0, 0.1 + i * 0.11, 0, 0);
    st.scale.y = 0.55;
  }

  // Inuksuk: a stone wayfinder at the back of the island.
  const inuksuk = new THREE.Group();
  const ix = -1.82, iz = -1.2;
  inuksuk.position.set(ix, heightAt(ix, iz), iz);
  group.add(inuksuk);
  const ikBase = ico(inuksuk, 0.28, C.stone, 0, 0.2, 0, 1);
  ikBase.scale.set(1.1, 1.3, 0.7);
  const ikBody = ico(inuksuk, 0.24, C.stoneLight, 0, 0.55, 0, 1);
  ikBody.scale.set(1.1, 1.3, 0.7);
  const ikArmL = ico(inuksuk, 0.13, C.stoneLight, -0.26, 0.48, 0, 1);
  ikArmL.scale.set(1.4, 0.55, 0.6);
  ikArmL.rotation.z = 0.2;
  const ikArmR = ico(inuksuk, 0.12, C.stone, 0.27, 0.43, 0, 1);
  ikArmR.scale.set(1.3, 0.5, 0.55);
  ikArmR.rotation.z = -0.25;
  ico(inuksuk, 0.14, C.stone, 0, 0.78, 0, 1).scale.set(1, 0.6, 0.7);
  ico(inuksuk, 0.12, C.snow, 0, 0.9, 0, 0).scale.y = 0.35;
  inuksuk.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'inuksuk'; });

  // small arctic hare by the pond
  const hare = new THREE.Group();
  const hrx = 1.7, hrz = 0.2;
  hare.position.set(hrx, heightAt(hrx, hrz), hrz);
  hare.scale.setScalar(1.28);
  group.add(hare);
  ico(hare, 0.09, C.snow, 0, 0.1, 0, 1).scale.set(1, 0.78, 1.35);
  ico(hare, 0.065, C.snow, 0, 0.19, 0.12, 1);
  for (const side of [-1, 1]) {
    const ear = cone(hare, 0.025, 0.16, C.snow, side * 0.045, 0.3, 0.08, 4);
    ear.rotation.z = side * 0.18;
    ear.rotation.x = -0.15;
  }
  for (const side of [-1, 1]) {
    ico(hare, 0.025, C.cream, side * 0.055, 0.025, 0.04, 0).scale.y = 0.5;
  }
  ico(hare, 0.06, C.snow, 0, 0.11, -0.11, 1).scale.set(0.7, 0.7, 1);
  const hareEar = hare.children[1];
  hare.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'hare'; });
  contactShadow(hrx, hrz, 0.18, 0.16);

  // sled and a supply crate by the hut
  const sled = new THREE.Group();
  const sx = -1.9, sz = 1.15;
  sled.position.set(sx, heightAt(sx, sz), sz);
  group.add(sled);
  for (const side of [-1, 1]) {
    box(sled, 0.08, 0.04, 0.65, C.woodDark, side * 0.16, 0.04, 0);
    box(sled, 0.07, 0.16, 0.07, C.wood, side * 0.16, 0.12, 0.2);
  }
  box(sled, 0.42, 0.03, 0.48, C.wood, 0, 0.12, 0);
  box(sled, 0.32, 0.22, 0.3, C.cream2, 0, 0.25, -0.05);
  box(sled, 0.36, 0.035, 0.34, C.gold, 0, 0.37, -0.05);
  ico(sled, 0.06, C.snow, 0, 0.3, 0.2, 0).scale.y = 0.25;
  sled.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'sled'; });
  contactShadow(sx, sz, 0.28, 0.14);

  // Geothermal vent: a small warm breath in the cold ground.
  const vent = new THREE.Group();
  const vx = -1.88, vz = 1.3;
  vent.position.set(vx, heightAt(vx, vz) + 0.02, vz);
  group.add(vent);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ico(vent, 0.08 + (i % 2) * 0.03, C.stoneDark, Math.cos(a) * 0.22, 0.04, Math.sin(a) * 0.2, 0).scale.y = 0.45;
  }
  const ventPuffs = [];
  for (let i = 0; i < 4; i++) {
    const puff = ico(vent, 0.1 + i * 0.035, '#d7ded8', 0, 0.25 + i * 0.22, 0, 1);
    puff.material.transparent = true;
    puff.material.opacity = 0.12;
    puff.userData.baseY = puff.position.y;
    puff.userData.phase = i * 1.4;
    ventPuffs.push(puff);
  }

  // small bone/wood wind chime at the hut eave
  const chime = new THREE.Group();
  chime.position.set(hx + 0.55, heightAt(hx, hz) + 0.92, hz + 0.45);
  group.add(chime);
  box(chime, 0.18, 0.025, 0.025, C.woodDark, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const piece = cyl(chime, 0.012, 0.016, 0.16 + i * 0.03, i % 2 ? C.horn : C.wood, -0.06 + i * 0.06, -0.1, 0, 4);
    piece.userData.baseX = piece.position.x;
  }
  const chimePieces = [...chime.children].filter((c) => c.isMesh);

  // four snow-depth stakes by the mast path
  for (let i = 0; i < 4; i++) {
    const x = 0.45 + i * 0.16;
    const z = 0.95 - i * 0.16;
    const y = heightAt(x, z);
    cyl(group, 0.012, 0.014, 0.42, C.cream2, x, y + 0.21, z, 4);
    for (let j = 0; j < 3; j++) box(group, 0.08, 0.018, 0.018, j % 2 ? C.coral : C.stoneDark, x, y + 0.1 + j * 0.1, z);
    ico(group, 0.03, C.snow, x, y + 0.44, z, 0);
  }

  // wind streaks / drifting snow
  const windGroup = new THREE.Group();
  group.add(windGroup);
  const windMat = new THREE.LineBasicMaterial({ color: '#e8f2f2', transparent: true, opacity: 0 });
  const windLines = [];
  for (let i = 0; i < 10; i++) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.6 + Math.random() * 0.7, 0, 0)]), windMat);
    line.position.set(-2.1 + Math.random() * 4.2, 0.55 + Math.random() * 1.2, -1.3 + Math.random() * 2.5);
    line.userData.speed = 0.6 + Math.random();
    windGroup.add(line);
    windLines.push(line);
  }

  let hutOn = true;
  let owlPulse = 0;
  let time = 0;
  let owlBank = 0;
  let owlPitch = 0;
  function interact(action) {
    if (action === 'hut') {
      hutOn = !hutOn;
      hutLight.intensity = hutOn ? 0.75 : 0;
      hut.children.forEach((child) => { if (child.isMesh && child !== roof && child !== roofSnow) child.visible = hutOn; });
      return hutOn ? '屋里亮着' : '屋里暗了';
    }
    if (action === 'mast') {
      return '风向仪轻轻转动';
    }
    if (action === 'owl') {
      owlPulse = 1;
      return '雪鸮转过头';
    }
    if (action === 'muskox') {
      return '麝牛喷了一口气';
    }
    if (action === 'pond') {
      return '冰面很安静';
    }
    if (action === 'inuksuk') {
      return '石人指向北方';
    }
    if (action === 'hare') {
      return '雪兔竖起耳朵';
    }
    if (action === 'sled') {
      return '雪橇和补给箱';
    }
    if (action === 'vent') {
      return '地热蒸汽慢慢升起';
    }
    if (action === 'chime') {
      return '风铃轻轻响了一下';
    }
    return '苔原观测站';
  }
  function update(dt, weather, values) {
    time += dt;
    const wind = values?.wind ?? 0.4;
    const rain = weather === 'rain' || weather === 'storm';
    const windWeather = weather === 'wind' || weather === 'storm';
    const breeze = windWeather ? 1 : 0.16;
    sway.forEach(({ object, phase }) => {
      object.rotation.z = Math.sin(time * 1.4 + phase) * 0.03 * (0.35 + breeze);
    });
    snowTerrain.visible = weather === 'snow';
    patches.visible = weather !== 'snow';
    pond.material.opacity = weather === 'snow' ? 0.7 : rain ? 0.92 : 0.82;
    pondRipples.forEach((ring, i) => {
      ring.visible = rain;
      if (!rain) return;
      const pulse = 0.9 + Math.sin(time * 2.1 + i * 1.7) * 0.18;
      ring.scale.setScalar(pulse);
      ring.material.opacity = 0.22 * (0.7 + Math.sin(time * 1.6 + i) * 0.3);
    });
    windGroup.visible = windWeather;
    windMat.opacity = windWeather ? 0.2 + wind * 0.25 : 0;
    windLines.forEach((line) => {
      line.position.x += dt * (0.7 + wind * 2.0) * line.userData.speed;
      if (line.position.x > 2.5) line.position.x = -2.5;
    });
    smoke.children.forEach((puff) => {
      puff.position.y += dt * 0.06;
      puff.position.x = 0.35 + Math.sin(time * 0.5 + puff.userData.baseY) * 0.04;
      if (puff.position.y > 1.7) puff.position.y = puff.userData.baseY;
      puff.material.opacity = 0.08 + (1.7 - puff.position.y) * 0.06;
    });
    buntings.forEach(({ object, phase, radius, height }) => {
      const a = time * 0.34 + phase;
      object.position.set(Math.cos(a) * radius + Math.sin(a * 3) * 0.12, height + Math.sin(a * 2.4) * 0.16, Math.sin(a) * 1.2 + Math.cos(a * 2) * 0.1);
      const bdx = -Math.sin(a) * radius + Math.cos(a * 3) * 0.36;
      const bdz = Math.cos(a) * 1.2 - Math.sin(a * 2) * 0.2;
      object.rotation.set(0, Math.atan2(bdx, bdz), -Math.sin(a * 2) * 0.12);
      object.visible = weather !== 'storm';
      const w = object.userData.wings;
      const f = Math.sin(time * 9 + phase) * 0.5;
      if (w) { w.wingL.rotation.z = 0.1 + f; w.wingR.rotation.z = -0.1 - f; }
    });
    breathPuffs.forEach((puff, i) => {
      puff.userData.life += dt * 0.22;
      if (puff.userData.life > 1) puff.userData.life -= 1;
      puff.position.set(Math.sin(time * 1.2 + i) * 0.03, puff.userData.life * 0.18, puff.userData.life * 0.1);
      puff.material.opacity = (1 - puff.userData.life) * (weather === 'snow' || weather === 'rain' ? 0.22 : 0.1);
    });
    ventPuffs.forEach((puff, i) => {
      puff.position.y = puff.userData.baseY + ((time * 0.12 + puff.userData.phase) % 0.7);
      puff.position.x = Math.sin(time * 0.4 + i) * 0.06;
      puff.material.opacity = 0.08 + Math.sin(time * 0.7 + i) * 0.025;
    });
    chimePieces.forEach((piece, i) => {
      piece.rotation.z = Math.sin(time * (1.2 + i * 0.12) + i) * 0.18 * (0.25 + breeze);
      piece.rotation.x = Math.cos(time * 1.0 + i) * 0.08 * breeze;
    });
    windsock.rotation.y = -0.3 + Math.sin(time * 0.9) * 0.2 * (0.3 + breeze);
    windsock.rotation.z = -0.08 + Math.sin(time * 2.1) * 0.08 * breeze;
    hare.position.y = heightAt(hrx, hrz) + Math.max(0, Math.sin(time * 1.8)) * 0.012;
    hare.rotation.y = Math.sin(time * 0.4) * 0.06;
    hareEar.rotation.x = Math.sin(time * 1.7) * 0.08;
    hutLight.intensity = hutOn ? (0.58 + Math.sin(time * 2.4) * 0.05) : 0;
    mastLight.intensity = 0.42 + Math.sin(time * 2.8) * 0.04;
    anemometer.rotation.y += dt * (0.18 + wind * 2.3 + (weather === 'storm' ? 2.2 : 0));
    vane.rotation.y = Math.sin(time * 0.7) * 0.08;
    ox.rotation.y += Math.sin(time * 0.35) * 0.0006;
    oxTail.rotation.z = Math.sin(time * 1.0) * 0.12;
    const oxHeadPulse = Math.sin(time * 0.5) * 0.03;
    ox.rotation.x = oxHeadPulse * 0.4;
    const birdAngle = time * (weather === 'wind' ? 0.34 : 0.22);
    const wobbleX = Math.sin(birdAngle * 3.1) * 0.22;
    const wobbleZ = Math.cos(birdAngle * 2.2) * 0.14;
    flyingOwl.position.set(
      Math.cos(birdAngle) * 2.7 + wobbleX,
      2.95 + Math.sin(birdAngle * 2.1) * 0.18 - (weather === 'snow' ? 0.22 : 0),
      Math.sin(birdAngle) * 1.75 + wobbleZ
    );
    const dx = -Math.sin(birdAngle) * 2.7 + Math.cos(birdAngle * 3.1) * 0.682;
    const dz = Math.cos(birdAngle) * 1.75 - Math.sin(birdAngle * 2.2) * 0.308;
    const targetBank = -Math.sin(birdAngle * 2.1) * 0.2;
    const targetPitch = -Math.cos(birdAngle * 2.1) * 0.1;
    owlBank += (targetBank - owlBank) * Math.min(1, dt * 3.2);
    owlPitch += (targetPitch - owlPitch) * Math.min(1, dt * 3.2);
    flyingOwl.rotation.set(owlPitch, Math.atan2(dx, dz), owlBank);
    flyingOwl.visible = weather !== 'storm';
    // Alternate flap and glide rather than a constant metronome.
    const glide = (Math.sin(time * 0.65) + 1) * 0.5;
    const fw = flyingOwl.userData.wings;
    const flap = Math.sin(time * 5.5) * (0.16 + glide * 0.42);
    if (fw) { fw.wingL.rotation.z = 0.12 + flap; fw.wingR.rotation.z = -0.12 - flap; }
    owlPulse = Math.max(0, owlPulse - dt * 1.2);
    perchedOwl.position.y = 2.47;
    perchedOwl.rotation.y = -0.5 + Math.sin(time * 0.45) * 0.035;
    const perchedHead = perchedOwl.userData.owlHead;
    if (perchedHead) perchedHead.rotation.y = Math.sin(time * 0.7) * 0.18 + owlPulse * 0.25;
  }

  pond.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'pond'; });
  vent.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'vent'; });
  chime.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'chime'; });
  return { group, update, interact, snowCaps: snowTerrain, windGroup, ox, groundHeightAt: heightAt };
}
