import * as THREE from 'three';
import {
  GANGA_NORTH_BANK_Z,
  GANGA_SOUTH_BANK_Z,
  HOWRAH_BRIDGE_DECK_Y,
  HOWRAH_BRIDGE_END_Z,
  HOWRAH_BRIDGE_START_Z,
  HOWRAH_BRIDGE_Z,
  getBridgeElevationY,
  roadCenterX,
} from './roadLayout.js';

function makeGangaWaterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Light pale silvery-cream / soft warm silt tone (matches sunlit Hooghly river water, not desert sand)
  ctx.fillStyle = '#d4cfc2';
  ctx.fillRect(0, 0, 512, 512);

  let seed = 61234;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  // Flowing pale sky-silver ripples & soft silt current streaks
  for (let i = 0; i < 950; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 18 + rand() * 72;
    const h = 1.5 + rand() * 3.2;
    ctx.fillStyle = rand() > 0.45
      ? `rgba(242, 240, 232, ${0.12 + rand() * 0.2})`
      : `rgba(176, 168, 148, ${0.08 + rand() * 0.14})`;
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeWaterNormalTexture() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      // Multi-frequency river ripple slopes (tileable across 2*PI)
      const dx =
        Math.cos(u * 3 + v * 2) * 0.35 +
        Math.cos(u * 7 - v * 5) * 0.25 +
        Math.cos(u * 13 + v * 11) * 0.18;
      const dy =
        Math.sin(u * 2 + v * 4) * 0.35 +
        Math.sin(u * 6 - v * 9) * 0.28 +
        Math.sin(u * 11 + v * 15) * 0.2;
      const nx = -dx * 0.42;
      const ny = -dy * 0.42;
      const nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(90, 10);
  tex.needsUpdate = true;
  return tex;
}

function makeHowrahStationFacadeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Heritage terracotta red-brick body
  ctx.fillStyle = '#b43529';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle brick texture variation
  let seed = 71021;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,210,190,0.06)' : 'rgba(60,15,10,0.09)';
    ctx.fillRect(rand() * 1024, rand() * 512, 8 + rand() * 18, 3 + rand() * 5);
  }

  // White rooftop parapet & dentil cornice
  ctx.fillStyle = '#f2ede2';
  ctx.fillRect(0, 0, 1024, 24);
  ctx.fillStyle = '#cfc7b8';
  for (let x = 8; x < 1024; x += 18) ctx.fillRect(x, 24, 9, 8);

  const drawArchBay = (x, y, w, h, darkInterior = true) => {
    const r = w * 0.42;
    const cx = x + w * 0.5;
    const cy = y + r + 4;
    // White arch surround
    ctx.fillStyle = '#f2ede2';
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, Math.PI, 0);
    ctx.lineTo(cx + r + 6, y + h);
    ctx.lineTo(cx - r - 6, y + h);
    ctx.closePath();
    ctx.fill();

    // Inner recessed bay / warm-lit station interior
    ctx.fillStyle = darkInterior ? '#2b2824' : '#3a342c';
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI, 0);
    ctx.lineTo(cx + r, y + h);
    ctx.lineTo(cx - r, y + h);
    ctx.closePath();
    ctx.fill();

    // Window mullions / balcony rail
    ctx.strokeStyle = 'rgba(240, 232, 215, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, y + 6);
    ctx.lineTo(cx, y + h);
    ctx.moveTo(cx - r, y + h * 0.62);
    ctx.lineTo(cx + r, y + h * 0.62);
    ctx.stroke();
  };

  // Top floor smaller arched windows
  for (let i = 0; i < 16; i++) drawArchBay(16 + i * 62, 48, 52, 74, true);
  // 3rd & 2nd floor white-trimmed arched colonnade galleries
  for (let i = 0; i < 12; i++) drawArchBay(16 + i * 83, 144, 70, 92, false);
  for (let i = 0; i < 12; i++) drawArchBay(16 + i * 83, 254, 70, 96, false);
  // Ground floor grand arched concourse portals
  for (let i = 0; i < 8; i++) drawArchBay(18 + i * 124, 368, 108, 142, true);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeHowrahSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#7c1e16';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f4e6c2';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 116);
  ctx.fillStyle = '#ffe599';
  ctx.font = 'bold 46px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOWRAH STATION', 256, 76);
  ctx.font = '600 20px "Segoe UI", sans-serif';
  ctx.fillStyle = '#f5eedc';
  ctx.fillText('EASTERN & SOUTH EASTERN RAILWAY', 256, 106);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBridgeDeckRibbon(zStart, zEnd, segments, leftOffset, rightOffset, yBias = 0) {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = zStart + (zEnd - zStart) * t;
    const cx = roadCenterX(z);
    const y = getBridgeElevationY(z) + yBias;

    positions.push(cx + leftOffset, y, z, cx + rightOffset, y, z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t * 26, 1, t * 26);

    if (i < segments) {
      const b = i * 2;
      // z decreases along segments, so (b, b+1, b+2) winds counter-clockwise facing +Y (upward)
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createHowrahBridgeLandmark(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const riverCenterZ = (GANGA_SOUTH_BANK_Z + GANGA_NORTH_BANK_Z) / 2; // -750
  const riverWidthZ = Math.abs(GANGA_NORTH_BANK_Z - GANGA_SOUTH_BANK_Z) + 16; // 266m

  // 1. Ganga (Hooghly) River water surface — brownish-yellow silty water with animated waves & slow current
  const waterTex = makeGangaWaterTexture();
  const waterNormal = makeWaterNormalTexture();
  const waterUniforms = { uWaterTime: { value: 0 } };
  const waterMat = new THREE.MeshStandardMaterial({
    map: waterTex,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0xffffff,
    emissive: 0x3a372f,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.25,
    envMapIntensity: 1.4,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = waterUniforms.uWaterTime;
    shader.vertexShader = `uniform float uWaterTime;\n` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       float wave1 = sin(position.x * 0.11 + uWaterTime * 1.15) * 0.085;
       float wave2 = cos(position.y * 0.24 - uWaterTime * 0.95 + position.x * 0.05) * 0.055;
       float wave3 = sin((position.x + position.y) * 0.42 + uWaterTime * 1.8) * 0.025;
       transformed.z += wave1 + wave2 + wave3;`
    );
  };
  const riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(4200, riverWidthZ, 96, 28), waterMat);
  riverMesh.rotation.x = -Math.PI / 2;
  riverMesh.position.set(0, -0.32, riverCenterZ);
  riverMesh.receiveShadow = true;
  group.add(riverMesh);

  // 2. Stepped stone riverfront ghats & embankments along both banks
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x7c7568, roughness: 0.88 });
  const mudBankMat = new THREE.MeshStandardMaterial({ color: 0x5d523c, roughness: 0.94 });
  for (const [bankZ, dir] of [[GANGA_SOUTH_BANK_Z, -1], [GANGA_NORTH_BANK_Z, 1]]) {
    for (let step = 0; step < 4; step++) {
      const ghatStep = new THREE.Mesh(new THREE.BoxGeometry(1800, 0.32, 3.2), stoneMat);
      ghatStep.position.set(0, -0.3 + (3 - step) * 0.2, bankZ + dir * (step * 2.4 - 2));
      ghatStep.receiveShadow = true;
      group.add(ghatStep);
    }
    const mudStrip = new THREE.Mesh(new THREE.BoxGeometry(4200, 0.25, 10), mudBankMat);
    mudStrip.position.set(0, -0.36, bankZ + dir * 2);
    group.add(mudStrip);
  }

  // 3. Moored wooden country boats (nouka) on the Ganga
  const boatHullMat = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.85 });
  const boatCanopyMat = new THREE.MeshStandardMaterial({ color: 0xb59c72, roughness: 0.9 });
  const boats = [];
  for (const [bx, bz, ry] of [[-55, -670, 0.2], [72, -715, -0.15], [-92, -820, 0.3], [48, -835, -0.25]]) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.85, 8.5), boatHullMat);
    hull.position.y = 0.25;
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 3.6, 8, 1, false, 0, Math.PI), boatCanopyMat);
    canopy.rotation.z = Math.PI / 2;
    canopy.rotation.y = Math.PI / 2;
    canopy.position.set(0, 0.75, 0);
    boat.add(hull, canopy);
    boat.position.set(bx, -0.28, bz);
    boat.rotation.y = ry;
    group.add(boat);
    boats.push({ mesh: boat, baseY: -0.28, phase: bx * 0.1 });
  }

  // 4. Elevated Bridge Roadway Deck + Sidewalks (z = -595 to -905, following getBridgeElevationY)
  const deckMat = new THREE.MeshStandardMaterial({
    color: 0x2e3338,
    roughness: 0.44,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  const deckMesh = new THREE.Mesh(
    buildBridgeDeckRibbon(HOWRAH_BRIDGE_START_Z, HOWRAH_BRIDGE_END_Z, 64, -9.0, 9.0, 0.02),
    deckMat
  );
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Bridge sidewalks & steel deck edge girders
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x868b90, roughness: 0.76, side: THREE.DoubleSide });
  const girderMat = new THREE.MeshStandardMaterial({ color: 0x5c646c, roughness: 0.45, metalness: 0.72 });
  for (const side of [-1, 1]) {
    const inOff = side > 0 ? 9.0 : -11.4;
    const outOff = side > 0 ? 11.4 : -9.0;
    const walk = new THREE.Mesh(
      buildBridgeDeckRibbon(HOWRAH_BRIDGE_START_Z, HOWRAH_BRIDGE_END_Z, 64, inOff, outOff, 0.16),
      walkMat
    );
    group.add(walk);

    const railOff = side * 11.3;
    const rail = new THREE.Mesh(
      buildBridgeDeckRibbon(HOWRAH_BRIDGE_START_Z, HOWRAH_BRIDGE_END_Z, 64, railOff - 0.15, railOff + 0.15, 1.05),
      girderMat
    );
    group.add(rail);
  }

  // Dashed center lane line across the bridge
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xe6c86e, roughness: 0.6 });
  for (let z = HOWRAH_BRIDGE_START_Z - 6; z > HOWRAH_BRIDGE_END_Z + 6; z -= 10) {
    const y = getBridgeElevationY(z) + 0.04;
    const slopeY = (getBridgeElevationY(z - 1) - getBridgeElevationY(z + 1)) / 2;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 4.5), dashMat);
    dash.position.set(roadCenterX(z), y, z);
    dash.rotation.x = Math.atan(slopeY);
    group.add(dash);
  }

  // 5. Open-Steel Cantilever Howrah Bridge Structure (100% clear roadway, crisp steel lattice)
  const bridgeRoot = new THREE.Group();
  group.add(bridgeRoot);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xaab4be,
    roughness: 0.42,
    metalness: 0.78,
    envMapIntensity: 1.35,
  });
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x6f7378, roughness: 0.85 });

  const beamMatrices = [];
  const beamColors = [];
  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();
  const _mid = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _mat4 = new THREE.Matrix4();
  const _col = new THREE.Color();

  const addBeam = (x1, y1, z1, x2, y2, z2, thickX = 0.45, thickZ = 0.45, hex = 0xb4bec8) => {
    _dir.set(x2 - x1, y2 - y1, z2 - z1);
    const len = _dir.length();
    if (len < 0.05) return;
    _dir.divideScalar(len);
    _quat.setFromUnitVectors(_up, _dir);
    _mid.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, (z1 + z2) * 0.5);
    _scale.set(thickX, len, thickZ);
    _mat4.compose(_mid, _quat, _scale);
    beamMatrices.push(_mat4.clone());
    _col.setHex(hex);
    beamColors.push(_col.clone());
  };

  // Iconic Howrah Bridge top chord height profile (symmetric around z = -750)
  const southTowerZ = -660;
  const northTowerZ = -840;
  const deckY = HOWRAH_BRIDGE_DECK_Y;
  const trussX = 11.7;

  const topChordOffset = (z) => {
    if (z >= southTowerZ) {
      // South anchor arm: -600 (10m) -> -660 (44m)
      const t = (z - (-600)) / (southTowerZ - (-600));
      return 10 + t * 34;
    }
    if (z <= northTowerZ) {
      // North anchor arm: -900 (10m) -> -840 (44m)
      const t = (-900 - z) / (-900 - northTowerZ);
      return 10 + t * 34;
    }
    const distFromCenter = Math.abs(z - HOWRAH_BRIDGE_Z); // 0 at -750, 90 at towers
    if (distFromCenter <= 35) {
      // Central suspended arch span (16m at hinges -> 21m at center)
      const u = distFromCenter / 35;
      return 21 - 5 * u * u;
    }
    // Cantilever arms (16m at hinge -> 44m at tower)
    const u = (distFromCenter - 35) / 55;
    return 16 + 28 * Math.pow(u, 1.15);
  };

  const panelStep = 10;
  for (let z = -600; z > -900; z -= panelStep) {
    const zNext = z - panelStep;
    const yTop1 = deckY + topChordOffset(z);
    const yTop2 = deckY + topChordOffset(zNext);
    const yBot1 = getBridgeElevationY(z) + 0.35;
    const yBot2 = getBridgeElevationY(zNext) + 0.35;
    const yMid1 = (yBot1 + yTop1) * 0.5;
    const yMid2 = (yBot2 + yTop2) * 0.5;

    for (const side of [-1, 1]) {
      const x = side * trussX;
      // Top & bottom chords
      addBeam(x, yTop1, z, x, yTop2, zNext, 0.72, 0.72, 0xc2ccd6);
      addBeam(x, yBot1, z, x, yBot2, zNext, 0.65, 0.65, 0x9aa4ae);
      // Vertical post + mid-panel hanger
      addBeam(x, yBot1, z, x, yTop1, z, 0.56, 0.56, 0xb0bac4);
      const zMid = (z + zNext) * 0.5;
      const yTopMid = (yTop1 + yTop2) * 0.5;
      const yBotMid = (yBot1 + yBot2) * 0.5;
      addBeam(x, yBotMid, zMid, x, yTopMid, zMid, 0.28, 0.28, 0x9ea8b2);
      // K-truss / X-lattice diagonals on side walls
      addBeam(x, yBot1, z, x, yTop2, zNext, 0.38, 0.38, 0xaab4be);
      addBeam(x, yTop1, z, x, yBot2, zNext, 0.38, 0.38, 0x9aa4ae);
      addBeam(x, yMid1, z, x, yBotMid, zMid, 0.24, 0.24, 0x909aa4);
      addBeam(x, yMid2, zNext, x, yBotMid, zMid, 0.24, 0.24, 0x909aa4);
    }

    // High overhead cross-girders & wind bracing (always >= 10m above deck!)
    addBeam(-trussX, yTop1, z, trussX, yTop1, z, 0.55, 0.55, 0xb8c2cc);
    addBeam(-trussX, yTop1, z, trussX, yTop2, zNext, 0.32, 0.32, 0x9aa4ae);
    addBeam(trussX, yTop1, z, -trussX, yTop2, zNext, 0.32, 0.32, 0x9aa4ae);

    // Under-deck floor cross-beams
    addBeam(-trussX, yBot1 - 0.65, z, trussX, yBot1 - 0.65, z, 0.5, 0.5, 0x6f7880);
  }

  // Twin Main Cantilever Towers & Riverbank Concrete Piers at z = -660 and z = -840
  for (const tz of [southTowerZ, northTowerZ]) {
    const towerTopY = deckY + 46;
    for (const side of [-1, 1]) {
      const x = side * trussX;
      // Heavy twin tower legs + concrete pier down into the river
      addBeam(x, -1.5, tz, x, towerTopY, tz, 1.35, 1.45, 0xc8d2dc);
      addBeam(x, -1.5, tz + 3.2, x, deckY + 24, tz, 0.85, 0.85, 0xaab4be);
      addBeam(x, -1.5, tz - 3.2, x, deckY + 24, tz, 0.85, 0.85, 0xaab4be);

      const pier = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 10.5), pierMat);
      pier.position.set(x, 1.4, tz);
      pier.receiveShadow = true;
      bridgeRoot.add(pier);
    }
    // High overhead portal cross-beams on the main towers (clear height >= 13m above deck)
    for (const py of [deckY + 14, deckY + 26, deckY + 38, towerTopY - 0.6]) {
      addBeam(-trussX, py, tz, trussX, py, tz, 0.95, 0.95, 0xc8d2dc);
    }
    addBeam(-trussX, deckY + 14, tz, trussX, deckY + 26, tz, 0.55, 0.55, 0xaab4be);
    addBeam(trussX, deckY + 14, tz, -trussX, deckY + 26, tz, 0.55, 0.55, 0xaab4be);
    addBeam(-trussX, deckY + 26, tz, trussX, deckY + 38, tz, 0.55, 0.55, 0xaab4be);
    addBeam(trussX, deckY + 26, tz, -trussX, deckY + 38, tz, 0.55, 0.55, 0xaab4be);
  }

  const steelGeo = new THREE.BoxGeometry(1, 1, 1);
  const steelMesh = new THREE.InstancedMesh(steelGeo, steelMat, beamMatrices.length);
  steelMesh.castShadow = false;
  steelMesh.receiveShadow = true;
  steelMesh.frustumCulled = false;
  for (let i = 0; i < beamMatrices.length; i++) {
    steelMesh.setMatrixAt(i, beamMatrices[i]);
    steelMesh.setColorAt(i, beamColors[i]);
  }
  steelMesh.instanceMatrix.needsUpdate = true;
  if (steelMesh.instanceColor) steelMesh.instanceColor.needsUpdate = true;
  bridgeRoot.add(steelMesh);

  // 6. HOWRAH STATION along the north/Howrah riverbank (clearly visible from atop Howrah Bridge)
  const stationGroup = new THREE.Group();
  stationGroup.position.set(-82, 0, GANGA_NORTH_BANK_Z - 26); // West side of Howrah-end bank (-901)
  stationGroup.rotation.y = 0.52; // Angled cleanly toward the taxi crossing Howrah Bridge
  group.add(stationGroup);

  const stationFacadeTex = makeHowrahStationFacadeTexture();
  const stationFacadeMat = new THREE.MeshStandardMaterial({
    map: stationFacadeTex,
    emissiveMap: stationFacadeTex,
    emissive: 0xffd2a8,
    emissiveIntensity: 0.65,
    roughness: 0.72,
    metalness: 0.04,
  });
  const stationBrickMat = new THREE.MeshStandardMaterial({
    color: 0xb43529,
    emissive: 0x3b100c,
    emissiveIntensity: 0.35,
    roughness: 0.78,
  });
  const stationWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf2ede2,
    emissive: 0x4a463d,
    emissiveIntensity: 0.35,
    roughness: 0.68,
  });
  const stationRoofMat = new THREE.MeshStandardMaterial({ color: 0x7b251c, roughness: 0.8 });

  // Main 4-story red-and-white arched terminal building (116m wide, 28m tall, 26m deep)
  const mainBuilding = new THREE.Mesh(new THREE.BoxGeometry(116, 28, 26), [
    stationBrickMat,
    stationBrickMat,
    stationRoofMat,
    stationBrickMat,
    stationFacadeMat, // +Z faces South-East toward Ganga River & Howrah Bridge
    stationFacadeMat,
  ]);
  mainBuilding.position.set(0, 14, 0);
  mainBuilding.receiveShadow = true;
  stationGroup.add(mainBuilding);

  // Four projecting red-brick clock/corner towers with white trim & pyramidal roofs
  for (const tx of [-50, -10, 14, 50]) {
    const isCenterPair = Math.abs(tx) < 18;
    const th = isCenterPair ? 37 : 34;
    const tw = isCenterPair ? 9.5 : 10.5;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, 11.5), stationBrickMat);
    tower.position.set(tx, th * 0.5, 11.2);
    tower.receiveShadow = true;

    const band = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.8, 0.9, 12.2), stationWhiteMat);
    band.position.set(tx, th - 0.6, 11.2);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(tw * 0.78, 4.8, 4), stationRoofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(tx, th + 2.4, 11.2);

    for (const wy of [10, 18, 26]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.54, 3.2, 0.5), stationWhiteMat);
      win.position.set(tx, wy, 17.0);
      stationGroup.add(win);
    }
    stationGroup.add(tower, band, roof);
  }

  // Rooftop illuminated "HOWRAH STATION" signboard
  const signMat = new THREE.MeshStandardMaterial({
    map: makeHowrahSignTexture(),
    emissiveMap: makeHowrahSignTexture(),
    emissive: 0xffd27a,
    emissiveIntensity: 1.1,
    roughness: 0.4,
  });
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(24, 5.2, 0.6), signMat);
  signMesh.position.set(-28, 31.0, 12.8);
  stationGroup.add(signMesh);

  // Station forecourt apron
  const apron = new THREE.Mesh(new THREE.BoxGeometry(126, 0.24, 20), new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.85 }));
  apron.position.set(0, 0.12, 22);
  stationGroup.add(apron);

  // 7. Bridge & Howrah Station night illumination (emissive-based to stay within WebGL PointLight shader limits)
  const lampOrbMat = new THREE.MeshBasicMaterial({ color: 0xffe4b8 });
  for (const lz of [-645, -700, -750, -800, -855]) {
    for (const side of [-1, 1]) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lampOrbMat);
      orb.position.set(side * (trussX - 0.8), HOWRAH_BRIDGE_DECK_Y + 6.5, lz);
      group.add(orb);
    }
  }

  return {
    group,
    setNightMode(isNight) {
      waterMat.color.setHex(isNight ? 0x858074 : 0xffffff);
      waterMat.emissiveIntensity = isNight ? 0.45 : 0.08;
      stationFacadeMat.emissiveIntensity = isNight ? 0.65 : 0.0;
      stationBrickMat.emissiveIntensity = isNight ? 0.35 : 0.0;
      stationWhiteMat.emissiveIntensity = isNight ? 0.35 : 0.0;
      signMat.emissiveIntensity = isNight ? 1.15 : 0.25;
      lampOrbMat.color.setHex(isNight ? 0xffe4b8 : 0x8b959e);
    },
    update(dt = 0.016, time = 0) {
      waterUniforms.uWaterTime.value = time;
      // Slow river current + cross-ripple drift
      waterTex.offset.x = (waterTex.offset.x + dt * 0.014) % 1;
      waterTex.offset.y = (waterTex.offset.y + dt * 0.003) % 1;
      waterNormal.offset.x = (waterNormal.offset.x + dt * 0.032) % 1;
      waterNormal.offset.y = (waterNormal.offset.y - dt * 0.012) % 1;
      for (const b of boats) {
        b.mesh.position.y = b.baseY + Math.sin(time * 1.4 + b.phase) * 0.07;
        b.mesh.rotation.z = Math.sin(time * 1.1 + b.phase) * 0.032;
      }
    },
  };
}
