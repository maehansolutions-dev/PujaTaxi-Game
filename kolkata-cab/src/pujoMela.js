import * as THREE from 'three';
import { loadGLTF } from './gltfCache.js';
import {
  GANGA_NORTH_BANK_Z,
  PUJO_MELA_MAX_X,
  PUJO_MELA_MIN_X,
  PUJO_MELA_NORTH_Z,
  PUJO_MELA_SOUTH_Z,
} from './roadLayout.js';

function makeSignTexture(bg, border, text, sub = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 512, 160);
  g.strokeStyle = border;
  g.lineWidth = 8;
  g.strokeRect(8, 8, 496, 144);
  g.fillStyle = '#fef3c7';
  g.font = 'bold 40px Manrope, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, sub ? 62 : 80);
  if (sub) {
    g.fillStyle = '#fbbf24';
    g.font = '600 22px Manrope, sans-serif';
    g.fillText(sub, 256, 118);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStonePaverTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#17120f';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      const ox = (y / 32) % 2 === 0 ? 0 : 32;
      const tone = 30 + ((x + y) % 24);
      g.fillStyle = `rgb(${tone + 14},${tone + 4},${tone - 6})`;
      g.fillRect((x + ox) % 256 + 2, y + 2, 60, 28);
      g.fillStyle = 'rgba(255,255,255,0.05)';
      g.fillRect((x + ox) % 256 + 2, y + 2, 60, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#6b4226';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = i % 2 === 0 ? 'rgba(40,20,10,0.22)' : 'rgba(180,120,60,0.12)';
    g.fillRect(0, i * 4.3, 256, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGeometricBackdropTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#121215';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 24) {
    for (let x = 0; x < 256; x += 24) {
      g.fillStyle = '#26262b';
      g.beginPath();
      g.moveTo(x + 12, y);
      g.lineTo(x + 24, y + 12);
      g.lineTo(x + 12, y + 24);
      g.lineTo(x, y + 12);
      g.closePath();
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMaritimeMuralTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#d6bfa0';
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#6b5344';
  g.lineWidth = 3;
  for (let y = 170; y < 245; y += 16) {
    g.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      g.quadraticCurveTo(x + 16, y - 8, x + 32, y);
    }
    g.stroke();
  }
  g.fillStyle = '#b98f63';
  g.beginPath();
  g.moveTo(0, 20);
  g.lineTo(140, 45);
  g.lineTo(110, 140);
  g.lineTo(0, 175);
  g.closePath();
  g.fill();
  g.strokeStyle = '#7c2d12';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = '#5c3a21';
  g.beginPath();
  g.moveTo(230, 175);
  g.lineTo(390, 175);
  g.lineTo(420, 130);
  g.lineTo(210, 140);
  g.closePath();
  g.fill();
  g.fillStyle = '#9a3412';
  g.fillRect(275, 55, 65, 75);
  g.fillRect(350, 75, 45, 55);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function beam(p1, p2, r1, r2, mat, seg = 6) {
  const d = new THREE.Vector3().subVectors(p2, p1);
  const L = d.length() || 0.001;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, L, seg), mat);
  m.position.copy(p1).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L));
  return m;
}

