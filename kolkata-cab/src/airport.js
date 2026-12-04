import * as THREE from 'three';
import {
  AIRPORT_ARRIVALS_Y,
  AIRPORT_ENTRANCE_X,
  AIRPORT_ENTRANCE_Z,
  getFlyoverCenterX,
  getFlyoverElevationY,
} from './roadLayout.js';
import { loadGLTF } from './gltfCache.js';

function makeSignTexture(text, subtext, { bg = '#0e1b2a', fg = '#f8fafc', accent = '#facc15', width = 1024, height = 192 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accent;
  ctx.font = 'bold 42px Manrope, sans-serif';
  ctx.fillText(text, width / 2, subtext ? height * 0.38 : height * 0.5);

  if (subtext) {
    ctx.fillStyle = fg;
    ctx.font = '600 28px Manrope, sans-serif';
    ctx.fillText(subtext, width / 2, height * 0.72);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function getAirportPedestrianY(x, z, prevY = 0) {
  // 1st-floor Arrivals concourse walkway along the terminal (z = 2 .. 40)
  if (x >= -20.8 && x <= -17.2 && z >= 2 && z <= 40) {
    return AIRPORT_ARRIVALS_Y;
  }
  // Pedestrian ramp sloping smoothly down to Taxi Parking (z = 40 .. 48)
  if (x >= -20.8 && x <= -17.2 && z > 40 && z < 48) {
    const t = (48 - z) / 8;
    return AIRPORT_ARRIVALS_Y * t;
  }
  // Flyover bridge & curving ramps (climbable from both ends, or walkable from 1st-floor Arrivals)
  if (z >= -48 && z <= 66) {
    const cx = getFlyoverCenterX(z);
    if (Math.abs(x - cx) <= 5.4) {
      const bridgeY = getFlyoverElevationY(z);
      // If player is already on the ground under the elevated section, stay under it;
      // if on the ramp/deck (within 1.6m of bridge height), follow the bridge!
      if (Math.abs(prevY - bridgeY) <= 1.6 || bridgeY <= 1.2) {
        return bridgeY;
      }
    }
  }
  return 0;
}

function buildCurvedRailRibbon(zStart, zEnd, offsetX, yOffset, halfW, height, segments, mat) {
  const positions = [];
  const indices = [];
  const pushQuad = (a, b, c, d) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const samples = [];
  for (let i = 0; i <= segments; i++) {
    const z = zStart + ((zEnd - zStart) * i) / segments;
    const cx = getFlyoverCenterX(z);
    const y = getFlyoverElevationY(z) + yOffset;
    const dx = getFlyoverCenterX(z + 0.25) - getFlyoverCenterX(z - 0.25);
    const len = Math.hypot(dx, 0.5) || 1;
    const nx = 0.5 / len;
    const nz = -dx / len;
    const rx = cx + nx * offsetX;
    const rz = z + nz * offsetX;
    samples.push({
      tL: [rx - nx * halfW, y + height, rz - nz * halfW],
      tR: [rx + nx * halfW, y + height, rz + nz * halfW],
      bL: [rx - nx * halfW, y, rz - nz * halfW],
      bR: [rx + nx * halfW, y, rz + nz * halfW],
    });
  }
  for (let i = 0; i < samples.length - 1; i++) {
    const s0 = samples[i];
    const s1 = samples[i + 1];
    pushQuad(s0.tL, s0.tR, s1.tR, s1.tL);
    pushQuad(s0.bL, s0.tL, s1.tL, s1.bL);
    pushQuad(s0.tR, s0.bR, s1.bR, s1.tR);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildCurvedFlyoverMesh(zStart, zEnd, halfWidth, thickness, segments, mat) {
  const positions = [];
  const normals = [];
  const indices = [];

  const pushQuad = (a, b, c, d, n) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    for (let i = 0; i < 4; i++) normals.push(...n);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  const samples = [];
  for (let i = 0; i <= segments; i++) {
    const z = zStart + ((zEnd - zStart) * i) / segments;
    const cx = getFlyoverCenterX(z);
    const y = getFlyoverElevationY(z);
    const dx = getFlyoverCenterX(z + 0.25) - getFlyoverCenterX(z - 0.25);
    const dz = 0.5;
    const len = Math.hypot(dx, dz) || 1;
    // Perpendicular in XZ
    const nx = dz / len;
    const nz = -dx / len;
    samples.push({
      topL: [cx - nx * halfWidth, y, z - nz * halfWidth],
      topR: [cx + nx * halfWidth, y, z + nz * halfWidth],
      botL: [cx - nx * halfWidth, Math.max(-0.05, y - thickness), z - nz * halfWidth],
      botR: [cx + nx * halfWidth, Math.max(-0.05, y - thickness), z + nz * halfWidth],
    });
  }

  for (let i = 0; i < samples.length - 1; i++) {
    const s0 = samples[i];
    const s1 = samples[i + 1];
    // Top road surface
    pushQuad(s0.topL, s0.topR, s1.topR, s1.topL, [0, 1, 0]);
    // Bottom soffit
    pushQuad(s0.botR, s0.botL, s1.botL, s1.botR, [0, -1, 0]);
    // Left side wall
    pushQuad(s0.botL, s0.topL, s1.topL, s1.botL, [-1, 0, 0]);
    // Right side wall
    pushQuad(s0.topR, s0.botR, s1.botR, s1.topR, [1, 0, 0]);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function normalizeFlyoverVehicle(rawScene, targetLength, forwardIsNegZ) {
  const wrapper = new THREE.Group();
  const model = rawScene.clone(true);
  wrapper.add(model);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(wrapper);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.x > size.z * 1.15) {
    model.rotation.y = Math.PI / 2;
    wrapper.updateMatrixWorld(true);
    box.setFromObject(wrapper);
    box.getSize(size);
  }
  const len = size.z > 0.05 ? size.z : 1;
  model.scale.multiplyScalar(targetLength / len);
  if (forwardIsNegZ) model.rotation.y += Math.PI;

  wrapper.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(wrapper);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;
  return wrapper;
}

function createParkedPlane() {
  const plane = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.28, metalness: 0.15 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.38, metalness: 0.25 });
  const darkGlassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.8 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35, metalness: 0.1 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 18.5, 20), whiteMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.position.y = 2.6;
  plane.add(fuselage);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.55, 4.2, 20), whiteMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 2.55, -11.35);
  plane.add(nose);

  const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 1.7), darkGlassMat);
  cockpit.position.set(0, 3.22, -9.6);
  cockpit.rotation.x = 0.28;
  plane.add(cockpit);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.22, 3.2), bellyMat);
    wing.position.set(side * 6.4, 2.05, 0.4);
    wing.rotation.y = side * -0.26;
    plane.add(wing);
  }

  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.2, 3.1), saffronMat);
  vTail.position.set(0, 5.4, 9.6);
  vTail.rotation.x = 0.28;
  plane.add(vTail);

  return plane;
}

