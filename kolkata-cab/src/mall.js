import * as THREE from 'three';
import { loadGLTF } from './gltfCache.js';
import { MALL_X, MALL_Z } from './roadLayout.js';

const MODEL_URL = './models/mall.glb';
const TARGET_LENGTH_Z = 24;

function makeMallSignTexture(title = 'KOLKATA CENTRAL MALL', subtitle = 'SHOPPING · DINING · CINEMA') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.save();
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px Manrope, sans-serif';
  ctx.save();
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#fde68a';
  ctx.fillText(title, 512, 102);
  ctx.restore();

  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 30px Manrope, sans-serif';
  ctx.fillText(subtitle, 512, 184);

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

function normalizeMall(srcScene) {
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

  // Align longest horizontal side along Z (parallel to main road), golden front facing West (-X)
  if (size.x > size.z) {
    root.rotation.y = Math.PI / 2;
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

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    obj.receiveShadow = true;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const upgraded = mats.map((orig) => {
      if (!orig) return orig;
      const mat = orig.clone();
      if ('envMapIntensity' in mat) mat.envMapIntensity = 1.15;
      return mat;
    });
    obj.material = Array.isArray(obj.material) ? upgraded : upgraded[0];
  });

  return wrapper;
}

export function createMallLandmark(scene) {
  const group = new THREE.Group();
  group.position.set(MALL_X, 0, MALL_Z);
  scene.add(group);

  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x20262e, roughness: 0.88, metalness: 0.08, side: THREE.DoubleSide });
  const plazaMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.08 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.55, metalness: 0.1 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.72 });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  // Paved Mall Forecourt & Plaza facing the main road
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(54, 44), plazaMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(10, 0.014, 0);
  plaza.receiveShadow = true;
  group.add(plaza);

  // Front Entrance Gate facing the Main Road (-X side)
  const frontGate = new THREE.Group();
  frontGate.position.set(-13.5, 0, 0);
  frontGate.rotation.y = -Math.PI / 2;
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.4, 1.1), stoneMat);
    pillar.position.set(side * 5.6, 2.7, 0);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.4), trimMat);
    cap.position.set(side * 5.6, 5.5, 0);
    frontGate.add(pillar, cap);
  }
  const archBeam = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.35, 0.95), trimMat);
  archBeam.position.set(0, 5.3, 0);
  frontGate.add(archBeam);

  const gateSignTex = makeMallSignTexture();
  const gateSignMat = new THREE.MeshStandardMaterial({
    map: gateSignTex,
    emissiveMap: gateSignTex,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  for (const faceZ of [-0.49, 0.49]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2.0), gateSignMat);
    sign.position.set(0, 5.3, faceZ);
    if (faceZ < 0) sign.rotation.y = Math.PI;
    frontGate.add(sign);
  }
  group.add(frontGate);

  // Small Side Road curving around the south side of the Mall into the Rear Parking Area
  const sideRoadPoints = [
    new THREE.Vector3(-22, 0, 18.5),
    new THREE.Vector3(-4, 0, 20.5),
    new THREE.Vector3(14, 0, 18.0),
    new THREE.Vector3(24, 0, 10.0),
    new THREE.Vector3(27, 0, -2.0),
    new THREE.Vector3(27, 0, -13.0),
  ];
  const { mesh: sideRoadMesh, curve: sideRoadCurve } = buildCurvedRoadRibbon(sideRoadPoints, 4.2, 0.022, asphaltMat);
  group.add(sideRoadMesh);

  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const pt = sideRoadCurve.getPoint(t);
    const tan = sideRoadCurve.getTangent(t);
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1.7), dashMat);
    dash.rotation.order = 'YXZ';
    dash.rotation.y = Math.atan2(tan.x, tan.z);
    dash.rotation.x = -Math.PI / 2;
    dash.position.set(pt.x, 0.03, pt.z);
    group.add(dash);
  }

  // Mall Rear Parking Area (behind mall.glb: local x = 22..38, z = -15..+2)
  const parkingLot = new THREE.Mesh(new THREE.PlaneGeometry(16, 22), asphaltMat);
  parkingLot.rotation.x = -Math.PI / 2;
  parkingLot.position.set(30.5, 0.02, -6.5);
  parkingLot.receiveShadow = true;
  group.add(parkingLot);

  const bayLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  for (let pz = -14; pz <= 0; pz += 3.5) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.14), bayLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(35.0, 0.028, pz);
    group.add(line);
  }
  const backCurb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 24), curbMat);
  backCurb.position.set(38.2, 0.2, -6.5);
  group.add(backCurb);

  // Parked cars in the Mall rear parking lot
  [
    { url: './models/volk_jetta.glb', x: 34.8, z: -12.2, rotY: -Math.PI / 2 },
    { url: './models/volk_jetta.glb', x: 34.8, z: -5.2, rotY: -Math.PI / 2 },
  ].forEach((spot) => {
    loadGLTF(spot.url, { priority: 'low' })
      .then((gltf) => {
        const car = gltf.scene.clone(true);
        const b = new THREE.Box3().setFromObject(car);
        const s = new THREE.Vector3();
        b.getSize(s);
        car.scale.setScalar(4.4 / Math.max(s.x, s.z, 1));
        car.updateMatrixWorld(true);
        const sb = new THREE.Box3().setFromObject(car);
        car.position.set(spot.x, -sb.min.y, spot.z);
        car.rotation.y = spot.rotY;
        group.add(car);
      })
      .catch(() => {});
  });

  // Front & rear parking lights + architectural illumination on the golden facade
  const frontLight = new THREE.PointLight(0xffe0a3, 18, 42, 1.3);
  frontLight.position.set(-14, 7.5, 0);
  const facadeGlowL = new THREE.PointLight(0xffd27d, 14, 30, 1.3);
  facadeGlowL.position.set(-8, 6.5, -7);
  const facadeGlowR = new THREE.PointLight(0xffd27d, 14, 30, 1.3);
  facadeGlowR.position.set(-8, 6.5, 7);
  const parkingLight = new THREE.PointLight(0xfef3c7, 12, 34, 1.4);
  parkingLight.position.set(31, 7.5, -6);
  group.add(frontLight, facadeGlowL, facadeGlowR, parkingLight);

  loadGLTF(MODEL_URL, { priority: 'high' })
    .then((gltf) => {
      const mall = normalizeMall(gltf.scene);
      group.add(mall);
    })
    .catch((err) => console.warn('[mall.js] Failed to load mall.glb:', err));

  return {
    group,
    setNightMode(isNight) {
      const night = Boolean(isNight);
      frontLight.intensity = night ? 20 : 6;
      facadeGlowL.intensity = night ? 16 : 6;
      facadeGlowR.intensity = night ? 16 : 6;
      parkingLight.intensity = night ? 12 : 2;
      gateSignMat.emissiveIntensity = night ? 1.6 : 0.35;
    },
  };
}
