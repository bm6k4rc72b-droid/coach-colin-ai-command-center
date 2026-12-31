// Renderer, stadiums, field paint, crowd and broadcast camera.
const canvas = document.querySelector('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.2, 600);
const TEST = /[?&]test/.test(location.search);
const LITE = TEST || /[?&]lite/.test(location.search);

const hemi = new THREE.HemisphereLight(0xd7e6ff, 0x3d4a32, 0.72);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d2, 2.15);
sun.position.set(-38, 62, 24);
sun.castShadow = true;
sun.shadow.mapSize.set(LITE ? 1024 : 2048, LITE ? 1024 : 2048);
sun.shadow.camera.near = 10; sun.shadow.camera.far = 180;
sun.shadow.camera.left = -70; sun.shadow.camera.right = 70; sun.shadow.camera.top = 70; sun.shadow.camera.bottom = -70;
sun.shadow.bias = -0.00025;
scene.add(sun);
const fill = new THREE.DirectionalLight(0x9eb6ff, 0.28);
fill.position.set(30, 18, -40);
scene.add(fill);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (window.G90 && G90.composer) G90.composer.setSize(w, h);
}
addEventListener('resize', resize);

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function paintField(home) {
  return canvasTex(2048, 1024, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = Math.sin(x * 0.17 + y * 0.11) * 8 + Math.sin(x * 0.03) * 6;
      const wear = Math.exp(-Math.pow((x - w * 0.5) / (w * 0.18), 2)) * Math.exp(-Math.pow((y - h * 0.5) / (h * 0.22), 2));
      const i = (y * w + x) * 4;
      img.data[i] = 34 + n * 0.3 + wear * 28;
      img.data[i + 1] = 92 + n + wear * 10;
      img.data[i + 2] = 36 + n * 0.2;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const xOf = z => (z + 60) / 120 * w;
    const yOf = x => (x + 26.666) / 53.333 * h;
    g.fillStyle = home === 'den' ? '#0A3161' : '#8C1D18';
    g.fillRect(xOf(-60), 0, xOf(-50) - xOf(-60), h);
    g.fillRect(xOf(50), 0, xOf(60) - xOf(50), h);
    g.fillStyle = '#f4f1ea';
    g.font = 'bold 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.save(); g.translate(xOf(-55), h / 2); g.rotate(-Math.PI / 2); g.fillText(home === 'den' ? 'BRONCOS' : '49ERS', 0, 0); g.restore();
    g.save(); g.translate(xOf(55), h / 2); g.rotate(Math.PI / 2); g.fillText(home === 'den' ? 'BRONCOS' : '49ERS', 0, 0); g.restore();
    g.strokeStyle = 'rgba(244,241,234,.95)'; g.lineWidth = 4;
    for (let yd = -50; yd <= 50; yd += 5) {
      const x = xOf(yd); g.beginPath(); g.moveTo(x, yOf(-26.6)); g.lineTo(x, yOf(26.6)); g.stroke();
    }
    g.lineWidth = 7;
    g.strokeRect(xOf(-50), yOf(-26.66), xOf(50) - xOf(-50), yOf(26.66) - yOf(-26.66));
    g.fillStyle = 'rgba(244,241,234,.92)'; g.font = 'bold 54px sans-serif';
    for (let yd = -40; yd <= 40; yd += 10) {
      const n = String(50 - Math.abs(yd));
      const x = xOf(yd);
      g.fillText(n, x, yOf(-18)); g.fillText(n, x, yOf(18));
    }
    for (let yd = -49; yd <= 49; yd++) {
      if (yd % 5 === 0) continue;
      const x = xOf(yd);
      g.fillRect(x - 1, yOf(-26.2), 2, 10); g.fillRect(x - 1, yOf(26.2) - 10, 2, 10);
      g.fillRect(x - 1, yOf(-1.1), 2, 8); g.fillRect(x - 1, yOf(1.1) - 8, 2, 8);
    }
    g.fillStyle = home === 'den' ? '#FB4F14' : '#AA0000';
    g.beginPath(); g.ellipse(xOf(0), h / 2, 46, 28, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f4f1ea'; g.font = 'bold 28px sans-serif'; g.fillText(home === 'den' ? 'DEN' : 'SF', xOf(0), h / 2);
  });
}

function seatTexture(a, b) {
  return canvasTex(64, 64, (g, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      g.fillStyle = ((x >> 3) + (y >> 3)) % 2 ? a : b;
      g.fillRect(x, y, 1, 1);
    }
  });
}

const world = new THREE.Group(); scene.add(world);
let crowdMesh = null, crowdN = 0, crowdPhase = null;

function clearWorld() {
  while (world.children.length) {
    const o = world.children.pop();
    o.traverse?.(m => { if (m.geometry) m.geometry.dispose(); });
  }
  crowdMesh = null;
}

