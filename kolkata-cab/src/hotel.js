import * as THREE from 'three';
import { loadGLTF } from './gltfCache.js';
import { HOTEL_X, HOTEL_Z } from './roadLayout.js';
import { normalizeTreeModel } from './trees.js';

const MODEL_URL = './models/hotel.glb';
const TARGET_LENGTH_Z = 30;

function makeHotelSignTexture(title = 'Hotel Maehan', subtitle = '') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#050e1c';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.save();
  ctx.shadowColor = '#0ea5e9';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mainY = subtitle ? 104 : 118;
  ctx.font = subtitle ? 'bold 74px Georgia, "Times New Roman", serif' : 'italic 700 108px Georgia, "Times New Roman", serif';

  ctx.save();
  ctx.shadowColor = '#0284c7';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(title, 512, mainY);
  ctx.restore();

  ctx.save();
  ctx.shadowColor = '#7dd3fc';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText(title, 512, mainY);
  ctx.restore();

  if (subtitle) {
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 32px Manrope, sans-serif';
    ctx.fillText(subtitle, 512, 192);
  } else {
    ctx.save();
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(220, 190);
    ctx.quadraticCurveTo(512, 204, 804, 190);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCurvedRoadRibbon(points, halfWidth, y, mat) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = 36;
  const positions = [];
  const indices = [];
  const sampled = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const pt = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const len = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / len;
    const nz = tan.x / len;
    sampled.push({
      l: [pt.x - nx * halfWidth, y, pt.z - nz * halfWidth],
      r: [pt.x + nx * halfWidth, y, pt.z + nz * halfWidth],
      c: [pt.x, y + 0.008, pt.z],
    });
  }

  for (let i = 0; i < sampled.length - 1; i++) {
    const a = sampled[i];
    const b = sampled[i + 1];
    const base = positions.length / 3;
    positions.push(...a.l, ...a.r, ...b.r, ...b.l);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return { mesh, curve };
}

function normalizeHotel(srcScene) {
  const wrapper = new THREE.Group();
  const root = srcScene.clone(true);
  wrapper.add(root);

  const remove = [];
  root.traverse((obj) => {
    if (obj.isLight || obj.isCamera) remove.push(obj);
  });
  for (const obj of remove) obj.parent?.remove(obj);

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(wrapper);
  const size = new THREE.Vector3();
  box.getSize(size);

  if (size.x > size.z) {
    root.rotation.y = -Math.PI / 2;
    wrapper.updateMatrixWorld(true);
    box.setFromObject(wrapper);
    box.getSize(size);
  }

  const scale = TARGET_LENGTH_Z / (size.z > 0.1 ? size.z : 1);
  root.scale.multiplyScalar(scale);

  wrapper.updateMatrixWorld(true);
  const scaled = new THREE.Box3().setFromObject(wrapper);
  const center = new THREE.Vector3();
  scaled.getCenter(center);

  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= scaled.min.y;

  // Compute bounds ONLY of the main building structure (ignoring any wide ground plane)
  wrapper.updateMatrixWorld(true);
  const buildingBox = new THREE.Box3();
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const upgraded = mats.map((orig) => {
      if (!orig) return orig;
      const mat = orig.clone();
      if ('envMapIntensity' in mat) mat.envMapIntensity = 1.1;
      return mat;
    });
    obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];

    const n = (obj.name || '').toLowerCase();
    if (!n.includes('plane')) {
      buildingBox.expandByObject(obj);
    }
  });

  if (buildingBox.isEmpty()) buildingBox.copy(scaled);
  return { wrapper, buildingBox };
}