export function createPujoMelaLandmark(scene) {
  const group = new THREE.Group();
  const originX = 78;
  const originZ = -948;
  group.position.set(originX, 0, originZ);
  scene.add(group);

  const widthX = PUJO_MELA_MAX_X - PUJO_MELA_MIN_X;
  const depthZ = PUJO_MELA_SOUTH_Z - PUJO_MELA_NORTH_Z;
  const centerLocalX = (PUJO_MELA_MIN_X + PUJO_MELA_MAX_X) * 0.5 - originX;
  const centerLocalZ = (PUJO_MELA_SOUTH_Z + PUJO_MELA_NORTH_Z) * 0.5 - originZ;

  const matTerracotta = new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.72 });
  const matCream = new THREE.MeshStandardMaterial({ color: '#f5efe6', roughness: 0.78 });
  const matGold = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.28, metalness: 0.78 });
  const matBronze = new THREE.MeshStandardMaterial({ color: '#785a3a', roughness: 0.45, metalness: 0.65 });
  const matStone = new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.85 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.4, metalness: 0.75 });
  const matWood = new THREE.MeshStandardMaterial({ map: makeWoodTexture(), roughness: 0.82 });
  const muralMat = new THREE.MeshStandardMaterial({ map: makeMaritimeMuralTexture(), roughness: 0.85 });
  const paverMat = new THREE.MeshStandardMaterial({ map: makeStonePaverTexture(), roughness: 0.92 });

  // 1. Stone-paved Mela Prangan Ground Plaza
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(widthX, depthZ), paverMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(centerLocalX, 0.015, centerLocalZ);
  plaza.receiveShadow = true;
  group.add(plaza);

  // 2. ZONE 1: MELA GATE (West entrance facing main road opposite Howrah Station)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(PUJO_MELA_MIN_X + 4 - originX, 0, 8);
  gateGroup.rotation.y = -Math.PI / 2;
  [-6.8, 6.8].forEach((px) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 3.2), matTerracotta);
    base.position.set(px, 0.6, 0);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 9, 12), matTerracotta);
    p.position.set(px, 5.5, 0);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 8), matGold);
    cap.position.set(px, 11.1, 0);
    gateGroup.add(base, p, cap);
  });
  const gateBeam = new THREE.Mesh(new THREE.BoxGeometry(16.5, 2.6, 2.6), matTerracotta);
  gateBeam.position.set(0, 10.6, 0);
  gateGroup.add(gateBeam);

  const gateSignMat = new THREE.MeshBasicMaterial({
    map: makeSignTexture('#7c2d12', '#fbbf24', 'MELA PRANGAN', 'Banger Rathkatha • Durga Puja'),
  });
  for (const fz of [-1.35, 1.35]) {
    const gateSign = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.2), gateSignMat);
    gateSign.position.set(0, 10.6, fz);
    if (fz < 0) gateSign.rotation.y = Math.PI;
    gateGroup.add(gateSign);
  }
  for (let x = -6.2; x <= 6.2; x += 0.9) {
    const dip = Math.cos((x / 6.2) * Math.PI * 0.5) * 1.1;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshBasicMaterial({ color: Math.round(x * 10) % 2 === 0 ? '#fbbf24' : '#f97316' })
    );
    bulb.position.set(x, 9.2 - dip * 0.6, 1.35);
    gateGroup.add(bulb);
  }
  const gateLight = new THREE.PointLight('#fbbf24', 18, 36, 1.4);
  gateLight.position.set(0, 9.5, 3);
  gateGroup.add(gateLight);
  group.add(gateGroup);

  // 3. ZONE 2: NORTH DUMDUM SHIP-THEMED PANDAL & 3D MAA DURGA SANCTUM (centered at local 0, -14)
  const pandalGroup = new THREE.Group();
  pandalGroup.position.set(0, 0, -14);
  group.add(pandalGroup);

  // Maritime Mural Approach Walls
  [-10, 10].forEach((wx) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, 5, 14), muralMat);
    wall.position.set(wx, 2.5, 18);
    pandalGroup.add(wall);
  });

  // Bronze Mariner Statue with Spyglass
  const marinerGroup = new THREE.Group();
  const ped = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.6), matTerracotta);
  ped.position.y = 0.7;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.3, 10), matBronze);
  legs.position.y = 2.05;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.45, 1.4, 12), matBronze);
  torso.position.y = 3.35;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), matBronze);
  head.position.y = 4.35;
  const turban = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.15, 8, 16), matBronze);
  turban.rotation.x = Math.PI / 2;
  turban.position.y = 4.55;
  const spyglass = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.15, 8), matGold);
  spyglass.rotation.z = Math.PI / 2.3;
  spyglass.position.set(0.45, 4.35, 0.35);
  marinerGroup.add(ped, legs, torso, head, turban, spyglass);
  marinerGroup.position.set(-7.5, 0, 19);
  marinerGroup.rotation.y = 0.45;
  pandalGroup.add(marinerGroup);

  // Red Carpet Pandal Floor & Cream Niche Walls
  const pandalFloor = new THREE.Mesh(
    new THREE.BoxGeometry(22, 0.3, 28),
    new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.7 })
  );
  pandalFloor.position.set(0, 0.15, -2);
  pandalFloor.receiveShadow = true;
  pandalGroup.add(pandalFloor);

  [-10.8, 10.8].forEach((sx) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.6, 9, 28), matCream);
    sw.position.set(sx, 4.5, -2);
    pandalGroup.add(sw);
    for (let nz = 8; nz >= -12; nz -= 4) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.9, 1.6), matTerracotta);
      frame.position.set(sx > 0 ? sx - 0.12 : sx + 0.12, 4.4, nz);
      const niche = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 1.2), new THREE.MeshBasicMaterial({ color: '#fde68a' }));
      niche.position.set(sx > 0 ? sx - 0.18 : sx + 0.18, 4.4, nz);
      const doll = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 0.9, 8), new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.6 }));
      doll.position.set(sx > 0 ? sx - 0.45 : sx + 0.45, 4.2, nz);
      pandalGroup.add(frame, niche, doll);
    }
  });

  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(22, 10.5, 0.8),
    new THREE.MeshStandardMaterial({ map: makeGeometricBackdropTexture(), roughness: 0.75 })
  );
  backWall.position.set(0, 5.2, -16.2);
  pandalGroup.add(backWall);

  for (let cz = 11; cz >= -15; cz -= 1.8) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(22, 0.35, 0.32), matTerracotta);
    slat.position.set(0, 9.2, cz);
    pandalGroup.add(slat);
  }
  for (let lz = 7; lz >= -11; lz -= 5) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), matGold);
    cord.position.set(0, 8.4, lz);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.95, 12), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
    lantern.position.set(0, 7.5, lz);
    pandalGroup.add(cord, lantern);
  }

  [-8, -4, 4, 8].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 8.8, 12), matWood);
    col.position.set(cx, 4.4, 11.8);
    pandalGroup.add(col);
  });
  const rathBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 2),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('#450a0a', '#fbbf24', 'বঙ্গের রথকথা', 'BANGER RATHKATHA') })
  );
  rathBanner.position.set(0, 7.8, 12.2);
  pandalGroup.add(rathBanner);

  // 3 Ship Prows on the Pandal Roof
  [-6.2, 0, 6.2].forEach((sx) => {
    const shipG = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.ConeGeometry(2.6, 7.2, 8), matWood);
    hull.rotation.x = Math.PI / 2.15;
    const prowTip = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.8, 6), matGold);
    prowTip.rotation.x = Math.PI / 3;
    prowTip.position.set(0, 1.9, 3.2);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 7.8, 8), matWood);
    mast.position.set(0, 4.2, -0.8);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.2), muralMat);
    sail.position.set(0, 4.5, -0.65);
    shipG.add(hull, prowTip, mast, sail);
    shipG.position.set(sx, 10.6, 11.5);
    pandalGroup.add(shipG);
  });

  // 3D Maa Durga Sanctum & Altar
  const durgaAltar = new THREE.Group();
  durgaAltar.position.set(0, 0, -11.5);
  const altarBase = new THREE.Mesh(new THREE.BoxGeometry(9.2, 1.5, 4.2), matTerracotta);
  altarBase.position.y = 0.75;
  durgaAltar.add(altarBase);

  [-4.1, 4.1].forEach((px) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 9.2, 12), matGold);
    p.position.set(px, 5.8, 0.2);
    durgaAltar.add(p);
  });
  const mandapArch = new THREE.Mesh(new THREE.BoxGeometry(9.8, 1.2, 1.1), matTerracotta);
  mandapArch.position.set(0, 10.2, 0.3);
  durgaAltar.add(mandapArch);

  [-2.4, 0, 2.4].forEach((lx) => {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.9, 10), matGold);
    stand.position.set(lx, 1.95, 1.15);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), new THREE.MeshBasicMaterial({ color: '#fde047' }));
    flame.position.set(lx, 2.5, 1.15);
    durgaAltar.add(stand, flame);
  });

  loadGLTF('./models/pujo/durga_murti.glb', { priority: 'normal' })
    .then((gltf) => {
      const murti = gltf.scene.clone(true);
      const box = new THREE.Box3().setFromObject(murti);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const scaleFactor = size.y > 0 ? 7.4 / size.y : 1;
      murti.scale.setScalar(scaleFactor);
      murti.position.set(-center.x * scaleFactor, 1.5 - box.min.y * scaleFactor, -0.15 - center.z * scaleFactor);
      durgaAltar.add(murti);
    })
    .catch(() => {});

  const pandalLight1 = new THREE.PointLight('#fde68a', 22, 36, 1.3);
  pandalLight1.position.set(0, 7.2, -10.5);
  const pandalLight2 = new THREE.PointLight('#fb923c', 18, 36, 1.3);
  pandalLight2.position.set(0, 7.2, 4);
  pandalGroup.add(durgaAltar, pandalLight1, pandalLight2);

  // Dan Patra
  const danGroup = new THREE.Group();
  const danBox = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 1.5, 16), matGold);
  danBox.position.y = 0.85;
  const danLid = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), matGold);
  danLid.position.y = 1.6;
  const danSign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.55), new THREE.MeshBasicMaterial({ map: makeSignTexture('#451a03', '#fbbf24', 'DAN PATRA') }));
  danSign.position.set(0, 2.4, 0);
  danGroup.add(danBox, danLid, danSign);
  danGroup.position.set(4.5, 0, -8.5);
  pandalGroup.add(danGroup);

  // 4. ZONE 3: CULTURAL STAGE / SANSKRITIK ANUSHTHAN (West side of Mela Plaza)
  const stageGroup = new THREE.Group();
  const stageDeck = new THREE.Mesh(new THREE.BoxGeometry(10, 1.4, 16), matTerracotta);
  stageDeck.position.y = 0.7;
  const stageBack = new THREE.Mesh(new THREE.BoxGeometry(0.8, 7, 16), new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.7 }));
  stageBack.position.set(-4.6, 4.9, 0);
  const stageSign = new THREE.Mesh(
    new THREE.PlaneGeometry(9.6, 1.7),
    new THREE.MeshBasicMaterial({ map: makeSignTexture('#7f1d1d', '#fbbf24', 'SANSKRITIK ANUSHTHAN', 'Live Bangla Songs & Dance') })
  );
  stageSign.rotation.y = Math.PI / 2;
  stageSign.position.set(4.5, 7.2, 0);
  stageGroup.add(stageDeck, stageBack, stageSign);

  const dancers = [];
  [-3.2, 0, 3.2].forEach((dz, i) => {
    const d = new THREE.Group();
    const dTorso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.45, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: i === 1 ? '#f59e0b' : '#ec4899', roughness: 0.5 })
    );
    dTorso.position.y = 1.1;
    const dHd = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.6 }));
    dHd.position.y = 2.15;
    d.add(dTorso, dHd);
    d.position.set(0.8, 1.4, dz);
    stageGroup.add(d);
    dancers.push(d);
  });
  stageGroup.position.set(-34, 0, 26);
  const stageLight = new THREE.PointLight('#f472b6', 18, 30, 1.3);
  stageLight.position.set(4, 7.5, 0);
  stageGroup.add(stageLight);
  group.add(stageGroup);

  // 5. ZONE 4: REALISTIC FERRIS WHEEL (Nagordola from ultimate.html)
  const ferrisGroup = new THREE.Group();
  ferrisGroup.position.set(-34, 0, -40);
  ferrisGroup.rotation.y = 0.4;
  const wheelRing = new THREE.Group();
  wheelRing.position.y = 14;
  ferrisGroup.add(wheelRing);

  const steel = new THREE.MeshStandardMaterial({ color: '#c9ced9', metalness: 0.9, roughness: 0.32 });
  const red = new THREE.MeshStandardMaterial({ color: '#d6283f', metalness: 0.55, roughness: 0.38 });
  const white = new THREE.MeshStandardMaterial({ color: '#f1f1ee', metalness: 0.3, roughness: 0.45 });
  const R = 10.5;
  const Ri = 7.7;
  [-0.9, 0.9].forEach((zz) => {
    const t1 = new THREE.Mesh(new THREE.TorusGeometry(R, 0.16, 10, 64), steel);
    t1.position.z = zz;
    const t2 = new THREE.Mesh(new THREE.TorusGeometry(Ri, 0.1, 8, 48), steel);
    t2.position.z = zz;
    wheelRing.add(t1, t2);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      wheelRing.add(
        beam(
          new THREE.Vector3(Math.cos(a) * 0.9, Math.sin(a) * 0.9, zz),
          new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, zz),
          0.055,
          0.055,
          i % 2 ? red : white,
          6
        )
      );
    }
  });
  const cabinPalette = ['#ff3b5c', '#ffb300', '#26c6da', '#7cb342', '#ab47bc', '#ff7043'];
  const pivots = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    const px = Math.cos(a) * R;
    const py = Math.sin(a) * R;
    wheelRing.add(beam(new THREE.Vector3(px, py, -1.0), new THREE.Vector3(px, py, 1.0), 0.07, 0.07, steel, 6));
    const pv = new THREE.Group();
    pv.position.set(px, py, 0);
    pv.userData.phase = k;
    wheelRing.add(pv);
    pivots.push(pv);
    const cab = new THREE.Group();
    cab.position.y = -1.9;
    pv.add(cab);
    const col = new THREE.MeshStandardMaterial({ color: cabinPalette[k % 6], metalness: 0.45, roughness: 0.35 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 1.65), matWood);
    floor.position.y = -0.62;
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 1.9, 14, 1, false, 0, Math.PI), col);
    roof.rotation.x = Math.PI / 2;
    roof.rotation.z = Math.PI;
    roof.position.y = 0.55;
    cab.add(floor, roof);
  }
  [-1.9, 1.9].forEach((zz) =>
    [-1, 1].forEach((sx) => {
      const hubP = new THREE.Vector3(0, 14, zz);
      [8.4, 5.9].forEach((fx, li) => {
        ferrisGroup.add(beam(new THREE.Vector3(sx * fx, 0, zz), hubP, 0.3, 0.2, li ? white : red, 8));
      });
    })
  );
  const ferrisLight1 = new THREE.PointLight('#ff4fa0', 18, 36, 1.3);
  ferrisLight1.position.set(0, 14, 5);
  const ferrisLight2 = new THREE.PointLight('#42c8ff', 14, 32, 1.3);
  ferrisLight2.position.set(0, 4, 6);
  ferrisGroup.add(ferrisLight1, ferrisLight2);
  group.add(ferrisGroup);

  // 6. ZONE 5: FOOD STALLS WITH 3D SHOWCASED FOODS (East side of Mela Plaza)
  const stalls = [
    { id: 'biryani', name: 'ROYAL BIRYANI', sub: 'Chicken & Mutton Handi', color: '#b91c1c', z: -20 },
    { id: 'rolls', name: 'EGG & CHICKEN ROLL', sub: 'Tawa Fresh • Rs 30 / 50', color: '#0284c7', z: -8 },
    { id: 'sweets', name: 'HOT JALEBI & PHUCHKA', sub: 'Crispy & Syrup Fresh', color: '#d97706', z: 4 },
  ];
  stalls.forEach((st) => {
    const sg = new THREE.Group();
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 6.2), matWood);
    counter.position.set(-2.6, 0.6, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 6.4), new THREE.MeshStandardMaterial({ color: st.color, roughness: 0.6 }));
    back.position.set(1.2, 2.1, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.3, 6.8), new THREE.MeshStandardMaterial({ color: st.color, roughness: 0.5 }));
    roof.position.set(-0.6, 4.2, 0);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.3),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('#1e1b4b', '#fbbf24', st.name, st.sub) })
    );
    sign.rotation.y = -Math.PI / 2;
    sign.position.set(-3.05, 3.6, 0);
    sg.add(counter, back, roof, sign);

    if (st.id === 'biryani') {
      const handi = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 12), matGold);
      handi.position.set(-3.1, 1.45, -1.0);
      sg.add(handi);
    } else if (st.id === 'rolls') {
      const tawa = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 16), darkSteelMat);
      tawa.position.set(-3.1, 1.2, -1.1);
      sg.add(tawa);
    } else {
      const jTray = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 0.08, 16), matGold);
      jTray.position.set(-3.1, 1.2, -1.0);
      sg.add(jTray);
    }
    sg.position.set(34, 0, st.z);
    group.add(sg);
  });
  const foodLight = new THREE.PointLight('#fb923c', 18, 32, 1.3);
  foodLight.position.set(30, 6, -8);
  group.add(foodLight);

  // 7. ZONE 6: GANGA GHAT & BENGALI NOUKA (BOAT) WITH CHHOI & MAJHI ON NORTH BANK (z = GANGA_NORTH_BANK_Z)
  const ghatLocalZ = GANGA_NORTH_BANK_Z - originZ;
  for (let step = 0; step < 6; step++) {
    const ghatStep = new THREE.Mesh(new THREE.BoxGeometry(36, 0.48, 1.9), matStone);
    ghatStep.position.set(0, -0.15 - step * 0.34, ghatLocalZ + step * 1.6);
    ghatStep.receiveShadow = true;
    group.add(ghatStep);
  }
  const ghatLight = new THREE.PointLight('#ffd28a', 18, 36, 1.3);
  ghatLight.position.set(0, 4.5, ghatLocalZ + 4);
  group.add(ghatLight);

  const boatGroup = new THREE.Group();
  boatGroup.position.set(0, -2.05, ghatLocalZ + 14);
  boatGroup.rotation.y = Math.PI / 2;
  group.add(boatGroup);

  loadGLTF('./models/pujo/boat_lamp.glb', { priority: 'low' })
    .then((gltf) => {
      const lampBoat = gltf.scene.clone(true);
      lampBoat.rotation.y = Math.PI;
      lampBoat.scale.set(2.05, 1.95, 2.0);
      lampBoat.position.set(0, 0.08, 0.15);
      lampBoat.traverse((child) => {
        if (child.isMesh && child.material && child.material.emissiveMap) {
          child.material.emissive = new THREE.Color('#ffaa33');
          child.material.emissiveIntensity = 1.6;
        }
      });
      boatGroup.add(lampBoat);
    })
    .catch(() => {});

  loadGLTF('./models/pujo/boat_canopy.glb', { priority: 'low' })
    .then((gltf) => {
      const canopy = gltf.scene.clone(true);
      canopy.scale.set(0.42, 0.44, 0.38);
      canopy.position.set(0, 0.56, 0.22);
      boatGroup.add(canopy);
    })
    .catch(() => {});

  loadGLTF('./models/pujo/majhi.glb', { priority: 'low' })
    .then((gltf) => {
      const sailor = gltf.scene.clone(true);
      sailor.rotation.y = Math.PI;
      sailor.scale.setScalar(0.68);
      sailor.position.set(-0.08, 0.45, 2.2);
      boatGroup.add(sailor);
    })
    .catch(() => {});

  const boatLanternLight = new THREE.PointLight('#ffb870', 10, 18, 1.5);
  boatLanternLight.position.set(0, 1.8, -2.0);
  boatGroup.add(boatLanternLight);

  return {
    group,
    update(dt, timeSec) {
      wheelRing.rotation.z += dt * 0.36;
      for (const pv of pivots) {
        pv.rotation.z = -wheelRing.rotation.z + Math.sin(timeSec * 1.2 + pv.userData.phase) * 0.03;
      }
      dancers.forEach((d, idx) => {
        d.position.y = 1.4 + Math.abs(Math.sin(timeSec * 3.8 + idx)) * 0.18;
        d.rotation.y = Math.sin(timeSec * 2.2 + idx) * 0.45;
      });
      boatGroup.position.y = -2.05 + Math.sin(timeSec * 1.8) * 0.08;
      boatGroup.rotation.z = Math.sin(timeSec * 1.3) * 0.035;
      boatGroup.rotation.x = Math.cos(timeSec * 1.1) * 0.025;
    },
    setNightMode(isNight) {
      const night = Boolean(isNight);
      gateLight.intensity = night ? 18 : 2;
      pandalLight1.intensity = night ? 22 : 4;
      pandalLight2.intensity = night ? 18 : 4;
      stageLight.intensity = night ? 18 : 2;
      ferrisLight1.intensity = night ? 18 : 2;
      ferrisLight2.intensity = night ? 14 : 2;
      foodLight.intensity = night ? 18 : 2;
      ghatLight.intensity = night ? 18 : 2;
      boatLanternLight.intensity = night ? 10 : 0;
    },
  };
}
