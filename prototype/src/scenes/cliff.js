import * as THREE from 'three';

const C = {
  stone: '#8e887a', stoneLight: '#b4ae9e', stoneDark: '#5f5d54',
  moss: '#d9c29a', mossDark: '#b5946b', grass: '#b7a078', sand: '#d8c49b', wetSand: '#a98d6c',
  cream: '#f0e2c8', cream2: '#dccbab', wood: '#8d6848', woodDark: '#5f4735',
  teal: '#3d7771', tealDark: '#264f4c', gold: '#d1a45b', coral: '#c97866',
  water: '#5f9d9e', waterLight: '#93c4c1', foam: '#d8eeea',
  window: '#ffd18a', gull: '#e8e9df', gullGray: '#9aa6a2', beak: '#d5a04d',
  snow: '#e8ede9',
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

export function buildCliffScene() {
  const group = new THREE.Group();
  group.name = 'cliff-station';
  group.scale.setScalar(0.9);

  const TOP = 0.3;
  const RIM_R = 2.18;
  const flatten = (x, z, cx, cz, radius) => smoothstep(radius * 0.62, radius * 1.28, Math.hypot(x - cx, z - cz));
  function heightAt(x, z) {
    const r = Math.hypot(x, z);
    let h = 0.13;
    h += 0.22 * Math.exp(-((x + 0.6) ** 2 + (z - 0.15) ** 2) / (2 * 0.6 * 0.6));
    h += 0.14 * Math.exp(-((x - 1.0) ** 2 + (z + 0.6) ** 2) / (2 * 0.38 * 0.38));
    h *= flatten(x, z, 0.72, 0.05, 0.58);
    h *= flatten(x, z, -1.05, 0.45, 0.72);
    h *= flatten(x, z, 1.2, -0.78, 0.55);
    h *= 1 - smoothstep(RIM_R * 0.78, RIM_R, r);
    return TOP + h;
  }

  // cliff base / strata
  const rock = cone(group, 2.22, 1.85, C.stoneDark, 0, -1.07, 0, 9);
  rock.rotation.x = Math.PI;
  cyl(group, 2.22, 2.34, 0.22, '#6c6d61', 0, -0.18, 0, 9);
  cyl(group, 2.12, 2.2, 0.2, '#858276', 0, 0.02, 0, 9);
  cyl(group, 2.02, 2.08, 0.16, C.stone, 0, 0.19, 0, 9);
  cyl(group, 2.08, 2.14, 0.12, C.sand, 0, 0.28, 0, 9);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const rr = 2.15 + (i % 3) * 0.06;
    const rocklet = ico(group, 0.1 + (i % 3) * 0.06, i % 2 ? C.stone : C.stoneDark, Math.cos(a) * rr, 0.24, Math.sin(a) * rr, 0);
    rocklet.scale.y = 0.65;
  }

  // the entire island top is sand; rock only remains at the rim
  const rings = 14, segments = 56;
  const positions = [], colors = [], indices = [];
  const base = new THREE.Color(C.sand), light = new THREE.Color('#ecd9ad'), dark = new THREE.Color(C.wetSand);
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
      const n = Math.abs(Math.sin(x * 13.1 + z * 8.7) * Math.cos(z * 9.3 - x * 6.2));
      const c = base.clone().lerp(light, t * 0.55).lerp(dark, (1 - t) * 0.16 + n * 0.06);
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
  const terrain = new THREE.Mesh(terrainGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.94, metalness: 0 }));
  group.add(terrain);
  const snowTerrain = new THREE.Mesh(terrainGeo.clone(), mat(C.snow, { roughness: 0.98 }));
  snowTerrain.position.y = 0.018;
  snowTerrain.visible = false;
  group.add(snowTerrain);
  const snowAccents = [];

  // A real sea shelf: large water disc, shallow band, shoreline foam and beach.
  const seaLevel = -0.36;
  const seaMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uDeep: { value: new THREE.Color('#2f717a') },
      uLight: { value: new THREE.Color('#75b5b2') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uDeep;
      uniform vec3 uLight;
      varying vec2 vUv;
      void main() {
        vec2 d = vUv - 0.5;
        float r = length(d) * 2.0;
        float fade = 1.0 - smoothstep(0.7, 1.0, r);
        float band = 0.5 + 0.5 * sin(r * 38.0 + vUv.y * 9.0);
        vec3 color = mix(uDeep, uLight, (1.0 - r) * 0.35 + band * 0.06);
        gl_FragColor = vec4(color, fade * 0.96);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sea = new THREE.Mesh(new THREE.CircleGeometry(6, 64), seaMaterial);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = seaLevel;
  group.add(sea);
  const shallow = new THREE.Mesh(
    new THREE.RingGeometry(1.75, 2.55, 48),
    new THREE.MeshBasicMaterial({ color: '#8fc7c2', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })
  );
  shallow.rotation.x = -Math.PI / 2;
  shallow.position.y = seaLevel + 0.008;
  group.add(shallow);
  const shorelineFoam = new THREE.Mesh(
    new THREE.RingGeometry(2.15, 2.3, 48),
    new THREE.MeshBasicMaterial({ color: '#e5f3ee', transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
  );
  shorelineFoam.rotation.x = -Math.PI / 2;
  shorelineFoam.position.y = seaLevel + 0.02;
  group.add(shorelineFoam);
  const seaWaves = [];
  for (let i = 0; i < 7; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6 + i * 0.32, 2.61 + i * 0.32, 48),
      new THREE.MeshBasicMaterial({ color: '#d9efec', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = seaLevel + 0.015;
    group.add(ring);
    seaWaves.push({ mesh: ring, phase: i * 1.3 });
  }

  // a small rowboat and a buoy, kept in open water
  const boat = new THREE.Group();
  boat.position.set(3.15, seaLevel + 0.12, 1.2);
  group.add(boat);
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.52, -0.08);
  hullShape.lineTo(-0.32, -0.22);
  hullShape.lineTo(0.2, -0.2);
  hullShape.lineTo(0.5, 0);
  hullShape.lineTo(0.2, 0.2);
  hullShape.lineTo(-0.32, 0.22);
  hullShape.lineTo(-0.52, 0.08);
  hullShape.closePath();
  const hull = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hullShape, { depth: 0.12, bevelEnabled: false, steps: 1 }),
    mat(C.wood)
  );
  hull.rotation.x = -Math.PI / 2;
  hull.position.y = 0.05;
  boat.add(hull);
  // dark interior and gunwale
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(hullShape), new THREE.MeshBasicMaterial({ color: '#4f3b2f' }));
  inner.rotation.x = -Math.PI / 2;
  inner.scale.set(0.88, 0.84, 1);
  inner.position.y = 0.115;
  boat.add(inner);
  const gunwale = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.5, 0.12, -0.07), new THREE.Vector3(-0.3, 0.12, -0.2), new THREE.Vector3(0.18, 0.12, -0.18),
      new THREE.Vector3(0.47, 0.12, 0), new THREE.Vector3(0.18, 0.12, 0.18), new THREE.Vector3(-0.3, 0.12, 0.2), new THREE.Vector3(-0.5, 0.12, 0.07),
    ]),
    new THREE.LineBasicMaterial({ color: C.woodDark })
  );
  boat.add(gunwale);
  box(boat, 0.34, 0.035, 0.1, C.cream2, 0.02, 0.16, 0);
  // mast, small triangular sail, oars
  cyl(boat, 0.012, 0.012, 0.55, C.woodDark, -0.04, 0.42, 0, 4);
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0.3, 0.02);
  sailShape.lineTo(0.04, 0.42);
  sailShape.closePath();
  const sail = new THREE.Mesh(new THREE.ShapeGeometry(sailShape), new THREE.MeshBasicMaterial({ color: C.cream, side: THREE.DoubleSide }));
  sail.position.set(-0.04, 0.43, 0);
  boat.add(sail);
  for (const side of [-1, 1]) {
    const oar = cyl(boat, 0.008, 0.01, 0.55, C.wood, 0.0, 0.25, side * 0.22, 4);
    oar.rotation.z = side * 0.9;
    oar.rotation.x = 0.25;
  }
  const rope = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(2.05, heightAt(2.05, 1.05) + 0.15, 1.05), new THREE.Vector3(3.0, seaLevel + 0.26, 1.2)]),
    new THREE.LineBasicMaterial({ color: '#d4c09b', transparent: true, opacity: 0.8 })
  );
  group.add(rope);
  const buoy = new THREE.Group();
  buoy.position.set(3.9, seaLevel + 0.08, -0.9);
  group.add(buoy);
  cyl(buoy, 0.08, 0.1, 0.25, C.coral, 0, 0.12, 0, 6);
  ico(buoy, 0.1, C.coral, 0, 0.25, 0, 0).scale.y = 0.6;
  cyl(buoy, 0.01, 0.01, 0.18, C.gold, 0, 0.34, 0, 4);

  // the island top itself is sand; a wet-sand ring follows the rocky rim
  const wetRing = new THREE.Mesh(
    new THREE.RingGeometry(1.98, 2.16, 64),
    new THREE.MeshBasicMaterial({ color: '#a98968', transparent: true, opacity: 0.58, side: THREE.DoubleSide, depthWrite: false })
  );
  wetRing.rotation.x = -Math.PI / 2;
  wetRing.position.y = 0.315;
  group.add(wetRing);
  const sandColor = '#d5bd8f';
  const wetSandColor = '#a98968';
  // tide line: dark seaweed and scattered shells, no beach flowers
  for (let i = 0; i < 14; i++) {
    const a = -0.5 + (i / 14) * 2.2;
    const r = 0.78 + (i % 3) * 0.05;
    const shell = new THREE.Mesh(new THREE.CircleGeometry(0.025 + (i % 2) * 0.018, 6), new THREE.MeshBasicMaterial({ color: i % 3 ? '#f1e7d2' : '#d9b9a3' }));
    shell.rotation.x = -Math.PI / 2;
    shell.rotation.z = a * 2;
    shell.scale.set(1, 0.45, 1);
    shell.position.set(1.48 + Math.cos(a) * r, heightAt(1.48, 0.82) + 0.024, 0.82 + Math.sin(a) * r * 0.7);
    group.add(shell);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const pebble = ico(group, 0.035 + (i % 2) * 0.02, i % 2 ? '#8a7861' : '#c1aa88', 1.48 + Math.cos(a) * (0.55 + (i % 3) * 0.08), heightAt(1.48, 0.82) + 0.03, 0.82 + Math.sin(a) * 0.35, 0);
    pebble.scale.y = 0.35;
  }
  for (let i = 0; i < 5; i++) {
    const drift = branch(group, [1.05 + i * 0.12, heightAt(1.05, 0.82) + 0.05, 0.95 + (i % 2) * 0.06], [1.35 + i * 0.13, heightAt(1.35, 0.82) + 0.05, 0.88], 0.018, 0.01, '#705b43');
    drift.rotation.z = 0.12;
  }

  // tide pool with rocks and a little foam
  const poolX = 1.18, poolZ = -0.78;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.42, 12), new THREE.MeshBasicMaterial({ color: C.water, transparent: true, opacity: 0.78 }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(poolX, 0.305, poolZ);
  group.add(pool);
  const poolRings = [];
  for (let i = 0; i < 2; i++) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.16 + i * 0.08, 0.175 + i * 0.08, 16),
      new THREE.MeshBasicMaterial({ color: C.foam, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(poolX, 0.312, poolZ);
    group.add(ring);
    poolRings.push(ring);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ico(group, 0.075 + (i % 2) * 0.03, i % 3 ? C.stone : C.mossDark, poolX + Math.cos(a) * 0.45, 0.31, poolZ + Math.sin(a) * 0.35, 0).scale.y = 0.4;
  }
  // tide-pool edge: pebbles and sea glass, not flowers
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const glass = ico(group, 0.035, i % 3 ? '#8ec3b7' : '#d7b9a3', poolX + Math.cos(a) * 0.55, heightAt(poolX, poolZ) + 0.03, poolZ + Math.sin(a) * 0.4, 0);
    glass.scale.set(1, 0.28, 0.7);
    glass.rotation.y = a;
  }

  // lighthouse: stone base, striped tower, gallery, lantern and rotating beam
  const lighthouse = new THREE.Group();
  group.add(lighthouse);
  const lx = 0.72, lz = 0.05;
  lighthouse.position.set(lx, heightAt(lx, lz), lz);
  cyl(lighthouse, 0.55, 0.66, 0.22, C.stone, 0, 0.11, 0, 9);
  cyl(lighthouse, 0.36, 0.5, 1.72, C.cream, 0, 1.08, 0, 9);
  for (const [y, color] of [[0.55, C.coral], [1.05, C.coral], [1.55, C.coral]]) {
    cyl(lighthouse, 0.44 + (1.7 - y) * 0.055, 0.46 + (1.7 - y) * 0.055, 0.16, color, 0, y, 0, 9);
  }
  cyl(lighthouse, 0.46, 0.46, 0.08, C.gold, 0, 1.92, 0, 9);
  const gallery = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 5, 16), mat(C.gold));
  gallery.position.y = 1.96;
  gallery.rotation.x = Math.PI / 2;
  lighthouse.add(gallery);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    box(lighthouse, 0.025, 0.3, 0.025, C.gold, Math.cos(a) * 0.48, 2.1, Math.sin(a) * 0.48);
  }
  const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.3, 8), new THREE.MeshBasicMaterial({ color: '#ffe4a8', transparent: true, opacity: 0.85 }));
  lanternGlass.position.y = 2.12;
  lighthouse.add(lanternGlass);
  const lanternLight = new THREE.PointLight('#ffd088', 1.1, 5.2, 2);
  lanternLight.position.y = 2.12;
  lighthouse.add(lanternLight);
  const lanternRoof = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.25, 8), mat(C.coral));
  lanternRoof.position.y = 2.4;
  lighthouse.add(lanternRoof);
  cyl(lighthouse, 0.018, 0.018, 0.3, C.gold, 0, 2.62, 0, 5);
  // beam
  const beam = new THREE.Group();
  beam.position.y = 2.12;
  lighthouse.add(beam);
  for (const sign of [-1, 1]) {
    const coneBeam = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 1.5, 8, 1, true, 0, Math.PI * 2),
      new THREE.MeshBasicMaterial({ color: '#ffe4a0', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    coneBeam.rotation.z = sign * Math.PI / 2;
    coneBeam.position.x = sign * 0.75;
    beam.add(coneBeam);
  }
  // door, windows, ladder
  box(lighthouse, 0.24, 0.4, 0.04, C.woodDark, 0, 0.62, 0.45);
  box(lighthouse, 0.3, 0.04, 0.15, C.gold, 0, 0.86, 0.46);
  for (const [wy, wz] of [[0.95, 0.44], [1.35, 0.43]]) {
    const win = new THREE.Mesh(new THREE.CircleGeometry(0.07, 8), new THREE.MeshBasicMaterial({ color: C.window }));
    win.position.set(0.08, wy, wz);
    lighthouse.add(win);
  }
  for (let i = 0; i < 4; i++) box(lighthouse, 0.2, 0.018, 0.018, C.woodDark, 0.23, 0.45 + i * 0.22, 0.4);
  // small anemometer on gallery
  const lighthouseAnemo = new THREE.Group();
  lighthouseAnemo.position.set(0, 2.24, 0);
  lighthouse.add(lighthouseAnemo);
  box(lighthouseAnemo, 0.45, 0.02, 0.02, C.gold, 0, 0, 0);
  for (const dx of [-0.22, 0.22]) ico(lighthouseAnemo, 0.04, C.gold, dx, 0, 0, 0);
  const lighthouseShadow = new THREE.Mesh(new THREE.CircleGeometry(0.85, 14), new THREE.MeshBasicMaterial({ color: '#273732', transparent: true, opacity: 0.16, depthWrite: false }));
  lighthouseShadow.rotation.x = -Math.PI / 2;
  lighthouseShadow.position.set(lx, heightAt(lx, lz) + 0.008, lz);
  group.add(lighthouseShadow);
  lighthouse.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'lighthouse'; });

  // keeper's cottage
  const cottage = new THREE.Group();
  group.add(cottage);
  const cx = -1.12, cz = 0.44;
  cottage.position.set(cx, heightAt(cx, cz), cz);
  cyl(cottage, 0.74, 0.82, 0.66, C.stone, 0, 0.33, 0, 7);
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + row * 0.2;
      box(cottage, 0.2, 0.12, 0.06, i % 2 ? C.stone : C.stoneLight, Math.cos(a) * 0.75, 0.16 + row * 0.2, Math.sin(a) * 0.75).rotation.y = -a;
    }
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.94, 0.36, 7), mat(C.teal));
  roof.position.y = 0.85;
  cottage.add(roof);
  const roofSnow = new THREE.Mesh(new THREE.ConeGeometry(0.78, 0.18, 7), mat(C.snow));
  roofSnow.position.y = 0.95;
  cottage.add(roofSnow);
  box(cottage, 0.26, 0.38, 0.04, C.woodDark, 0, 0.44, 0.72);
  const cottageWin = new THREE.Mesh(new THREE.CircleGeometry(0.12, 8), new THREE.MeshBasicMaterial({ color: C.window }));
  cottageWin.position.set(0.38, 0.58, 0.62);
  cottageWin.lookAt(0.38, 0.58, 3);
  cottage.add(cottageWin);
  cyl(cottage, 0.07, 0.09, 0.38, C.stoneDark, 0.32, 0.94, -0.18, 5);
  const cottageLight = new THREE.PointLight('#ffca7d', 0.72, 3.1, 2);
  cottageLight.position.set(0.3, 0.65, 0.5);
  cottage.add(cottageLight);
  const smoke = new THREE.Group();
  cottage.add(smoke);
  for (let i = 0; i < 3; i++) {
    const puff = ico(smoke, 0.05 + i * 0.02, '#d4cebf', 0.32, 1.16 + i * 0.16, -0.18, 1);
    puff.material.transparent = true;
    puff.material.opacity = 0.16;
    puff.userData.baseY = puff.position.y;
  }
  const cottageShadow = new THREE.Mesh(new THREE.CircleGeometry(0.82, 14), new THREE.MeshBasicMaterial({ color: '#273732', transparent: true, opacity: 0.16, depthWrite: false }));
  cottageShadow.rotation.x = -Math.PI / 2;
  cottageShadow.position.set(cx, heightAt(cx, cz) + 0.008, cz);
  group.add(cottageShadow);
  cottage.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'cottage'; });

  // tropical palms and broadleaf shrubs; the island top is sand, not grass
  const sway = [];
  const rand = (() => { let seed = 31; return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; })();
  function palm(x, z, s = 1, lean = 0.18) {
    const g = new THREE.Group();
    const base = heightAt(x, z);
    g.position.set(x, base, z);
    group.add(g);
    const trunk = new THREE.Group();
    g.add(trunk);
    const segs = 4;
    let prev = [0, 0, 0];
    for (let i = 0; i < segs; i++) {
      const next = [lean * (i + 1) * 0.18, 0.34 * (i + 1), 0];
      const b = branch(trunk, prev, next, 0.075 - i * 0.01, 0.06 - i * 0.008, i % 2 ? C.wood : C.woodDark);
      prev = next;
    }
    const crown = new THREE.Group();
    trunk.add(crown);
    crown.position.set(lean * 0.72, 1.36, 0);
    const palmSnow = new THREE.Group();
    palmSnow.visible = false;
    for (const [x, z, r] of [[-0.12, 0.08, 0.1], [0.1, -0.05, 0.08], [0.02, 0.14, 0.07]]) {
      const cap = ico(palmSnow, r, C.snow, x, 0.1, z, 0);
      cap.scale.y = 0.25;
    }
    crown.add(palmSnow);
    snowAccents.push(palmSnow);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const pivot = new THREE.Group();
      pivot.rotation.y = a;
      crown.add(pivot);
      const length = 0.78 + (i % 3) * 0.12;
      const geo = new THREE.PlaneGeometry(0.22, length, 3, 8);
      const pos = geo.attributes.position;
      for (let j = 0; j < pos.count; j++) {
        const x = pos.getX(j);
        const y = pos.getY(j);
        const v = (y + length / 2) / length;
        const width = 1 - v * 0.82;
        pos.setX(j, x * width);
        pos.setZ(j, -v * v * 0.22);
      }
      geo.translate(0, length / 2, 0);
      geo.computeVertexNormals();
      const frond = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: i % 2 ? '#54775c' : '#719071', roughness: 0.92, metalness: 0, flatShading: true, side: THREE.DoubleSide }));
      frond.rotation.x = Math.PI / 2 - 0.18;
      frond.rotation.z = (i % 2 ? 0.08 : -0.08);
      frond.position.y = 0.05;
      pivot.add(frond);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      ico(crown, 0.07, i % 2 ? C.gold : '#b99a58', Math.cos(a) * 0.14, -0.03, Math.sin(a) * 0.14, 0);
    }
    g.scale.setScalar(s);
    g.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'palm'; });
    sway.push({ object: trunk, phase: rand() * Math.PI * 2 });
    return g;
  }
  palm(-1.55, 1.18, 0.9, 0.24);
  palm(1.58, 1.28, 0.78, -0.18);
  palm(-0.15, -1.38, 0.7, 0.1);
  // tropical broadleaf shrubs
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2 + 0.4;
    const x = Math.cos(a) * (0.9 + (i % 3) * 0.2), z = Math.sin(a) * (0.7 + (i % 2) * 0.3);
    const shrub = new THREE.Group();
    shrub.position.set(x, heightAt(x, z), z);
    for (let j = 0; j < 5; j++) {
      const leaf = cone(shrub, 0.12, 0.28, j % 2 ? '#56745c' : '#6c896b', Math.cos(j * 1.3) * 0.15, 0.12, Math.sin(j * 1.3) * 0.15, 4);
      leaf.rotation.z = Math.cos(j * 1.3) * 0.8;
    }
    group.add(shrub);
    sway.push({ object: shrub, phase: rand() * Math.PI * 2 });
  }

  // sea stack / rock islet with a gull nest  // sea stack / rock islet with a gull nest
  const stack = new THREE.Group();
  group.add(stack);
  const sx = -1.72, sz = -1.05;
  stack.position.set(sx, heightAt(sx, sz), sz);
  cyl(stack, 0.32, 0.45, 0.7, C.stoneDark, 0, 0.35, 0, 6);
  cyl(stack, 0.24, 0.3, 0.52, C.stone, 0, 0.9, 0, 6);
  ico(stack, 0.18, C.stoneLight, 0.02, 1.2, 0, 0).scale.y = 0.4;

  // gulls: two perched, two gliding
  function makeGull(scale = 1) {
    const g = new THREE.Group();
    const body = ico(g, 0.12, C.gull, 0, 0, 0, 1);
    body.scale.set(0.9, 0.7, 1.35);
    const head = ico(g, 0.07, C.gull, 0, 0.08, 0.12, 1);
    const beak = cone(g, 0.022, 0.07, C.beak, 0, 0.08, 0.2, 4);
    beak.rotation.x = Math.PI / 2;
    const tail = cone(g, 0.04, 0.13, C.gullGray, 0, 0, -0.17, 4);
    tail.rotation.x = -Math.PI / 2;
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    const wg = new THREE.BoxGeometry(0.22, 0.012, 0.08);
    wingL.add(new THREE.Mesh(wg, mat(C.gullGray)));
    wingR.add(new THREE.Mesh(wg, mat(C.gullGray)));
    wingL.position.set(-0.1, 0.02, 0);
    wingR.position.set(0.1, 0.02, 0);
    wingL.children[0].position.x = -0.1;
    wingR.children[0].position.x = 0.1;
    g.add(wingL, wingR);
    g.scale.setScalar(scale);
    g.userData.wings = { wingL, wingR };
    g.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'gull'; });
    return g;
  }
  const perchedGull = makeGull(0.9);
  perchedGull.position.set(lx + 0.35, heightAt(lx, lz) + 1.98, lz + 0.35);
  perchedGull.rotation.y = -0.7;
  const pgw = perchedGull.userData.wings;
  if (pgw) { pgw.wingL.rotation.z = 1.2; pgw.wingR.rotation.z = -1.2; }
  group.add(perchedGull);
  const flyingGulls = [];
  for (let i = 0; i < 2; i++) {
    const gull = makeGull(0.8 + i * 0.1);
    gull.userData.phase = i * 2.4;
    group.add(gull);
    flyingGulls.push(gull);
  }

  // a tiny mooring post and seaweed along the wet rim
  const mooring = new THREE.Group();
  mooring.position.set(2.0, heightAt(2.0, 1.02), 1.02);
  group.add(mooring);
  cyl(mooring, 0.04, 0.055, 0.36, C.woodDark, 0, 0.18, 0, 5);
  box(mooring, 0.14, 0.035, 0.035, C.wood, 0, 0.35, 0);
  for (let i = 0; i < 9; i++) {
    const a = -0.2 + i * 0.52;
    const x = 2.02 + Math.cos(a) * 0.08;
    const z = 1.02 + Math.sin(a) * 0.08;
    const weed = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.22), new THREE.MeshStandardMaterial({ color: '#526d54', roughness: 0.9, side: THREE.DoubleSide }));
    weed.position.set(x, heightAt(x, z) + 0.13, z);
    weed.rotation.set(0.2, a, -0.2);
    group.add(weed);
  }

  // crabs on the sand, each with a small burrow
  const crabs = [];
  function makeCrab(scale = 1, shellColor = C.coral) {
    const g = new THREE.Group();
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.2, 10), new THREE.MeshBasicMaterial({ color: '#6e5743', transparent: true, opacity: 0.2, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.005;
    shadow.scale.set(1.2, 0.8, 1);
    g.add(shadow);
    const shell = ico(g, 0.14, shellColor, 0, 0.1, 0, 1);
    shell.scale.set(1.0, 0.38, 1.25);
    const carapace = ico(g, 0.105, '#e0a17d', 0, 0.11, 0.01, 0);
    carapace.scale.set(0.8, 0.2, 1.0);
    const belly = ico(g, 0.1, '#c99578', 0, 0.055, 0.015, 0);
    belly.scale.set(0.8, 0.22, 1.0);
    for (const side of [-1, 1]) {
      const eyeStalk = branch(g, [side * 0.055, 0.16, 0.1], [side * 0.06, 0.24, 0.12], 0.012, 0.009, '#704b36');
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 5, 4), new THREE.MeshBasicMaterial({ color: '#252c29' }));
      eye.position.set(side * 0.06, 0.26, 0.125);
      g.add(eye);
      // two-part claw
      const claw = new THREE.Group();
      claw.position.set(side * 0.16, 0.1, 0.05);
      branch(claw, [0, 0, 0], [side * 0.14, -0.01, 0.05], 0.028, 0.02, shellColor);
      const pincer = ico(claw, 0.055, shellColor, side * 0.19, 0.02, 0.08, 0);
      pincer.scale.set(0.7, 0.5, 1.5);
      const finger = ico(claw, 0.022, '#b96e5c', side * 0.22, 0.02, 0.14, 0);
      finger.scale.set(0.5, 0.4, 1.1);
      g.add(claw);
      // articulated legs: upper outward, lower to the sand
      for (let j = 0; j < 3; j++) {
        const z = -0.08 + j * 0.07;
        const knee = [side * (0.22 + j * 0.015), 0.06, z];
        branch(g, [side * 0.1, 0.1, z], knee, 0.015, 0.009, shellColor);
        branch(g, knee, [side * (0.27 + j * 0.015), 0.008, z + 0.02], 0.009, 0.004, '#b96e5c');
      }
    }
    g.scale.setScalar(scale);
    g.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'crab'; });
    return g;
  }
  const crabData = [[1.95, 1.1, 1.05, C.coral], [-0.35, 1.55, 0.9, '#d39a6d'], [-1.55, 1.45, 0.8, '#c97866']];
  for (const [x, z, sc, color] of crabData) {
    const c = makeCrab(sc, color);
    c.position.set(x, heightAt(x, z), z);
    c.userData.baseX = x;
    c.userData.baseZ = z;
    c.userData.phase = Math.random() * Math.PI * 2;
    group.add(c);
    crabs.push(c);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.055, 6), new THREE.MeshBasicMaterial({ color: '#7a624b' }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(x + 0.12, heightAt(x, z) + 0.02, z + 0.08);
    group.add(hole);
  }

  // wind streaks
  const windGroup = new THREE.Group();
  group.add(windGroup);
  const windMat = new THREE.LineBasicMaterial({ color: '#dcefef', transparent: true, opacity: 0 });
  const windLines = [];
  for (let i = 0; i < 9; i++) {
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.7 + Math.random() * 0.8, 0, 0)]), windMat);
    line.position.set(-2.2 + Math.random() * 4.4, 0.55 + Math.random() * 1.2, -1.4 + Math.random() * 2.6);
    line.userData.speed = 0.6 + Math.random();
    windGroup.add(line);
    windLines.push(line);
  }

  let time = 0;
  let gullBank = 0;
  let cottageOn = true;
  function interact(action) {
    if (action === 'lighthouse') {
      return '灯塔的光缓慢扫过海面';
    }
    if (action === 'cottage') {
      cottageOn = !cottageOn;
      cottageLight.intensity = cottageOn ? 0.72 : 0;
      return cottageOn ? '守塔人家里亮着灯' : '守塔人出门了';
    }
    if (action === 'gull') {
      return '海鸥叫了一声';
    }
    if (action === 'stack') {
      return '海蚀柱上有一个巢';
    }
    if (action === 'palm') {
      return '棕榈叶被海风吹动';
    }
    if (action === 'crab') {
      return '螃蟹横着跑开了';
    }
    return '海崖观测站';
  }
  function update(dt, weather, values) {
    time += dt;
    const wind = values?.wind ?? 0.4;
    const rain = weather === 'rain' || weather === 'storm';
    const windWeather = weather === 'wind' || weather === 'storm';
    const breeze = windWeather ? 1 : 0.16;
    sway.forEach(({ object, phase }) => {
      object.rotation.z = Math.sin(time * 1.4 + phase) * 0.03 * (0.3 + breeze);
    });
    snowTerrain.visible = weather === 'snow';
    snowAccents.forEach((accent) => { accent.visible = weather === 'snow'; });
    pool.material.opacity = rain ? 0.86 : 0.78;
    poolRings.forEach((ring, i) => {
      const pulse = 0.9 + Math.sin(time * (rain ? 2.3 : 1.2) + i * 1.7) * 0.15;
      ring.scale.setScalar(pulse);
      ring.material.opacity = (rain ? 0.34 : 0.2) * (0.8 + Math.sin(time * 1.5 + i) * 0.2);
    });
    beam.rotation.y += dt * (0.25 + wind * 0.15);
    lighthouseAnemo.rotation.y += dt * (0.2 + wind * 2.6);
    seaWaves.forEach(({ mesh, phase }, i) => {
      const pulse = 1 + Math.sin(time * 0.7 + phase) * 0.015;
      mesh.scale.setScalar(pulse);
      mesh.material.opacity = 0.08 + Math.sin(time * 0.8 + i) * 0.035;
    });
    crabs.forEach((crab, i) => {
      const phase = crab.userData.phase;
      const walk = Math.sin(time * 0.9 + phase);
      const hide = weather === 'storm' || weather === 'rain';
      crab.visible = !hide;
      if (hide) return;
      crab.position.x = crab.userData.baseX + walk * 0.12;
      crab.position.z = crab.userData.baseZ + Math.sin(time * 0.55 + phase) * 0.08;
      crab.rotation.y = walk * 0.3;
      crab.position.y = heightAt(crab.position.x, crab.position.z) + Math.abs(Math.sin(time * 4 + phase)) * 0.003;
    });
    boat.position.y = seaLevel + 0.12 + Math.sin(time * 1.2) * 0.035;
    boat.rotation.z = Math.sin(time * 0.9) * 0.04;
    buoy.position.y = seaLevel + 0.08 + Math.sin(time * 1.5) * 0.045;
    buoy.rotation.z = Math.sin(time * 1.1) * 0.12;
    lanternLight.intensity = 0.85 + Math.sin(time * 2.5) * 0.08;
    cottageLight.intensity = cottageOn ? (0.56 + Math.sin(time * 2.2) * 0.05) : 0;
    smoke.children.forEach((puff) => {
      puff.position.y += dt * 0.06;
      puff.position.x = 0.32 + Math.sin(time * 0.6 + puff.userData.baseY) * 0.04;
      if (puff.position.y > 1.7) puff.position.y = puff.userData.baseY;
      puff.material.opacity = 0.08 + (1.7 - puff.position.y) * 0.06;
    });
    windGroup.visible = windWeather;
    windMat.opacity = windWeather ? 0.2 + wind * 0.24 : 0;
    windLines.forEach((line) => {
      line.position.x += dt * (0.7 + wind * 2.1) * line.userData.speed;
      if (line.position.x > 2.7) line.position.x = -2.7;
    });
    flyingGulls.forEach((gull, i) => {
      const a = time * (0.22 + i * 0.04) + gull.userData.phase;
      const radius = 2.0 + i * 0.28;
      const x = Math.cos(a) * radius + Math.sin(a * 2.4) * 0.18;
      const z = Math.sin(a) * 1.3 + Math.cos(a * 1.7) * 0.12;
      const dx = -Math.sin(a) * radius + Math.cos(a * 2.4) * 0.432;
      const dz = Math.cos(a) * 1.3 - Math.sin(a * 1.7) * 0.204;
      gull.position.set(x, 2.25 + Math.sin(a * 2.2) * 0.18, z);
      gullBank += (((-Math.sin(a * 2.2) * 0.16) - gullBank) * Math.min(1, dt * 3));
      gull.rotation.set(-Math.cos(a * 2.2) * 0.06, Math.atan2(dx, dz), gullBank);
      gull.visible = weather !== 'storm';
      const w = gull.userData.wings;
      const flap = Math.sin(time * 4.8 + i * 1.7) * 0.5;
      if (w) { w.wingL.rotation.z = 0.12 + flap; w.wingR.rotation.z = -0.12 - flap; }
    });
    perchedGull.rotation.y = -0.7 + Math.sin(time * 0.5) * 0.08;
    perchedGull.position.y = heightAt(lx, lz) + 1.98 + Math.sin(time * 1.4) * 0.004;
  }

  stack.traverse((o) => { if (!o.userData.canopyAction) o.userData.canopyAction = 'stack'; });
  return { group, update, interact, snowCaps: snowTerrain, windGroup, gulls: flyingGulls, groundHeightAt: heightAt, seaLevel };
}
