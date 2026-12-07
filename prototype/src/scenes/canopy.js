import * as THREE from 'three';

const C = {
  bark: '#7c6048',
  barkDark: '#5d4938',
  moss: '#8fa785',
  mossDark: '#667f6c',
  leaf: '#6f9b82',
  leafLight: '#a9c4a7',
  leafDark: '#4f7767',
  cream: '#eadfc8',
  cream2: '#d8cbb1',
  wood: '#9b7a59',
  woodDark: '#6e543f',
  teal: '#3d7771',
  tealDark: '#244f4c',
  gold: '#d0a45b',
  coral: '#c97866',
  water: '#75a9a0',
  window: '#ffd38a',
  stone: '#7c796b',
  snow: '#e6ebe3',
};

function mat(color, extra = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true,
    ...extra,
  });
}
function mesh(geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const m = new THREE.Mesh(geometry, material);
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
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(r2, r1, dir.length(), 7),
    mat(color)
  );
  m.position.copy(start).add(end).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function buildCanopyScene() {
  const group = new THREE.Group();
  group.name = 'canopy-station';
  group.scale.setScalar(0.84);

  // A small floating tree-island: one rock, one huge tree, one warm room.
  const rock = cone(group, 2.1, 1.75, '#6f5d4b', 0, -1.02, 0, 8);
  rock.rotation.x = Math.PI;
  cyl(group, 2.18, 2.26, 0.34, C.mossDark, 0, -0.14, 0, 9);
  cyl(group, 2.02, 2.08, 0.16, C.moss, 0, 0.06, 0, 9);
  // irregular moss plates
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const r = 1.55 + (i % 3) * 0.16;
    const plate = ico(group, 0.42 + (i % 2) * 0.12, i % 2 ? C.moss : C.mossDark, Math.cos(a) * r, 0.12, Math.sin(a) * r, 0);
    plate.scale.y = 0.35;
  }
  // short buttress roots + broken rock underside, not table legs
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const root = branch(group, [Math.cos(a) * 0.8, -0.18, Math.sin(a) * 0.8], [Math.cos(a) * 1.5, -0.82 - (i % 2) * 0.16, Math.sin(a) * 1.5], 0.12, 0.045, C.barkDark);
    root.scale.setScalar(0.9);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    const rocklet = ico(group, 0.19 + (i % 2) * 0.09, '#6e6656', Math.cos(a) * 2.2, -0.55 - (i % 3) * 0.26, Math.sin(a) * 2.0, 0);
    rocklet.scale.y = 0.75;
  }
  // roots that visibly grip the moss top
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.8;
    branch(group, [-0.5 + Math.cos(a) * 0.2, 0.3, -0.05 + Math.sin(a) * 0.2], [-0.5 + Math.cos(a) * 1.15, 0.16, -0.05 + Math.sin(a) * 1.05], 0.09, 0.035, C.barkDark);
  }

  // The great tree.
  const tree = new THREE.Group();
  tree.position.set(-0.04, 0, 0.02);
  tree.scale.setScalar(1.18);
  group.add(tree);
  cyl(tree, 0.36, 0.56, 1.9, C.bark, -0.52, 1.07, -0.05, 7);
  cyl(tree, 0.22, 0.34, 0.5, C.barkDark, -0.52, 2.15, -0.05, 7);
  branch(tree, [-0.52, 1.7, -0.05], [-1.2, 2.65, 0.02], 0.2, 0.07, C.bark);
  branch(tree, [-0.52, 1.7, -0.05], [0.15, 2.75, -0.22], 0.19, 0.06, C.bark);
  branch(tree, [-0.52, 1.45, -0.05], [-1.55, 2.1, 0.45], 0.14, 0.045, C.bark);
  branch(tree, [-0.52, 1.35, -0.05], [0.45, 2.15, 0.35], 0.12, 0.045, C.bark);
  branch(tree, [-0.45, 1.85, -0.05], [0.62, 2.62, 0.12], 0.17, 0.055, C.bark);
  branch(tree, [-0.62, 1.72, -0.08], [-1.35, 2.95, -0.28], 0.14, 0.04, C.bark);
  branch(tree, [-0.3, 2.1, -0.1], [0.52, 3.12, -0.42], 0.11, 0.035, C.bark);
  branch(tree, [-0.6, 0.25, 0], [-1.65, -0.02, -0.55], 0.12, 0.04, C.bark);
  branch(tree, [-0.45, 0.22, 0.08], [0.45, -0.04, -0.7], 0.1, 0.035, C.bark);

  const crown = new THREE.Group();
  tree.add(crown);
  const crowns = [
    [-1.18, 2.95, 0.02, 0.82, C.leaf],
    [-0.12, 3.08, -0.25, 0.92, C.leafLight],
    [-0.75, 3.42, -0.02, 0.66, C.leaf],
    [0.48, 2.92, 0.16, 0.62, C.leafDark],
    [-1.58, 2.62, 0.3, 0.56, C.leaf],
    [0.38, 3.36, -0.05, 0.5, C.leafLight],
    [-1.5, 3.2, -0.25, 0.45, C.leafDark],
    [0.95, 3.22, -0.18, 0.48, C.leaf],
    [-0.25, 3.78, -0.2, 0.48, C.leafLight],
    [0.62, 3.6, 0.22, 0.4, C.leafDark],
    [-1.25, 3.55, 0.22, 0.4, C.leaf],
  ];
  for (const [x, y, z, r, color] of crowns) {
    const c = ico(crown, r, color, x, y, z, 1);
    c.scale.set(1.04, 0.8, 1);
  }
  // leaf clusters on lower branches
  for (const [x, y, z, r] of [[-1.6, 1.88, 0.35, 0.35], [0.45, 1.95, 0.25, 0.3], [-0.9, 2.25, 0.5, 0.3]]) {
    ico(crown, r, C.leafDark, x, y, z, 0);
  }

  // Hanging vines and a few aerial roots make the larger crown feel older.
  const vines = new THREE.Group();
  tree.add(vines);
  const vineLines = [];
  for (const [x, z, len] of [[-1.45, 0.25, 1.1], [-0.95, 0.55, 1.55], [0.55, 0.38, 0.9], [0.12, -0.55, 1.25], [-1.75, -0.1, 0.8]]) {
    const vine = branch(vines, [x, 2.95, z], [x + Math.sin(x) * 0.1, 2.95 - len, z + 0.05], 0.018, 0.008, C.leafDark);
    vineLines.push(vine);
    for (let i = 0; i < 3; i++) {
      ico(vines, 0.025, i % 2 ? C.leaf : C.leafLight, x + Math.sin(x) * 0.1, 2.85 - i * (len / 3), z + 0.05, 0);
    }
  }
  // moss on the trunk
  for (let i = 0; i < 5; i++) {
    const patch = ico(tree, 0.08 + (i % 2) * 0.03, C.mossDark, -0.7 + (i % 3) * 0.13, 0.45 + i * 0.28, 0.2 - (i % 2) * 0.25, 0);
    patch.scale.set(1.1, 0.25, 0.7);
  }

  // vertical bark ridges catch the light and make the trunk less cylindrical
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const ridge = branch(tree, [-0.52 + Math.cos(a) * 0.25, 0.35, -0.05 + Math.sin(a) * 0.25], [-0.52 + Math.cos(a) * 0.34, 1.7, -0.05 + Math.sin(a) * 0.34], 0.02, 0.012, i % 2 ? C.bark : C.barkDark);
    ridge.scale.z = 0.6;
  }
  // a few smaller crown clusters break the big silhouette
  for (const [x, y, z, r, color] of [[-0.9, 3.72, 0.3, 0.3, C.leafLight], [0.85, 3.48, -0.42, 0.28, C.leafDark], [-1.7, 3.0, -0.1, 0.26, C.leaf], [0.0, 3.88, 0.36, 0.24, C.leafLight]]) {
    ico(crown, r, color, x, y, z, 0);
  }
  // stepping stones from the bridge to the house
  for (let i = 0; i < 5; i++) {
    const stone = ico(group, 0.11 + (i % 2) * 0.035, i % 2 ? C.stone : '#8b8a78', -0.05 + i * 0.18, 0.16, 0.62 - i * 0.08, 0);
    stone.scale.set(1.2, 0.18, 0.9);
  }

  // Suspended observatory room, perched on the root shoulder.
  const room = new THREE.Group();
  group.add(room);
  cyl(room, 0.94, 1.0, 0.14, C.woodDark, 0.96, 0.42, 0.22, 8);
  cyl(room, 0.62, 0.68, 0.7, C.cream, 0.96, 0.82, 0.22, 8);
  cyl(room, 0.7, 0.7, 0.09, C.gold, 0.96, 1.2, 0.22, 8);
  const roof = cone(room, 0.82, 0.5, C.teal, 0.96, 1.48, 0.22, 8);
  roof.rotation.y = Math.PI / 8;
  cyl(room, 0.03, 0.03, 0.42, C.gold, 0.96, 1.85, 0.22, 5);
  // weather vane
  box(room, 0.34, 0.025, 0.025, C.gold, 0.96, 2.03, 0.22);
  box(room, 0.025, 0.12, 0.16, C.gold, 0.8, 2.03, 0.22);
  // glowing round window
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.17, 8), new THREE.MeshBasicMaterial({ color: C.window }));
  win.position.set(0.96, 0.88, 0.97);
  room.add(win);
  const winFrame = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.025, 5, 12), mat(C.gold));
  winFrame.position.set(0.96, 0.88, 0.965);
  room.add(winFrame);
  box(room, 0.025, 0.34, 0.025, C.gold, 0.96, 0.88, 0.98);
  box(room, 0.34, 0.025, 0.025, C.gold, 0.96, 0.88, 0.98);
  const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshBasicMaterial({ color: C.window }));
  sideWin.position.set(1.57, 0.86, 0.28);
  sideWin.rotation.y = Math.PI / 2;
  room.add(sideWin);
  const sideFrame = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 5, 12), mat(C.gold));
  sideFrame.position.set(1.585, 0.86, 0.28);
  sideFrame.rotation.y = Math.PI / 2;
  room.add(sideFrame);
  box(room, 0.02, 0.28, 0.02, C.gold, 1.6, 0.86, 0.28);
  box(room, 0.02, 0.02, 0.28, C.gold, 1.6, 0.86, 0.28);
  const winGlow = new THREE.PointLight('#ffc47a', 0.72, 3.4, 2);
  winGlow.position.set(0.96, 0.95, 0.85);
  room.add(winGlow);
  // door + tiny steps
  box(room, 0.24, 0.42, 0.04, C.tealDark, 0.72, 0.65, 0.92);
  box(room, 0.36, 0.1, 0.22, C.cream2, 0.55, 0.22, 0.82);
  box(room, 0.28, 0.08, 0.16, C.cream2, 0.42, 0.12, 0.7);
  // porch lantern, the warm signature of the canopy station
  const porchLantern = new THREE.Group();
  room.add(porchLantern);
  porchLantern.position.set(1.48, 1.15, 1.04);
  cyl(porchLantern, 0.008, 0.008, 0.24, C.gold, 0, 0.12, 0, 4);
  ico(porchLantern, 0.11, C.window, 0, 0, 0, 1);
  const porchGlow = new THREE.PointLight('#ffca7d', 0.85, 3.0, 2);
  porchLantern.add(porchGlow);
  // little railing
  for (let i = 0; i < 4; i++) {
    box(room, 0.035, 0.32, 0.035, C.gold, 0.38 + i * 0.32, 0.72, 1.08);
  }
  box(room, 1.28, 0.035, 0.035, C.gold, 0.86, 0.9, 1.08);
  // timber frame and a proper deck edge
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    box(room, 0.035, 0.66, 0.035, C.woodDark, 0.96 + Math.cos(a) * 0.63, 0.78, 0.22 + Math.sin(a) * 0.63);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.018, 5, 20), mat(C.gold));
  band.position.set(0.96, 1.16, 0.22);
  band.rotation.x = Math.PI / 2;
  room.add(band);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    box(room, 0.18, 0.035, 0.32, i % 2 ? C.wood : C.woodDark, 0.96 + Math.cos(a) * 0.86, 0.37, 0.22 + Math.sin(a) * 0.86).rotation.y = -a;
  }
  // deep eave and gutter
  const eave = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.9, 0.08, 8), mat(C.woodDark));
  eave.position.set(0.96, 1.27, 0.22);
  room.add(eave);
  const gutter = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.035, 5, 16), mat(C.gold));
  gutter.position.set(0.96, 1.3, 0.22);
  gutter.rotation.x = Math.PI / 2;
  room.add(gutter);
  // Roof ribs / shingle divisions
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    branch(room, [0.96, 1.7, 0.22], [0.96 + Math.cos(a) * 0.74, 1.27, 0.22 + Math.sin(a) * 0.74], 0.014, 0.008, C.tealDark);
  }
  // deck braces
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    branch(room, [0.96 + Math.cos(a) * 0.2, 0.32, 0.22 + Math.sin(a) * 0.2], [0.96 + Math.cos(a) * 0.9, 0.9, 0.22 + Math.sin(a) * 0.9], 0.035, 0.018, C.woodDark);
  }
  for (const [x, y, z, r] of [[0.58, 1.38, 0.38, 0.09], [1.26, 1.4, 0.05, 0.07], [1.18, 1.35, 0.62, 0.06]]) {
    ico(room, r, C.mossDark, x, y, z, 0);
  }
  // rain gauge and wall barometer: the house is also an instrument
  cyl(room, 0.055, 0.07, 0.34, C.cream2, 1.55, 0.92, 0.62, 7);
  cyl(room, 0.065, 0.065, 0.03, C.gold, 1.55, 1.1, 0.62, 7);
  box(room, 0.04, 0.2, 0.015, C.tealDark, 1.55, 0.92, 0.74);
  const baro = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), new THREE.MeshBasicMaterial({ color: '#dfe9df' }));
  baro.position.set(0.35, 0.78, 0.86);
  room.add(baro);
  const baroRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 5, 12), mat(C.gold));
  baroRing.position.set(0.35, 0.78, 0.865);
  room.add(baroRing);
  box(room, 0.012, 0.07, 0.01, C.coral, 0.35, 0.8, 0.875).rotation.z = -0.45;
  // a tiny stoop for the cat / a resting place
  box(room, 0.52, 0.06, 0.3, C.wood, 0.38, 1.01, 1.02);

  // Rope bridge from the room to the tree.
  const bridge = new THREE.Group();
  group.add(bridge);
  for (let i = 0; i < 7; i++) {
    const x = -0.02 + i * 0.15;
    box(bridge, 0.1, 0.035, 0.34, i % 2 ? C.wood : C.woodDark, x, 0.63 + Math.sin(i * 0.9) * 0.015, 0.45);
  }
  box(bridge, 1.0, 0.018, 0.018, C.gold, 0.4, 0.83, 0.29);
  box(bridge, 1.0, 0.018, 0.018, C.gold, 0.4, 0.83, 0.61);

  // Hanging lantern under the tree.
  const lantern = new THREE.Group();
  tree.add(lantern);
  const wire = cyl(lantern, 0.008, 0.008, 0.9, C.barkDark, -0.02, 2.22, 0.1, 4);
  wire.rotation.z = 0.04;
  ico(lantern, 0.14, C.gold, -0.02, 1.78, 0.1, 1);
  const lanternGlow = new THREE.PointLight('#ffce84', 1.1, 3.4, 2);
  lanternGlow.position.set(-0.02, 1.78, 0.1);
  lantern.add(lanternGlow);

  // Rain chain: chain links, beads and a small catch basin.
  const rainChain = new THREE.Group();
  tree.add(rainChain);
  const chainDrops = [];
  for (let i = 0; i < 12; i++) {
    const link = new THREE.Mesh(
      new THREE.TorusGeometry(0.028, 0.007, 4, 8),
      mat(C.gold)
    );
    link.position.set(0.28, 2.16 - i * 0.12, 0.42);
    link.rotation.y = i % 2 ? Math.PI / 2 : 0;
    rainChain.add(link);
    if (i % 2 === 0) {
      const drop = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 5, 4),
        new THREE.MeshStandardMaterial({ color: C.water, roughness: 0.15, metalness: 0.15, transparent: true, opacity: 0.85 })
      );
      drop.position.set(0.28, 2.12 - i * 0.12, 0.42);
      drop.userData.baseY = drop.position.y;
      rainChain.add(drop);
      chainDrops.push(drop);
    }
  }
  // catch basin at the bottom of the chain
  cyl(rainChain, 0.15, 0.19, 0.08, C.stone, 0.28, 0.28, 0.42, 8);
  const basinWater = new THREE.Mesh(new THREE.CircleGeometry(0.13, 8), new THREE.MeshBasicMaterial({ color: C.water, transparent: true, opacity: 0.55 }));
  basinWater.rotation.x = -Math.PI / 2;
  basinWater.position.set(0.28, 0.33, 0.42);
  rainChain.add(basinWater);

  // Waterfall: a curved, flowing sheet with a small source stream and mist.  // Waterfall: a curved, flowing sheet with a small source stream and mist.
  const waterfall = new THREE.Group();
  group.add(waterfall);
  const waterfallUniforms = [];
  const waterVertex = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `;
  const waterFragment = `
    uniform float uTime;
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float side = smoothstep(0.0, 0.18, vUv.x) * smoothstep(0.0, 0.18, 1.0 - vUv.x);
      float lines = 0.5 + 0.5 * sin(vUv.x * 42.0 + sin(vUv.y * 7.0 + uTime * 0.5) * 0.65);
      float flow = 0.5 + 0.5 * sin(vUv.y * 34.0 - uTime * 4.4);
      float bands = lines * 0.58 + flow * 0.42;
      float foam = smoothstep(0.82, 1.0, vUv.y) * 0.35 + smoothstep(0.0, 0.14, 1.0 - vUv.y) * 0.14;
      vec3 deep = vec3(0.23, 0.42, 0.44);
      vec3 light = vec3(0.66, 0.84, 0.79);
      vec3 color = mix(deep, light, bands * 0.58 + foam);
      float alpha = uOpacity * side * (0.3 + bands * 0.42 + foam * 0.22);
      gl_FragColor = vec4(color, alpha);
    }
  `;
  function waterSheet(width, height, x, z, phase, opacity, rotationY = -0.22) {
    const geo = new THREE.PlaneGeometry(width, height, 10, 18);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const v = (py + height / 2) / height;
      const taper = 0.68 + v * 0.42;
      pos.setX(i, px * taper + Math.sin(v * 5 + phase) * 0.055);
      pos.setZ(i, Math.sin(v * Math.PI) * 0.2 + Math.cos(v * 7 + phase) * 0.025);
    }
    geo.computeVertexNormals();
    const uniforms = { uTime: { value: 0 }, uOpacity: { value: opacity } };
    waterfallUniforms.push(uniforms);
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sheet = new THREE.Mesh(geo, material);
    sheet.position.set(x, -1.08, z);
    sheet.rotation.y = rotationY;
    waterfall.add(sheet);
    return sheet;
  }
  const coreSheet = waterSheet(0.82, 2.15, -1.88, 1.28, 0.2, 0.62, -0.2);
  coreSheet.material = new THREE.MeshBasicMaterial({ color: '#a7d1c5', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  waterSheet(0.42, 2.05, -2.08, 1.46, 1.8, 0.3, 0.08);
  waterSheet(0.25, 1.9, -1.62, 1.5, 3.1, 0.22, -0.5);

  // source stream on the moss top
  const source = new THREE.Group();
  waterfall.add(source);
  const sourceMat = new THREE.MeshBasicMaterial({ color: '#8fc2b6', transparent: true, opacity: 0.55, depthWrite: false });
  for (let i = 0; i < 4; i++) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.1 + i * 0.045, 0.34), sourceMat);
    strip.rotation.x = -Math.PI / 2;
    strip.rotation.z = -0.45;
    strip.position.set(-1.25 - i * 0.1, 0.11, 0.55 - i * 0.05);
    source.add(strip);
  }
  const wetLip = ico(waterfall, 0.28, '#566b60', -1.98, 0.015, 1.29, 0);
  wetLip.scale.set(1.2, 0.3, 0.95);
  const lipMoss = ico(waterfall, 0.17, C.mossDark, -1.92, 0.105, 1.14, 0);
  lipMoss.scale.set(1, 0.24, 1);
  const lipFoam = new THREE.Group();
  waterfall.add(lipFoam);
  for (let i = 0; i < 4; i++) {
    ico(lipFoam, 0.045 + (i % 2) * 0.025, '#d8eee6', -1.98 + (i - 1.5) * 0.12, 0.045, 1.22 + (i % 2) * 0.1, 0);
  }
  const sourcePool = new THREE.Mesh(new THREE.CircleGeometry(0.22, 7), new THREE.MeshBasicMaterial({ color: '#77afa6', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  sourcePool.rotation.x = -Math.PI / 2;
  sourcePool.position.set(-1.84, 0.105, 1.22);
  waterfall.add(sourcePool);

  // mist and foam at the falling edge
  const mistTexture = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(235,250,243,0.75)');
    grad.addColorStop(0.5, 'rgba(210,238,229,0.24)');
    grad.addColorStop(1, 'rgba(210,238,229,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  })();
  const waterfallMist = new THREE.Group();
  waterfall.add(waterfallMist);
  for (let i = 0; i < 5; i++) {
    const mist = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTexture, transparent: true, opacity: 0.25, depthWrite: false }));
    mist.position.set(-1.82 + (i - 2) * 0.13, -1.98 + (i % 2) * 0.08, 1.3 + (i % 3) * 0.12);
    mist.scale.set(0.8, 0.5, 1);
    waterfallMist.add(mist);
  }
  const foam = new THREE.Group();
  waterfall.add(foam);
  for (let i = 0; i < 5; i++) {
    ico(foam, 0.06 + (i % 2) * 0.025, i % 2 ? '#d8eee5' : '#b5ddd2', -1.9 + (i - 2) * 0.13, -1.98, 1.3 + (i % 2) * 0.13, 0);
  }

  // Moss, ferns, stones, tiny flowers.  // Moss, ferns, stones, tiny flowers.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const r = 1.1 + (i % 3) * 0.28;
    const rock = ico(group, 0.15 + (i % 2) * 0.08, i % 3 ? C.stone : C.mossDark, Math.cos(a) * r, 0.14, Math.sin(a) * r, 0);
    rock.scale.y = 0.6;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.7;
    const x = Math.cos(a) * 1.4;
    const z = Math.sin(a) * 1.4;
    cone(group, 0.12, 0.34, i % 2 ? C.leaf : C.leafLight, x, 0.28, z, 5).rotation.z = 0.35;
    ico(group, 0.035, i % 2 ? C.coral : C.gold, x + 0.05, 0.48, z, 0);
  }

  // Ground cover: clustered grass, flowers, ferns, mushrooms.
  const groundSway = [];
  const flowerSway = [];
  let seed = 11;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  function addGrass(x, z, scale = 1, color = C.leafDark) {
    const tuft = new THREE.Group();
    tuft.position.set(x, 0.14, z);
    for (let i = 0; i < 4; i++) {
      const blade = cone(tuft, 0.016 * scale, 0.16 + rand() * 0.12, color, (rand() - 0.5) * 0.09, 0.08, (rand() - 0.5) * 0.06, 3);
      blade.rotation.z = (rand() - 0.5) * 0.5;
      blade.rotation.x = (rand() - 0.5) * 0.4;
    }
    group.add(tuft);
    groundSway.push({ object: tuft, phase: rand() * Math.PI * 2, amount: 0.8 + rand() * 0.7 });
  }
  function addFlower(x, z, color = '#f4ecd6', scale = 1) {
    const flower = new THREE.Group();
    flower.position.set(x, 0.14, z);
    cyl(flower, 0.006, 0.007, 0.13 * scale, C.leafDark, 0, 0.065, 0, 4);
    // Two small leaves against the stem.
    for (const side of [-1, 1]) {
      const leaf = cone(flower, 0.018 * scale, 0.055 * scale, C.leaf, side * 0.025 * scale, 0.06 * scale, 0, 3);
      leaf.rotation.z = side * 1.1;
      leaf.rotation.x = 0.35;
    }
    // A low-poly flower head with 5-6 real petals instead of a single ball.
    const head = new THREE.Group();
    head.position.y = 0.145 * scale;
    flower.add(head);
    const petalCount = rand() > 0.45 ? 6 : 5;
    const petalRadius = 0.022 * scale;
    const petalGeo = new THREE.SphereGeometry(0.026 * scale, 5, 3);
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * Math.PI * 2 + 0.25;
      const petal = new THREE.Mesh(petalGeo, mat(color));
      petal.position.set(Math.cos(a) * petalRadius, 0.002, Math.sin(a) * petalRadius);
      petal.scale.set(0.78, 0.28, 1.55);
      petal.rotation.y = -a;
      petal.rotation.x = 0.08;
      petal.castShadow = true;
      head.add(petal);
    }
    ico(head, 0.012 * scale, C.gold, 0, 0.008, 0, 1);
    group.add(flower);
    flowerSway.push({ object: flower, phase: rand() * Math.PI * 2, amount: 0.8 + rand() * 0.7 });
  }
  const flowerColors = ['#f4ecd6', '#e9c277', '#d98e7e', '#dfe8d2'];
  for (let i = 0; i < 22; i++) {
    const a = rand() * Math.PI * 2;
    const r = 1.1 + rand() * 0.85;
    addGrass(Math.cos(a) * r, Math.sin(a) * r, 0.75 + rand() * 0.55, i % 3 ? C.leafDark : C.leaf);
  }
  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const r = 1.15 + rand() * 0.75;
    addFlower(Math.cos(a) * r, Math.sin(a) * r, flowerColors[i % flowerColors.length], 0.75 + rand() * 0.5);
  }
  // ferns near the tree shoulder
  for (let i = 0; i < 4; i++) {
    const fern = new THREE.Group();
    const a = (i / 4) * Math.PI * 2 + 0.4;
    fern.position.set(Math.cos(a) * 0.95 - 0.2, 0.16, Math.sin(a) * 0.85);
    for (let j = 0; j < 4; j++) {
      const frond = cone(fern, 0.025, 0.26, C.leafDark, (j - 1.5) * 0.045, 0.12, 0, 3);
      frond.rotation.z = 0.65 + (j % 2) * 0.2;
    }
    group.add(fern);
    groundSway.push({ object: fern, phase: rand() * Math.PI * 2, amount: 0.4 });
  }
  // mushrooms by the roots
  for (let i = 0; i < 4; i++) {
    const mush = new THREE.Group();
    const a = 0.7 + i * 1.2;
    mush.position.set(-0.4 + Math.cos(a) * 0.85, 0.14, -0.05 + Math.sin(a) * 0.8);
    cyl(mush, 0.018, 0.025, 0.09, C.cream, 0, 0.045, 0, 5);
    const cap = ico(mush, 0.055, i % 2 ? C.coral : '#d7a47c', 0, 0.1, 0, 0);
    cap.scale.y = 0.45;
    group.add(mush);
  }

  // A small cat on a dedicated outer perch, so its tail hangs clear of the railing.
  box(room, 0.52, 0.05, 0.38, C.wood, 1.58, 1.0, 1.27);
  box(room, 0.045, 0.42, 0.045, C.woodDark, 1.38, 0.8, 1.1).rotation.z = -0.35;
  const cat = new THREE.Group();
  room.add(cat);
  cat.position.set(1.58, 1.04, 1.27);
  const catCream = '#eadfc8';
  const catShade = '#cdbda2';
  const body = ico(cat, 0.12, catCream, 0, 0.12, 0, 1);
  body.scale.set(0.85, 1.25, 0.72);
  const chest = ico(cat, 0.08, catShade, 0, 0.12, 0.075, 1);
  chest.scale.set(0.8, 1.15, 0.35);
  const head = ico(cat, 0.082, catCream, 0, 0.29, 0.015, 1);
  const earL = cone(cat, 0.038, 0.1, catCream, -0.055, 0.36, 0.005, 4);
  earL.rotation.z = -0.16;
  const earR = cone(cat, 0.038, 0.1, catCream, 0.055, 0.36, 0.005, 4);
  earR.rotation.z = 0.16;
  const earInnerL = cone(cat, 0.018, 0.05, C.coral, -0.055, 0.36, 0.035, 4);
  earInnerL.rotation.z = -0.16;
  const earInnerR = cone(cat, 0.018, 0.05, C.coral, 0.055, 0.36, 0.035, 4);
  earInnerR.rotation.z = 0.16;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.011, 5, 4), new THREE.MeshBasicMaterial({ color: '#2d3935' }));
  eyeL.position.set(-0.031, 0.3, 0.072);
  cat.add(eyeL);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.031;
  cat.add(eyeR);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.012, 5, 4), new THREE.MeshBasicMaterial({ color: C.coral }));
  nose.position.set(0, 0.278, 0.082);
  cat.add(nose);
  // front paws
  ico(cat, 0.028, catCream, -0.05, 0.025, 0.09, 1).scale.set(1, 0.55, 1.3);
  ico(cat, 0.028, catCream, 0.05, 0.025, 0.09, 1).scale.set(1, 0.55, 1.3);
  // haunch + tail as a curved tube
  ico(cat, 0.075, catShade, 0.06, 0.08, -0.035, 1).scale.set(0.8, 1, 1.2);
  let catPulse = 0;
  const tail = new THREE.Group();
  cat.add(tail);
  tail.position.set(0.09, 0.055, 0.03);
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.09, 0.02, 0.04),
    new THREE.Vector3(0.17, 0.1, 0.06),
    new THREE.Vector3(0.21, 0.19, 0.025),
  ]);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 8, 0.021, 5, false), mat(catShade));
  tailMesh.castShadow = true;
  tail.add(tailMesh);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.024, 5, 4), new THREE.MeshBasicMaterial({ color: C.coral }));
  tailTip.position.set(0.21, 0.19, 0.025);
  tail.add(tailTip);

  // Snow caps on the crown (visible only in snow).
  const snowGround = new THREE.Mesh(
    new THREE.CircleGeometry(2.08, 24),
    mat(C.snow, { transparent: true, opacity: 0.92 })
  );
  snowGround.rotation.x = -Math.PI / 2;
  snowGround.position.y = 0.14;
  snowGround.visible = false;
  group.add(snowGround);

  const snowCaps = new THREE.Group();
  crown.add(snowCaps);
  for (const [x, y, z, r] of [[-1.18, 3.17, 0.02, 0.68], [-0.12, 3.33, -0.25, 0.76], [0.48, 3.08, 0.16, 0.46]]) {
    const cap = ico(snowCaps, r, C.snow, x, y, z, 0);
    cap.scale.set(1.02, 0.22, 1.02);
    cap.material = mat(C.snow, { roughness: 0.95 });
  }
  snowCaps.visible = false;

  const leaves = [];
  for (let i = 0; i < 12; i++) {
    const leaf = ico(group, 0.035, i % 2 ? C.leafLight : C.leaf, -1.5 + Math.random() * 3, 0.35 + Math.random() * 1.5, -1.2 + Math.random() * 2.4, 0);
    leaf.userData.phase = Math.random() * Math.PI * 2;
    leaves.push(leaf);
  }

  // Floating ornaments around the island.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const rock = ico(group, 0.2 + (i % 2) * 0.08, '#6f6657', Math.cos(a) * 2.25, 0.65 + (i % 3) * 0.3, Math.sin(a) * 2.0, 0);
    rock.scale.set(1, 0.7, 0.8);
  }

  // Birds: three perched on the tree/roof, three gliding around the crown.
  const birdCream = '#e9dfc9';
  const birdTeal = '#4e7773';
  const birdCoral = '#c97866';
  const perchedBirds = [];
  const flyers = [];
  let birdPulse = 0;

  function makeBird(color, scale = 1) {
    const b = new THREE.Group();
    const body = ico(b, 0.12, color, 0, 0, 0, 1);
    body.scale.set(1.05, 0.72, 1.45);
    const head = ico(b, 0.072, color, 0, 0.07, 0.1, 1);
    const beak = cone(b, 0.028, 0.075, C.coral, 0, 0.07, 0.175, 4);
    beak.rotation.x = Math.PI / 2;
    const tail = cone(b, 0.04, 0.14, color, 0, 0.01, -0.17, 4);
    tail.rotation.x = -Math.PI / 2;
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    const wingGeo = new THREE.BoxGeometry(0.17, 0.012, 0.075);
    const wingMat = mat(color);
    wingL.add(new THREE.Mesh(wingGeo, wingMat));
    wingR.add(new THREE.Mesh(wingGeo, wingMat));
    wingL.position.set(-0.09, 0.02, 0);
    wingR.position.set(0.09, 0.02, 0);
    wingL.children[0].position.x = -0.07;
    wingR.children[0].position.x = 0.07;
    b.add(wingL, wingR);
    b.scale.setScalar(scale);
    b.userData.birdWings = { wingL, wingR, head, tail };
    b.traverse((child) => { child.userData.canopyAction = 'bird'; });
    return b;
  }
  function addPerched(parent, x, y, z, scale, color, rotY = 0) {
    const b = makeBird(color, scale);
    b.position.set(x, y, z);
    b.rotation.y = rotY;
    const wings = b.userData.birdWings;
    wings.wingL.rotation.z = 1.22;
    wings.wingR.rotation.z = -1.22;
    parent.add(b);
    perchedBirds.push({ object: b, baseY: y, baseRotY: rotY, phase: Math.random() * Math.PI * 2 });
    return b;
  }
  addPerched(tree, 0.42, 2.7, 0.14, 0.9, birdTeal, -0.5);
  addPerched(tree, -1.26, 2.45, 0.34, 0.8, birdCream, 0.7);
  addPerched(room, 1.35, 1.78, 0.34, 0.85, birdCoral, -1.2);

  for (let i = 0; i < 3; i++) {
    const b = makeBird(i === 1 ? birdCream : birdTeal, 0.85 + i * 0.12);
    b.userData.flyPhase = Math.random();
    b.userData.flySpeed = 0.055 + i * 0.012;
    group.add(b);
    flyers.push(b);
  }
  const flightCurves = [
    new THREE.CatmullRomCurve3([
      [2.45, 3.15, 0.45], [1.2, 2.9, 2.15], [-1.0, 3.25, 2.55], [-2.7, 3.1, 1.1],
      [-2.2, 2.9, -1.55], [0.1, 3.2, -2.5], [2.0, 3.35, -1.1],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.35),
    new THREE.CatmullRomCurve3([
      [3.1, 2.4, -0.2], [1.6, 2.2, 2.6], [-0.9, 2.4, 3.0], [-3.0, 2.25, 1.0],
      [-2.5, 2.35, -2.1], [0.8, 2.2, -3.0], [2.8, 2.45, -1.4],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.35),
    new THREE.CatmullRomCurve3([
      [3.4, 3.9, 0.7], [1.8, 3.7, 3.3], [-1.1, 3.95, 3.4], [-3.8, 3.8, 1.2],
      [-3.0, 3.7, -2.4], [0.5, 3.9, -3.6], [3.0, 4.0, -1.8],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'catmullrom', 0.35),
  ];

  let lanternOn = true;
  porchLantern.traverse((child) => { child.userData.canopyAction = 'lantern'; });
  cat.traverse((child) => { child.userData.canopyAction = 'cat'; });
  rainChain.traverse((child) => { child.userData.canopyAction = 'rain-chain'; });
  room.traverse((child) => {
    if (child.userData.canopyAction === undefined) child.userData.canopyAction = 'room';
  });

  function interact(action) {
    if (action === 'lantern') {
      lanternOn = !lanternOn;
      porchGlow.intensity = lanternOn ? 0.85 : 0;
      porchLantern.children.forEach((child) => {
        if (child.isMesh) child.visible = lanternOn;
      });
      lanternGlow.intensity = lanternOn ? 1.1 : 0;
      return lanternOn ? '灯亮着' : '灯灭了';
    }
    if (action === 'cat') {
      catPulse = 1;
      return '猫看了你一眼';
    }
    if (action === 'rain-chain') {
      return '雨链在滴水';
    }
    if (action === 'bird') {
      birdPulse = 1;
      return '鸟叫了一声';
    }
    return '观测站';
  }

  let time = 0;
  function update(dt, weather, values) {
    time += dt;
    const wind = values?.wind ?? 0.4;
    const rain = weather === 'rain' || weather === 'storm';
    const snow = weather === 'snow';
    const breeze = weather === 'wind' ? 1 : weather === 'storm' ? 0.7 : 0.16;
    crown.rotation.z = Math.sin(time * 0.45) * 0.018 + Math.sin(time * 1.2) * 0.006 * wind;
    crown.rotation.x = Math.cos(time * 0.33) * 0.008 * (breeze + 0.4);
    tree.rotation.z = Math.sin(time * 0.37) * 0.006 * (breeze + 0.3);
    room.rotation.z = Math.sin(time * 0.3 + 1) * 0.004;
    lantern.rotation.z = Math.sin(time * 0.9) * 0.08;
    lanternGlow.intensity = 0.85 + Math.sin(time * 2.6) * 0.12;
    winGlow.intensity = 0.62 + Math.sin(time * 3.1) * 0.05;
    waterfall.visible = true;
    waterfallUniforms.forEach((uniforms, i) => {
      uniforms.uTime.value = time + i * 0.7;
      uniforms.uOpacity.value = (rain ? 0.55 : 0.3) * (0.85 + (i % 2) * 0.15);
    });
    waterfallMist.children.forEach((mist, i) => {
      mist.material.opacity = (rain ? 0.3 : 0.16) + Math.sin(time * 1.5 + i) * 0.04;
      mist.position.y = -1.98 + Math.sin(time * 0.8 + i) * 0.05;
    });
    rainChain.visible = rain;
    if (rain) {
      chainDrops.forEach((drop, i) => {
        drop.position.y = drop.userData.baseY - ((time * 0.6 + i * 0.08) % 0.55);
        drop.material.opacity = 0.45 + Math.sin(time * 2 + i) * 0.12;
      });
      basinWater.material.opacity = 0.45 + Math.sin(time * 1.7) * 0.08;
    }
    snowCaps.visible = snow;
    snowGround.visible = snow;
    leaves.forEach((leaf) => {
      leaf.rotation.z += dt * (0.3 + breeze * 1.6);
      leaf.position.y += Math.sin(time * 1.8 + leaf.userData.phase) * 0.002;
    });
    const groundBreeze = (weather === 'wind' ? 1 : weather === 'storm' ? 0.7 : 0.16) * (0.6 + wind * 0.8);
    groundSway.forEach(({ object, phase, amount }) => {
      object.rotation.z = Math.sin(time * 1.6 + phase) * 0.035 * groundBreeze * amount;
    });
    flowerSway.forEach(({ object, phase, amount }) => {
      object.rotation.z = Math.sin(time * 1.9 + phase) * 0.05 * groundBreeze * amount;
      object.rotation.x = Math.cos(time * 1.3 + phase) * 0.025 * groundBreeze * amount;
    });
    birdPulse = Math.max(0, birdPulse - dt * 1.2);
    perchedBirds.forEach(({ object, baseY, baseRotY, phase }) => {
      object.position.y = baseY + Math.sin(time * 1.3 + phase) * 0.008 + birdPulse * 0.025;
      object.rotation.y = baseRotY + Math.sin(time * 0.35 + phase) * 0.035;
      const head = object.userData.birdWings.head;
      head.rotation.y = Math.sin(time * 1.1 + phase) * 0.22;
    });
    flyers.forEach((bird, i) => {
      const storm = weather === 'storm';
      const rain = weather === 'rain';
      bird.visible = !storm;
      if (storm) return;
      const curve = flightCurves[i];
      const t = (time * bird.userData.flySpeed + bird.userData.flyPhase) % 1;
      if (!curve || !Number.isFinite(t)) return;
      const pos = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      if (rain) pos.y -= 0.25;
      bird.position.copy(pos);
      bird.rotation.set(0, Math.atan2(tangent.x, tangent.z), -Math.sin(t * Math.PI * 2) * 0.1);
      const wings = bird.userData.birdWings;
      const flap = Math.sin(time * (rain ? 7 : 5) + i * 1.7) * (rain ? 0.3 : 0.55);
      wings.wingL.rotation.z = 0.15 + flap;
      wings.wingR.rotation.z = -0.15 - flap;
    });
    catPulse = Math.max(0, catPulse - dt * 0.8);
    tail.rotation.z = Math.sin(time * 1.2) * (0.22 + catPulse * 0.6);
    cat.position.y = 1.04 + Math.sin(time * 2.2) * 0.004 + catPulse * 0.03;
  }

  return { group, update, interact, snowCaps, snowGround, rainChain, waterfall, cat };
}