export function createHotelLandmark(scene) {
  const group = new THREE.Group();
  group.position.set(HOTEL_X, 0, HOTEL_Z);
  scene.add(group);

  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.88, metalness: 0.08, side: THREE.DoubleSide });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.68, metalness: 0.08 });
  const darkWindowMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.18,
    metalness: 0.65,
    emissive: 0xffd28a,
    emissiveIntensity: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  // Paved hotel plaza & extended parking apron behind the hotel
  const forecourt = new THREE.Mesh(new THREE.PlaneGeometry(46, 36), asphaltMat);
  forecourt.rotation.x = -Math.PI / 2;
  forecourt.position.set(14, 0.014, 0);
  forecourt.receiveShadow = true;
  group.add(forecourt);

  // Extended Rear Hotel Wing & Atrium (Tall 6.5m Ground-Floor Lobby + Upper Floors y = 6.5..12.2m)
  const rearWing = new THREE.Group();
  const wingH = 12.2;
  const lobbyH = 6.5;
  // Upper floors above the open lobby
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(15.5, wingH - lobbyH, 22), sandstoneMat);
  upperBody.position.set(10.5, lobbyH + (wingH - lobbyH) * 0.5, -2.5);
  upperBody.receiveShadow = true;
  rearWing.add(upperBody);

  // Horizontal window bands on upper floors only (leaving ground floor open to walk through!)
  for (let wy = 7.4; wy <= 11.4; wy += 1.65) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(15.7, 0.72, 22.2), darkWindowMat);
    band.position.set(10.5, wy, -2.5);
    rearWing.add(band);
  }

  // Ground-floor structural columns & glass enclosure (with open entrance at z = -5.5..+0.5)
  for (const cx of [3.1, 17.9]) {
    for (const cz of [-13.0, -6.2, 1.2, 7.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, lobbyH, 0.55), sandstoneMat);
      col.position.set(cx, lobbyH * 0.5, cz);
      rearWing.add(col);
    }
  }
  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x93c5fd,
    roughness: 0.08,
    metalness: 0.1,
    transmission: 0.55,
    transparent: true,
    opacity: 0.42,
  });
  // East ground-floor glass flanking the centered entrance (z = -2.5)
  const eastGlassNorth = new THREE.Mesh(new THREE.BoxGeometry(0.14, lobbyH, 7.6), clearGlassMat);
  eastGlassNorth.position.set(18.2, lobbyH * 0.5, -9.6);
  const eastGlassSouth = new THREE.Mesh(new THREE.BoxGeometry(0.14, lobbyH, 7.6), clearGlassMat);
  eastGlassSouth.position.set(18.2, lobbyH * 0.5, 4.6);
  rearWing.add(eastGlassNorth, eastGlassSouth);
  // North & South ground-floor glass walls
  for (const wallZ of [-13.4, 8.4]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(15.2, lobbyH, 0.14), clearGlassMat);
    sideGlass.position.set(10.5, lobbyH * 0.5, wallZ);
    rearWing.add(sideGlass);
  }

  // Polished marble lobby floor
  const marbleFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(15.4, 21.8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.12 })
  );
  marbleFloor.rotation.x = -Math.PI / 2;
  marbleFloor.position.set(10.5, 0.032, -2.5);
  marbleFloor.receiveShadow = true;
  rearWing.add(marbleFloor);

  // Rooftop penthouse lounge on top of rear wing
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(10, 2.4, 14), trimMat);
  penthouse.position.set(10.5, wingH + 1.2, -2.5);
  rearWing.add(penthouse);

  // Grand Porte-Cochère / Lobby Entrance Canopy centered at z = -2.5 (aligned with Bay 4)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.45, 9.6), trimMat);
  canopy.position.set(18.5, 5.2, -2.5);
  rearWing.add(canopy);
  for (const pz of [-6.8, 1.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 5.2, 12), sandstoneMat);
    col.position.set(21.6, 2.6, pz);
    rearWing.add(col);
  }

  // Automatic Glass Sliding Gate shifted right to local x = 18.25, z = -2.5 (aligned with Bay 4 & Lobby)
  const gateFrameGroup = new THREE.Group();
  gateFrameGroup.position.set(18.25, 0, -2.5);
  for (const fz of [-2.8, 2.8]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.4, 0.24), trimMat);
    jamb.position.set(0, 2.2, fz);
    gateFrameGroup.add(jamb);
  }
  const transom = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 6.0), trimMat);
  transom.position.set(0, 4.45, 0);
  gateFrameGroup.add(transom);

  const glassDoorL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.2, 2.65), clearGlassMat);
  glassDoorL.position.set(0, 2.1, -1.32);
  const glassDoorR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.2, 2.65), clearGlassMat);
  glassDoorR.position.set(0, 2.1, 1.32);
  gateFrameGroup.add(glassDoorL, glassDoorR);
  rearWing.add(gateFrameGroup);

  // Load & place optimized lobby.glb interior at true 1:1 human scale (6.2m ceiling)
  const lobbyInteriorLight = new THREE.PointLight(0xffe6ba, 18, 32, 1.3);
  lobbyInteriorLight.position.set(10.5, 5.4, -2.5);
  rearWing.add(lobbyInteriorLight);

  loadGLTF('./models/lobby.glb', { priority: 'normal' })
    .then((gltf) => {
      const lobby = gltf.scene.clone(true);
      const wrap = new THREE.Group();
      wrap.add(lobby);
      // Orient the lobby entrance/revolving door side toward East (+X) facing the glass gate
      lobby.rotation.y = Math.PI / 2;
      wrap.updateMatrixWorld(true);

      const b = new THREE.Box3().setFromObject(wrap);
      const s = new THREE.Vector3();
      b.getSize(s);
      const scaleX = 14.8 / Math.max(0.1, s.x);
      const scaleY = 6.2 / Math.max(0.1, s.y);
      const scaleZ = 20.4 / Math.max(0.1, s.z);
      const scale = Math.min(scaleX, scaleY, scaleZ);
      lobby.scale.multiplyScalar(scale);

      wrap.updateMatrixWorld(true);
      const sb = new THREE.Box3().setFromObject(wrap);
      const c = new THREE.Vector3();
      sb.getCenter(c);
      lobby.position.x -= c.x - 10.5;
      lobby.position.z -= c.z + 2.5;
      lobby.position.y -= sb.min.y - 0.04;

      lobby.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = false;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          if ('envMapIntensity' in mat) mat.envMapIntensity = 1.25;
          for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
            const tex = mat[k];
            if (tex) {
              tex.anisotropy = 16;
              tex.minFilter = THREE.LinearMipmapLinearFilter;
              tex.magFilter = THREE.LinearFilter;
              tex.needsUpdate = true;
            }
          }
        }
      });
      rearWing.add(wrap);
    })
    .catch((err) => console.warn('[hotel.js] Failed to load lobby.glb:', err));

  group.add(rearWing);

  // Curved Side Road from z = -240 cross street (local z = +20, x = -10..0) -> Gate -> Parking Area
  const drivewayPoints = [
    new THREE.Vector3(-10, 0, 20),
    new THREE.Vector3(4, 0, 19.2),
    new THREE.Vector3(16, 0, 15.5),
    new THREE.Vector3(23, 0, 7.5),
    new THREE.Vector3(25.5, 0, -4.0),
    new THREE.Vector3(25.5, 0, -13.5),
  ];
  const { mesh: drivewayMesh, curve: driveCurve } = buildCurvedRoadRibbon(drivewayPoints, 4.6, 0.022, asphaltMat);
  group.add(drivewayMesh);

  // Metal Fence along the outer/lawn side of the curved driveway (toward Victoria Memorial)
  const fenceMetalMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.35, metalness: 0.82 });
  const fenceSamples = [];
  const fenceSegs = 48;
  for (let i = 0; i <= fenceSegs; i++) {
    const t = 0.06 + (0.90 * i) / fenceSegs;
    const pt = driveCurve.getPoint(t);
    const tan = driveCurve.getTangent(t);
    const len = Math.hypot(tan.x, tan.z) || 1;
    const nx = -tan.z / len;
    const nz = tan.x / len;
    fenceSamples.push(new THREE.Vector3(pt.x + nx * 5.15, 0, pt.z + nz * 5.15));
  }
  const fenceCurve = new THREE.CatmullRomCurve3(fenceSamples);
  const fenceLen = fenceCurve.getLength();
  const picketCount = Math.floor(fenceLen / 0.28);
  const postCount = Math.floor(fenceLen / 3.2) + 1;

  const picketInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 1.18, 0.04), fenceMetalMat, picketCount);
  const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 1.42, 0.11), fenceMetalMat, postCount);
  const railGeo = new THREE.BoxGeometry(0.05, 0.055, 0.34);
  const railTopInst = new THREE.InstancedMesh(railGeo, fenceMetalMat, picketCount);
  const railBotInst = new THREE.InstancedMesh(railGeo, fenceMetalMat, picketCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < picketCount; i++) {
    const u = (i + 0.5) / picketCount;
    const p = fenceCurve.getPointAt(u);
    const tan = fenceCurve.getTangentAt(u);
    const yaw = Math.atan2(tan.x, tan.z);
    dummy.position.set(p.x, 0.72, p.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.updateMatrix();
    picketInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 1.22, p.z);
    dummy.updateMatrix();
    railTopInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(p.x, 0.38, p.z);
    dummy.updateMatrix();
    railBotInst.setMatrixAt(i, dummy.matrix);
  }
  for (let i = 0; i < postCount; i++) {
    const u = Math.min(1, i / Math.max(1, postCount - 1));
    const p = fenceCurve.getPointAt(u);
    const tan = fenceCurve.getTangentAt(u);
    dummy.position.set(p.x, 0.71, p.z);
    dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
  }
  picketInst.instanceMatrix.needsUpdate = true;
  postInst.instanceMatrix.needsUpdate = true;
  railTopInst.instanceMatrix.needsUpdate = true;
  railBotInst.instanceMatrix.needsUpdate = true;
  group.add(picketInst, postInst, railTopInst, railBotInst);

  // Centerline dashes along the curved driveway
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const pt = driveCurve.getPoint(t);
    const tan = driveCurve.getTangent(t);
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.8), dashMat);
    dash.rotation.order = 'YXZ';
    dash.rotation.y = Math.atan2(tan.x, tan.z);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(pt.x, 0.03, pt.z);
    group.add(dash);
  }

  // Grand "HOTEL MAEHAN" Entrance Gate across the curved driveway (around t = 0.56)
  const gatePt = driveCurve.getPoint(0.56);
  const gateTan = driveCurve.getTangent(0.56);
  const gateAngle = Math.atan2(gateTan.x, gateTan.z);
  const gateGroup = new THREE.Group();
  gateGroup.position.set(gatePt.x, 0, gatePt.z);
  gateGroup.rotation.y = gateAngle;

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.2, 1.1), sandstoneMat);
    pillar.position.set(side * 5.2, 2.6, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.4), trimMat);
    cap.position.set(side * 5.2, 5.3, 0);
    gateGroup.add(pillar, cap);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.25, 0.9), trimMat);
  archBeam.position.set(0, 5.1, 0);
  gateGroup.add(archBeam);

  const gateSignTex = makeHotelSignTexture('HOTEL MAEHAN', 'GUEST ENTRANCE & PARKING');
  const gateSignMat = new THREE.MeshStandardMaterial({
    map: gateSignTex,
    emissiveMap: gateSignTex,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  for (const faceZ of [-0.47, 0.47]) {
    const gSign = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 1.9), gateSignMat);
    gSign.position.set(0, 5.1, faceZ);
    if (faceZ < 0) gSign.rotation.y = Math.PI;
    gateGroup.add(gSign);
  }
  group.add(gateGroup);

  // Marked Hotel Maehan Parking Area (east of the rear wing: local x = 22..36, z = -15..+2)
  const parkingLot = new THREE.Mesh(new THREE.PlaneGeometry(16, 22), asphaltMat);
  parkingLot.rotation.x = -Math.PI / 2;
  parkingLot.position.set(29, 0.02, -6.5);
  parkingLot.receiveShadow = true;
  group.add(parkingLot);

  const bayLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (let pz = -14; pz <= 0; pz += 3.5) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.14), bayLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(33.5, 0.028, pz);
    group.add(line);
  }
  // Label BAY 1..4 on the parking bays (BAY 4 at local x = 33.4, z = -1.75)
  [-12.25, -8.75, -5.25, -1.75].forEach((bz, idx) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = idx === 3 ? 'rgba(14, 165, 233, 0.28)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = idx === 3 ? '#38bdf8' : '#facc15';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = idx === 3 ? '#e0f2fe' : '#fde047';
    ctx.font = 'bold 48px Manrope, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`BAY ${idx + 1}`, 128, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 2.5),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = Math.PI / 2;
    pad.position.set(33.4, 0.026, bz);
    group.add(pad);
  });
  const backCurb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 24), curbMat);
  backCurb.position.set(36.8, 0.2, -6.5);
  group.add(backCurb);

  // Parked guest cars in Hotel Maehan parking lot
  const parkedSpots = [
    { url: './models/volk_jetta.glb', x: 33.4, z: -12.2, rotY: -Math.PI / 2 },
    { url: './models/volk_jetta.glb', x: 33.4, z: -5.2, rotY: -Math.PI / 2 },
  ];
  parkedSpots.forEach((spot) => {
    loadGLTF(spot.url, { priority: 'low' })
      .then((gltf) => {
        const car = gltf.scene.clone(true);
        const b = new THREE.Box3().setFromObject(car);
        const s = new THREE.Vector3();
        b.getSize(s);
        const len = Math.max(s.x, s.z, 1);
        car.scale.setScalar(4.4 / len);
        car.updateMatrixWorld(true);
        const sb = new THREE.Box3().setFromObject(car);
        car.position.set(spot.x, -sb.min.y, spot.z);
        car.rotation.y = spot.rotY;
        group.add(car);
      })
      .catch(() => {});
  });

  // Warm entrance, parking & rooftop blue sign lighting
  const entranceLight = new THREE.PointLight(0xffdfb0, 14, 38, 1.4);
  entranceLight.position.set(-10, 6.5, 0);
  const lobbyLight = new THREE.PointLight(0xffe0a3, 14, 34, 1.4);
  lobbyLight.position.set(20, 4.5, 4.5);
  const parkingLight = new THREE.PointLight(0xfef3c7, 12, 34, 1.4);
  parkingLight.position.set(30, 7.5, -6);
  const blueSignLight = new THREE.PointLight(0x38bdf8, 14, 30, 1.5);
  blueSignLight.position.set(-4, 15, 0);
  group.add(entranceLight, lobbyLight, parkingLight, blueSignLight);

  // Glowing Blue "Hotel Maehan" Rooftop Sign
  const signTex = makeHotelSignTexture('Hotel Maehan');
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissiveMap: signTex,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 2.6,
    roughness: 0.25,
    metalness: 0.3,
  });

  loadGLTF(MODEL_URL, { priority: 'high' })
    .then((gltf) => {
      const { wrapper, buildingBox } = normalizeHotel(gltf.scene);
      group.add(wrapper);

      const bCenter = new THREE.Vector3();
      buildingBox.getCenter(bCenter);

      // Anchor sign directly ON TOP of the building roof, centered cleanly
      const signGroup = new THREE.Group();
      const signY = buildingBox.max.y + 1.85;

      const signBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 3.2, 14.6),
        trimMat
      );
      signGroup.add(signBack);

      for (const sideX of [-0.24, 0.24]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 3.0), signMat);
        panel.rotation.y = sideX < 0 ? -Math.PI / 2 : Math.PI / 2;
        panel.position.x = sideX;
        signGroup.add(panel);
      }

      // Steel struts connecting sign down onto the building roof
      for (const sz of [-5.0, 0, 5.0]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.0, 0.28), trimMat);
        strut.position.set(0, -1.1, sz);
        signGroup.add(strut);
      }

      signGroup.position.set(bCenter.x, signY, bCenter.z);
      group.add(signGroup);
      blueSignLight.position.set(bCenter.x - 4.5, signY, bCenter.z);
    })
    .catch((err) => console.warn('[hotel.js] Failed to load hotel.glb:', err));

  // Sunrise Tree Grove on the eastern lawn behind Hotel Maehan (for morning sunrise vista)
  const treeUrls = ['./models/tree1.glb', './models/tree4.glb', './models/tree5.glb'];
  const groveCoords = [
    [42, -20, 7.2], [47, -13, 8.4], [44, -5, 6.8], [50, 3, 7.9],
    [43, 11, 7.1], [54, -17, 8.6], [56, -8, 7.5], [53, 8, 8.2],
  ];
  treeUrls.forEach((url, mIdx) => {
    loadGLTF(url, { priority: 'low' })
      .then((gltf) => {
        const tpl = normalizeTreeModel(gltf.scene.clone(true));
        groveCoords.forEach(([tx, tz, th], idx) => {
          if (idx % treeUrls.length !== mIdx) return;
          const t = tpl.clone(true);
          t.scale.setScalar(th);
          t.position.set(tx, 0, tz);
          t.rotation.y = idx * 1.1;
          group.add(t);
        });
      })
      .catch(() => {});
  });

  // Glowing check-in ring at the Glass Gate AND Reception Desk inside lobby
  const checkInMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.35, 28),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE.DoubleSide })
  );
  checkInMarker.rotation.x = -Math.PI / 2;
  checkInMarker.position.set(19.6, 0.04, -2.5);
  checkInMarker.visible = false;
  group.add(checkInMarker);

  const receptionMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.35, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  receptionMarker.rotation.x = -Math.PI / 2;
  receptionMarker.position.set(7.5, 0.05, -2.5);
  receptionMarker.visible = false;
  group.add(receptionMarker);

  let doorOpenT = 0;

  return {
    group,
    setCheckInVisible(visible) {
      checkInMarker.visible = Boolean(visible);
      receptionMarker.visible = Boolean(visible);
    },
    update(dt, playerX, playerZ) {
      const gateDist = Math.hypot(playerX - (HOTEL_X + 18.25), playerZ - (HOTEL_Z - 2.5));
      const targetOpen = gateDist < 6.5 ? 1 : 0;
      doorOpenT += (targetOpen - doorOpenT) * Math.min(1, dt * 6);
      glassDoorL.position.z = -1.32 - doorOpenT * 1.85;
      glassDoorR.position.z = 1.32 + doorOpenT * 1.85;
    },
    setNightMode(isNight) {
      const night = Boolean(isNight);
      entranceLight.intensity = night ? 16 : 2;
      lobbyLight.intensity = night ? 14 : 2;
      lobbyInteriorLight.intensity = night ? 16 : 6;
      parkingLight.intensity = night ? 12 : 2;
      blueSignLight.intensity = night ? 14 : 0;
      signMat.emissiveIntensity = night ? 2.6 : 0.35;
      gateSignMat.emissiveIntensity = night ? 1.8 : 0.3;
      darkWindowMat.emissiveIntensity = night ? 0.35 : 0.05;
    },
  };
}