function addBowl(stadium) {
  const mile = stadium === 'den';
  scene.background = new THREE.Color(mile ? 0x8eb7e6 : 0x9eb4c8);
  scene.fog = new THREE.Fog(mile ? 0xb9d0ea : 0xb7c6d2, 90, 280);
  hemi.color.set(mile ? 0xe7f2ff : 0xd5e2ee);
  sun.intensity = mile ? 2.45 : 1.85;
  renderer.toneMappingExposure = mile ? 1.12 : 0.98;

  const turf = new THREE.Mesh(
    new THREE.PlaneGeometry(120 * YD + 8, FIELD_W + 10),
    new THREE.MeshStandardMaterial({ map: paintField(stadium), roughness: 0.92, metalness: 0.0 })
  );
  turf.rotation.x = -Math.PI / 2; turf.receiveShadow = true; world.add(turf);

  const track = new THREE.Mesh(
    new THREE.RingGeometry(mile ? 62 : 58, mile ? 78 : 72, 64),
    new THREE.MeshStandardMaterial({ color: mile ? 0xb85a32 : 0x6d6258, roughness: 0.95 })
  );
  track.rotation.x = -Math.PI / 2; track.position.y = -0.02; world.add(track);

  const seatA = mile ? '#E36A1A' : '#8E1B1B';
  const seatB = mile ? '#1E4E8C' : '#C4B48A';
  const seatMat = new THREE.MeshStandardMaterial({ map: seatTexture(seatA, seatB), roughness: 0.78 });
  for (let ring = 0; ring < 3; ring++) {
    const r0 = 64 + ring * 7, h0 = 2 + ring * 5.5;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(r0 + 6, r0, 5.2, 48, 1, true), seatMat);
    bowl.position.y = h0 + 2.4; world.add(bowl);
  }
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(86, 88, 16, 40, 1, true),
    new THREE.MeshStandardMaterial({ color: mile ? 0xcfc6b8 : 0xb7b1a6, roughness: 0.9, side: THREE.BackSide })
  );
  wall.position.y = 10; world.add(wall);

  // light towers
  for (const [x, z] of [[-70, -48], [70, -48], [-70, 48], [70, 48]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 28, 8), new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.6, roughness: 0.4 }));
    pole.position.set(x, 14, z); world.add(pole);
    const lamp = new THREE.PointLight(0xfff4dd, mile ? 40 : 70, 140, 1.6);
    lamp.position.set(x, 28, z); world.add(lamp);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 1.2), new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe7b0, emissiveIntensity: 2.2 }));
    bulb.position.set(x, 28, z); world.add(bulb);
  }

  if (!mile) {
    const bay = new THREE.Mesh(new THREE.CircleGeometry(220, 24), new THREE.MeshStandardMaterial({ color: 0x6f8ea3, roughness: 0.4 }));
    bay.rotation.x = -Math.PI / 2; bay.position.set(0, -1.2, -160); world.add(bay);
  } else {
    const mtn = new THREE.Mesh(new THREE.ConeGeometry(70, 36, 5), new THREE.MeshStandardMaterial({ color: 0x6d7c8c, roughness: 1 }));
    mtn.position.set(-40, 8, -150); world.add(mtn);
    const mtn2 = mtn.clone(); mtn2.position.set(50, 4, -170); mtn2.scale.set(1.3, 0.8, 1); world.add(mtn2);
  }

  buildCrowd(mile);
}

function buildCrowd(mile) {
  crowdN = LITE ? 900 : 2800;
  const geo = new THREE.BoxGeometry(0.7, 1.05, 0.46);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  crowdMesh = new THREE.InstancedMesh(geo, mat, crowdN);
  crowdMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  crowdPhase = new Float32Array(crowdN);
  for (let i = 0; i < crowdN; i++) {
    const ring = 66 + (i % 17) * 0.85;
    const a = (i / crowdN) * Math.PI * 2 + (i % 5) * 0.01;
    const y = 3.2 + (i % 17) * 0.55;
    dummy.position.set(Math.cos(a) * ring, y, Math.sin(a) * ring * 0.78);
    dummy.rotation.y = -a + Math.PI / 2;
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(i, dummy.matrix);
    const homeFan = (i % 3) !== 0;
    if (mile) col.set(homeFan ? (i % 2 ? '#FB4F14' : '#0A3161') : '#d9d3c7');
    else col.set(homeFan ? (i % 2 ? '#AA0000' : '#C5A572') : '#d5d0c6');
    crowdMesh.setColorAt(i, col);
    crowdPhase[i] = Math.random() * Math.PI * 2;
  }
  crowdMesh.instanceColor.needsUpdate = true;
  world.add(crowdMesh);
}

function tickCrowd(t, hype) {
  if (!crowdMesh) return;
  const dummy = new THREE.Object3D();
  const amp = 0.04 + hype * 0.16;
  for (let i = 0; i < crowdN; i += LITE ? 2 : 1) {
    crowdMesh.getMatrixAt(i, dummy.matrix);
    dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
    const base = 3.2 + (i % 17) * 0.55;
    dummy.position.y = base + Math.sin(t * (2.2 + hype * 3) + crowdPhase[i]) * amp;
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(i, dummy.matrix);
  }
  crowdMesh.instanceMatrix.needsUpdate = true;
}

const cam = { mode: 'broadcast', shake: 0, tx: 0, tz: 0, hold: 0 };
function updateCamera(dt, focus) {
  if (cam.hold) return;
  const fx = focus ? focus.x : 0, fz = focus ? focus.z : 0;
  cam.tx += (fx - cam.tx) * Math.min(1, dt * 3.2);
  cam.tz += (fz - cam.tz) * Math.min(1, dt * 2.4);
  let px, py, pz, lx, ly, lz;
  if (cam.mode === 'hit') {
    px = cam.tx + 6; py = 2.4; pz = cam.tz - 7; lx = cam.tx; ly = 1.1; lz = cam.tz;
  } else if (cam.mode === 'endzone') {
    px = cam.tx; py = 8; pz = cam.tz - 18; lx = cam.tx; ly = 1; lz = cam.tz + 6;
  } else {
    px = cam.tx + 14; py = 11; pz = cam.tz - 16; lx = cam.tx; ly = 1.1; lz = cam.tz + 3;
  }
  if (cam.shake > 0) {
    px += (Math.random() - 0.5) * cam.shake; py += (Math.random() - 0.5) * cam.shake * 0.4;
    cam.shake = Math.max(0, cam.shake - dt * 1.8);
  }
  camera.position.lerp(new THREE.Vector3(px, py, pz), Math.min(1, dt * 4));
  camera.lookAt(lx, ly, lz);
}
