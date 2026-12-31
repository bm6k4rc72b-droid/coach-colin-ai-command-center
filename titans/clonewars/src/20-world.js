// Geonosis desert: red-orange ground, mesas, canyon walls, rock cover, the droid tower and the hack terminal.
const ROCKS = [], TOWER = { pieces: [], down: false, hp: 1 }, TERM = { pos: V3(-26, 0, 34), used: false, prog: 0 };
function H(x, z) {
  const dune = fbm(x * .035, z * .035, 4) * 2.4 + fbm(x * .11, z * .11, 3) * .55;
  const canyon = Math.max(0, Math.abs(x) - 38) * .42;
  const mesa = Math.max(0, fbm(x * .012 + 4, z * .012, 3) - .62) * 28;
  return dune + canyon * canyon * .08 + mesa;
}
function sandTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const n = fbm(x * .07, y * .07, 4), i = (y * 256 + x) * 4;
    img.data[i] = 168 + n * 50; img.data[i + 1] = 92 + n * 28; img.data[i + 2] = 48 + n * 16; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(28, 28); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function buildWorld() {
  const geo = new THREE.PlaneGeometry(420, 420, 140, 140); geo.rotateX(-PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i) + 10));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: sandTex(), roughness: .94, metalness: .02, color: 0xd08958 }));
  ground.receiveShadow = true; scene.add(ground);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8d4e32, roughness: .9, metalness: .04 });
  const placeRock = (x, z, sx, sy, sz, ry = 0) => {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
    m.scale.set(sx, sy, sz); m.position.set(x, H(x, z) + sy * .45, z); m.rotation.set(rnd(-.2, .2), ry, rnd(-.15, .15));
    m.castShadow = m.receiveShadow = true; scene.add(m); ROCKS.push({ x, z, r: Math.max(sx, sz) * .85, m });
  };
  // Cover the squad starts behind. Droids stay past the ridge until the player moves or fires.
  [[-6, -18, 3.4, 1.8, 2.6], [5, -16, 2.8, 1.6, 3.2], [-14, -8, 2.2, 1.4, 2.4], [16, -6, 3.1, 2.0, 2.2], [-22, 8, 4.2, 2.6, 3.4], [24, 12, 3.6, 2.2, 4.0], [-8, 18, 2.4, 1.5, 2.8], [10, 22, 2.8, 1.7, 2.4], [-30, 28, 5, 3.2, 4], [32, 30, 4.4, 2.8, 3.6]].forEach((r, i) => placeRock(...r, i));
  for (let i = 0; i < 18; i++) placeRock(rnd(-70, 70), rnd(-40, 80), rnd(2, 6), rnd(1.4, 4), rnd(2, 5), rnd(0, 6));
  // Distant mesas
  const mesaMat = new THREE.MeshStandardMaterial({ color: 0xa85a38, roughness: .92 });
  [[-90, 70, 18, 22], [96, 40, 16, 26], [-70, -50, 14, 18], [80, -30, 20, 16], [0, 120, 28, 24]].forEach(([x, z, r, h]) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r * .72, r, h, 7), mesaMat);
    m.position.set(x, H(x, z) + h * .42, z); m.castShadow = m.receiveShadow = true; scene.add(m);
  });
  buildTower(); buildTerminal(); buildSkyDome();
}
function buildSkyDome() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {},
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 v; void main(){ float h = clamp(v.y / 700. * .5 + .5, 0., 1.); vec3 c = mix(vec3(.78,.42,.22), vec3(.95,.72,.46), pow(h, .7)); gl_FragColor = vec4(c, 1.); }'
  }));
  scene.add(m);
}
function buildTower() {
  const base = V3(2, 0, 52); TOWER.pos = base; TOWER.pieces = [];
  const mat = new THREE.MeshStandardMaterial({ color: 0x6d6258, roughness: .55, metalness: .45 });
  const glow = new THREE.MeshStandardMaterial({ color: 0xff6a28, emissive: 0xff4a12, emissiveIntensity: 1.6, roughness: .4 });
  for (let i = 0; i < 8; i++) {
    const h = 2.4, y = H(base.x, base.z) + 1.2 + i * h;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(3.4 - i * .18, 3.7 - i * .16, h, 8), i === 6 ? glow : mat);
    m.position.set(base.x, y, base.z); m.castShadow = m.receiveShadow = true; scene.add(m);
    TOWER.pieces.push({ m, y, live: true });
  }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), glow); dish.position.set(base.x, H(base.x, base.z) + 21, base.z); scene.add(dish); TOWER.dish = dish;
  const lamp = new THREE.PointLight(0xff6a30, 8, 28, 1.6); lamp.position.copy(dish.position); scene.add(lamp); TOWER.lamp = lamp;
}
function buildTerminal() {
  const p = TERM.pos; p.y = H(p.x, p.z);
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, .7), new THREE.MeshStandardMaterial({ color: 0x3a4448, metalness: .5, roughness: .4 }));
  box.position.set(p.x, p.y + .8, p.z); box.castShadow = true; scene.add(box); TERM.mesh = box;
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(.9, .55), new THREE.MeshStandardMaterial({ color: 0x12343a, emissive: 0x1ad0c8, emissiveIntensity: 1.4 }));
  scr.position.set(p.x, p.y + 1.05, p.z + .36); scene.add(scr); TERM.scr = scr;
}
function blocked(x, z) { return ROCKS.some(r => hypot(x - r.x, z - r.z) < r.r); }
function groundY(x, z) { return H(x, z); }