export function createKolkataAirport(scene, { taxiBays = [] } = {}) {
  const group = new THREE.Group();
  scene.add(group);

  const tarmacMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.88, metalness: 0.08 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78, metalness: 0.08 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.82, metalness: 0.1, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x7dd3fc,
    roughness: 0.12,
    metalness: 0.15,
    transmission: 0.35,
    transparent: true,
    opacity: 0.82,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.55,
  });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.55, metalness: 0.1 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.38, metalness: 0.55 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 });

  // Runway + Apron pad behind terminal
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(78, 130), tarmacMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(-72, 0.015, 60);
  apron.receiveShadow = true;
  group.add(apron);

  const plane = createParkedPlane();
  plane.position.set(-54, 0, 21);
  plane.rotation.y = -Math.PI / 2;
  group.add(plane);

  // Load the uploaded 3D Airport Terminal model (optimized to ~151k tris / 5.9 MB)
  const terminalHolder = new THREE.Group();
  group.add(terminalHolder);

  loadGLTF('./models/hnl_international_airport_walkway.glb', { priority: 'high' })
    .then((gltf) => {
      terminalHolder.clear();
      const model = gltf.scene.clone(true);
      const wrapper = new THREE.Group();
      wrapper.add(model);
      wrapper.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(wrapper);
      const size = new THREE.Vector3();
      box.getSize(size);
      if (size.x > size.z) {
        model.rotation.y = Math.PI / 2;
        wrapper.updateMatrixWorld(true);
        box.setFromObject(wrapper);
        box.getSize(size);
      }

      const targetLengthZ = 38;
      const scale = targetLengthZ / (size.z > 0.1 ? size.z : 1);
      model.scale.multiplyScalar(scale);

      wrapper.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(wrapper);
      const center = new THREE.Vector3();
      scaledBox.getCenter(center);

      // Flush front edge behind the 1st-floor Arrivals walkway (x = -20.8), centered at z = 21
      model.position.x -= scaledBox.max.x + 20.8;
      model.position.z -= center.z - 21;
      model.position.y -= scaledBox.min.y;

      model.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.castShadow = false;
        obj.receiveShadow = true;
      });
      terminalHolder.add(wrapper);

      // Enclose the open cut-away ends (z = 2 and z = 40) so side views look finished
      const finalBox = new THREE.Box3().setFromObject(wrapper);
      const fSize = new THREE.Vector3();
      const fCenter = new THREE.Vector3();
      finalBox.getSize(fSize);
      finalBox.getCenter(fCenter);
      for (const endZ of [finalBox.min.z + 0.25, finalBox.max.z - 0.25]) {
        const endWall = new THREE.Mesh(new THREE.BoxGeometry(fSize.x * 0.96, fSize.y * 0.72, 0.45), wallMat);
        endWall.position.set(fCenter.x, fSize.y * 0.36, endZ);
        const endGlass = new THREE.Mesh(new THREE.BoxGeometry(fSize.x * 0.82, fSize.y * 0.28, 0.52), glassMat);
        endGlass.position.set(fCenter.x, fSize.y * 0.54, endZ);
        terminalHolder.add(endWall, endGlass);
      }
    })
    .catch(() => {});

  // 1st-Floor Arrivals Concourse Platform extending along the entire terminal (z = 2 .. 40, x = -20.8 .. -17.2)
  const arrivalsWalkway = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.36, 38), concreteMat);
  arrivalsWalkway.position.set(-19.0, AIRPORT_ARRIVALS_Y - 0.18, 21);
  arrivalsWalkway.receiveShadow = true;
  group.add(arrivalsWalkway);

  // Pedestrian Ramp sloping down from 1st-floor Arrivals (z = 40, y = 4.2) to Taxi Parking (z = 48, y = 0)
  const rampLen = Math.hypot(8, AIRPORT_ARRIVALS_Y);
  const pedRamp = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.32, rampLen), concreteMat);
  pedRamp.position.set(-19.0, AIRPORT_ARRIVALS_Y * 0.5 - 0.16, 44);
  pedRamp.rotation.x = Math.atan2(AIRPORT_ARRIVALS_Y, 8);
  pedRamp.receiveShadow = true;
  group.add(pedRamp);

  // Main Airport Sign above Arrivals
  const mainSignTex = makeSignTexture(
    "NETAJI SUBHAS CHANDRA BOSE INT'L AIRPORT",
    'KOLKATA (CCU) · 1ST FLOOR: ARRIVALS · GROUND: DEPARTURES'
  );
  const mainSign = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 3.0),
    new THREE.MeshBasicMaterial({ map: mainSignTex })
  );
  mainSign.rotation.y = Math.PI / 2;
  mainSign.position.set(-20.4, 10.6, 21);
  group.add(mainSign);

  // 1st Floor Arrivals Exit Sign & Directional Sign to Taxi Parking (Right)
  const arrivalsSignTex = makeSignTexture('ARRIVALS · 1ST FLOOR', 'TAXI PARKING ON RIGHT (FOLLOW RAMP →)', {
    bg: '#0f172a',
    accent: '#fde047',
    width: 768,
    height: 160,
  });
  const arrivalsSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.35),
    new THREE.MeshBasicMaterial({ map: arrivalsSignTex })
  );
  arrivalsSign.rotation.y = Math.PI / 2;
  arrivalsSign.position.set(-20.4, AIRPORT_ARRIVALS_Y + 3.0, AIRPORT_ENTRANCE_Z);
  group.add(arrivalsSign);

  // Ground Floor Departures Sign (under the flyover)
  const depSignTex = makeSignTexture('DEPARTURES · GROUND FLOOR', 'DROP-OFF LANE UNDER FLYOVER', {
    bg: '#111827',
    accent: '#38bdf8',
    width: 768,
    height: 160,
  });
  const depSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.35),
    new THREE.MeshBasicMaterial({ map: depSignTex })
  );
  depSign.rotation.y = Math.PI / 2;
  depSign.position.set(-20.4, 2.7, 21);
  group.add(depSign);

  // Ground Floor Departures roadway passing UNDER the continuous elevated platform (x = -17.5 .. -11.5, y = 0)
  const depRoad = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 60), tarmacMat);
  depRoad.rotation.x = -Math.PI / 2;
  depRoad.position.set(-14.5, 0.015, 21);
  depRoad.receiveShadow = true;
  group.add(depRoad);

  const roadDashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (let dz = -6; dz <= 44; dz += 6) {
    const depDash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.6), roadDashMat);
    depDash.rotation.x = -Math.PI / 2;
    depDash.position.set(-14.5, 0.025, dz);
    group.add(depDash);
  }

  // Widened Continuous Elevated Flyover Platform (10.8m wide, z = 2..40) + Curving Ramps + Ground Join (-48..66)
  const flyoverMesh = buildCurvedFlyoverMesh(-48, 66, 5.4, 0.45, 96, tarmacMat);
  group.add(flyoverMesh);

  // Center median divider between left-going and right-coming carriageways
  const dividerMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.65 });
  group.add(buildCurvedRailRibbon(-20, 66, 0, 0, 0.22, 0.32, 72, concreteMat));
  group.add(buildCurvedRailRibbon(-20, 66, 0, 0.32, 0.18, 0.08, 72, dividerMat));

  // Concrete parapet curbs & metallic steel guardrails along BOTH outer edges (±5.25m)
  for (const side of [-1, 1]) {
    group.add(buildCurvedRailRibbon(-20, 66, side * 5.25, 0, 0.16, 0.52, 72, concreteMat));
    group.add(buildCurvedRailRibbon(-20, 66, side * 5.25, 0.86, 0.06, 0.10, 72, steelMat));
    group.add(buildCurvedRailRibbon(-20, 66, side * 5.25, 0.64, 0.05, 0.07, 72, steelMat));
  }
  // Vertical guardrail posts every 3m along both outer edges
  const postGeo = new THREE.BoxGeometry(0.09, 0.52, 0.09);
  for (let dz = -19; dz <= 64; dz += 3) {
    const cx = getFlyoverCenterX(dz);
    const y = getFlyoverElevationY(dz);
    const dx = getFlyoverCenterX(dz + 0.25) - getFlyoverCenterX(dz - 0.25);
    const len = Math.hypot(dx, 0.5) || 1;
    const nx = 0.5 / len;
    const nz = -dx / len;
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, steelMat);
      post.position.set(cx + nx * side * 5.25, y + 0.72, dz + nz * side * 5.25);
      group.add(post);
    }
  }

  // Bridge streetlamps along the outer parapet
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4a0 });
  for (const lz of [-12, 4, 21, 38, 54]) {
    const cx = getFlyoverCenterX(lz);
    const y = getFlyoverElevationY(lz);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 8), steelMat);
    pole.position.set(cx + 5.32, y + 2.5, lz);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), steelMat);
    arm.position.set(cx + 4.65, y + 4.55, lz);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.18), lampBulbMat);
    bulb.position.set(cx + 4.1, y + 4.48, lz);
    group.add(pole, arm, bulb);
  }

  // Continuous curved lane dashes on BOTH sides of the divider (-2.6m left, +2.6m right)
  for (let dz = -44; dz <= 62; dz += 4.5) {
    const y0 = getFlyoverElevationY(dz - 1.0);
    const y1 = getFlyoverElevationY(dz + 1.0);
    const x0 = getFlyoverCenterX(dz - 1.0);
    const x1 = getFlyoverCenterX(dz + 1.0);
    const rotY = Math.atan2(x1 - x0, 2.0);
    const rotX = -Math.PI / 2 - Math.atan2(y1 - y0, 2.0);
    for (const laneOff of [-2.6, 2.6]) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.0), roadDashMat);
      dash.rotation.order = 'YXZ';
      dash.rotation.y = rotY;
      dash.rotation.x = rotX;
      dash.position.set((x0 + x1) * 0.5 + laneOff, (y0 + y1) * 0.5 + 0.025, dz);
      group.add(dash);
    }
  }

  // Flyover support pillars along the continuous elevated platform
  for (const pz of [4, 15, 27, 38]) {
    for (const px of [-15.8, -7.4]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, AIRPORT_ARRIVALS_Y, 12), concreteMat);
      pillar.position.set(px, AIRPORT_ARRIVALS_Y * 0.5, pz);
      group.add(pillar);
    }
  }

  // Taxi Parking Lot on the right of the terminal (x = -32 .. -16, z = 44 .. 68, y = 0)
  const parkingPad = new THREE.Mesh(new THREE.PlaneGeometry(18, 25), tarmacMat);
  parkingPad.rotation.x = -Math.PI / 2;
  parkingPad.position.set(-22.5, 0.018, 56);
  parkingPad.receiveShadow = true;
  group.add(parkingPad);

  const parkSignTex = makeSignTexture('PRE-PAID TAXI PARKING', '7 TAXIS WAITING · BOARD ANY TAXI (CTRL+B)', {
    bg: '#18181b',
    accent: '#facc15',
    width: 768,
    height: 160,
  });
  const parkSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 1.2),
    new THREE.MeshBasicMaterial({ map: parkSignTex })
  );
  parkSign.position.set(-21.5, 2.7, 48.5);
  const parkPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8), steelMat);
  parkPostL.position.set(-24.0, 1.4, 48.5);
  const parkPostR = parkPostL.clone();
  parkPostR.position.x = -19.0;
  group.add(parkSign, parkPostL, parkPostR);

  // Yellow parking bay outlines for all 7 taxis
  const bayMarkersGroup = new THREE.Group();
  taxiBays.forEach((bay) => {
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.2),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = bay.heading;
    pad.position.set(bay.x, 0.024, bay.z);
    bayMarkersGroup.add(pad);
  });
  group.add(bayMarkersGroup);

  // Warm canopy, departures, and parking lights
  const canopyLight = new THREE.PointLight(0xffedd5, 6.5, 34, 1.5);
  canopyLight.position.set(AIRPORT_ENTRANCE_X, AIRPORT_ARRIVALS_Y + 3.2, AIRPORT_ENTRANCE_Z);
  const depLight = new THREE.PointLight(0xbae6fd, 5.0, 26, 1.5);
  depLight.position.set(-14.5, 3.2, 21);
  const parkingLight = new THREE.PointLight(0xfef08a, 6.0, 36, 1.5);
  parkingLight.position.set(-22, 6.2, 56);
  group.add(canopyLight, depLight, parkingLight);

  // Left-hand traffic on the widened flyover:
  // Going North (-Z, dir = -1) uses left carriageway (laneOffset = -2.6)
  // Coming South (+Z, dir = +1) uses right carriageway (laneOffset = +2.6)
  const flyoverSpecs = [
    { url: './models/taxi_new.glb', length: 4.45, forwardIsNegZ: true, laneOffset: -2.6, dir: -1, z: -18, speed: 10.5 },
    { url: './models/volk_jetta.glb', length: 4.45, forwardIsNegZ: false, laneOffset: 2.6, dir: 1, z: -2, speed: 11.8 },
    { url: './models/bus1.glb', length: 8.4, forwardIsNegZ: false, laneOffset: -2.6, dir: -1, z: 16, speed: 8.8 },
    { url: './models/taxi_new.glb', length: 4.45, forwardIsNegZ: true, laneOffset: 2.6, dir: 1, z: 26, speed: 11.0 },
    { url: './models/volk_jetta.glb', length: 4.45, forwardIsNegZ: false, laneOffset: -2.6, dir: -1, z: 48, speed: 11.4 },
    { url: './models/bus2.glb', length: 8.4, forwardIsNegZ: false, laneOffset: 2.6, dir: 1, z: 58, speed: 9.0 },
  ];
  const flyoverCars = flyoverSpecs.map((spec) => {
    const holder = new THREE.Group();
    holder.rotation.order = 'YXZ';
    group.add(holder);
    loadGLTF(spec.url, { priority: 'high' })
      .then((gltf) => {
        holder.add(normalizeFlyoverVehicle(gltf.scene, spec.length, spec.forwardIsNegZ));
      })
      .catch(() => {});
    return {
      mesh: holder,
      z: spec.z,
      speed: spec.speed,
      currentSpeed: spec.speed,
      laneOffset: spec.laneOffset,
      dir: spec.dir,
      length: spec.length,
      honkCooldown: 0,
    };
  });

  function update(dt, ctx = null) {
    for (const fc of flyoverCars) {
      if (fc.honkCooldown > 0) fc.honkCooldown = Math.max(0, fc.honkCooldown - dt);

      const fcX = getFlyoverCenterX(fc.z) + fc.laneOffset;
      const fcY = getFlyoverElevationY(fc.z);
      let targetSpeed = fc.speed;
      let shouldHonk = false;

      // Check proximity to player on foot, player's taxi, and other flyover cars in same lane
      const obstacles = [];
      if (ctx) {
        if (ctx.mode !== 'taxi') {
          obstacles.push({ x: ctx.playerX, y: ctx.playerY, z: ctx.playerZ, pad: 3.2 + fc.length * 0.5, isPlayer: true });
        }
        obstacles.push({ x: ctx.taxiX, y: ctx.taxiY, z: ctx.taxiZ, pad: 4.8 + fc.length * 0.5, isPlayer: true });
      }
      for (const other of flyoverCars) {
        if (other === fc || other.dir !== fc.dir) continue;
        obstacles.push({
          x: getFlyoverCenterX(other.z) + other.laneOffset,
          y: getFlyoverElevationY(other.z),
          z: other.z,
          pad: (other.length + fc.length) * 0.5 + 2.2,
          isPlayer: false,
        });
      }

      for (const obs of obstacles) {
        if (Math.abs(obs.y - fcY) > 2.2) continue;
        const dzAhead = (obs.z - fc.z) * fc.dir;
        const dxSide = Math.abs(obs.x - fcX);
        if (dzAhead > 0 && dzAhead < obs.pad + 7.5 && dxSide < 2.3) {
          if (dzAhead <= obs.pad) {
            targetSpeed = 0;
            if (obs.isPlayer) shouldHonk = true;
          } else {
            const ratio = (dzAhead - obs.pad) / 7.5;
            targetSpeed = Math.min(targetSpeed, fc.speed * ratio);
            if (obs.isPlayer && ratio < 0.7) shouldHonk = true;
          }
        }
      }

      if (shouldHonk && fc.honkCooldown <= 0) {
        fc.honkCooldown = 2.6;
        ctx?.onHonk?.();
      }

      fc.currentSpeed = THREE.MathUtils.lerp(fc.currentSpeed, targetSpeed, Math.min(1, dt * 6));
      fc.z += fc.dir * fc.currentSpeed * dt;
      if (fc.dir > 0 && fc.z > 66) fc.z = -48;
      if (fc.dir < 0 && fc.z < -48) fc.z = 66;

      const y = getFlyoverElevationY(fc.z);
      const cx = getFlyoverCenterX(fc.z);
      const zAhead = fc.z + 0.5 * fc.dir;
      const zBehind = fc.z - 0.5 * fc.dir;
      const dx = getFlyoverCenterX(zAhead) - getFlyoverCenterX(zBehind);
      const dy = getFlyoverElevationY(zAhead) - getFlyoverElevationY(zBehind);
      const dz = zAhead - zBehind;
      const ds = Math.hypot(dx, dz) || 1;
      fc.mesh.position.set(cx + fc.laneOffset, y, fc.z);
      fc.mesh.rotation.y = Math.atan2(dx, dz);
      fc.mesh.rotation.x = -Math.atan2(dy, ds);
    }
  }

  function setNightMode(isNight) {
    const night = Boolean(isNight);
    canopyLight.intensity = night ? 7.5 : 1.8;
    depLight.intensity = night ? 5.5 : 1.2;
    parkingLight.intensity = night ? 6.5 : 1.4;
    glassMat.emissiveIntensity = night ? 0.65 : 0.15;
  }

  function setBayMarkersVisible(visible) {
    bayMarkersGroup.visible = Boolean(visible);
  }

  update(0.016);

  return {
    group,
    update,
    setNightMode,
    setBayMarkersVisible,
  };
}
