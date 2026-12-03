import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

const DADU_FBX_URL = './models/dancing_dadu.fbx';

function makeKurtaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f3e9d2';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = 'rgba(212, 168, 72, 0.14)';
  for (let y = 0; y < 128; y += 8) ctx.fillRect(0, y, 128, 1);
  ctx.fillStyle = '#c8962e';
  ctx.fillRect(0, 0, 128, 6);
  ctx.fillRect(0, 122, 128, 6);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDhotiTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#f7f3e8';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#9e1f28';
  ctx.fillRect(0, 110, 128, 10);
  ctx.fillStyle = '#d4a338';
  ctx.fillRect(0, 106, 128, 4);
  ctx.fillRect(0, 120, 128, 3);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function findBone(root, shortName) {
  return (
    root.getObjectByName(`mixamorig${shortName}`) ||
    root.getObjectByName(`mixamorig:${shortName}`) ||
    null
  );
}

/**
 * Aligns a limb bone in world space so the vector from bone -> childBone points
 * along `desiredWorldDir`, returning the resulting local quaternion.
 */
function computeAimedLocalQuat(bone, childBone, desiredWorldDir) {
  if (!bone || !childBone || !bone.parent) return bone?.quaternion.clone() ?? new THREE.Quaternion();
  bone.updateMatrixWorld(true);
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  bone.getWorldPosition(p0);
  childBone.getWorldPosition(p1);
  const currentDir = p1.sub(p0).normalize();
  const targetDir = desiredWorldDir.clone().normalize();
  const deltaWorld = new THREE.Quaternion().setFromUnitVectors(currentDir, targetDir);

  const worldQ = new THREE.Quaternion();
  bone.getWorldQuaternion(worldQ);
  const newWorldQ = deltaWorld.multiply(worldQ);

  const parentWorldQ = new THREE.Quaternion();
  bone.parent.getWorldQuaternion(parentWorldQ);
  return parentWorldQ.invert().multiply(newWorldQ);
}

export function createDancingDadu(scene, { x = -10.5, z = -6.5, y = 0.14 } = {}) {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = 0;
  scene.add(root);

  const daduLight = new THREE.PointLight(0xffe6c4, 1.5, 8.0, 1.4);
  daduLight.position.set(0.2, 2.35, 1.6);
  root.add(daduLight);

  let daduModel = null;
  const bones = {};
  const restQuat = {};
  const downQuat = {};
  const _swingQuat = new THREE.Quaternion();
  const _xAxis = new THREE.Vector3(1, 0, 0);

  const state = {
    x,
    z,
    minZ: z - 6.0,
    maxZ: z + 3.5,
    dir: -1,
    walkPhase: 0,
    pauseTimer: 1.5,
    waveTimer: 0,
    greeted: false,
  };

  setTimeout(() => {
    const loader = new FBXLoader();
    loader.load(
      DADU_FBX_URL,
      (fbx) => {
        fbx.animations = [];
        fbx.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(fbx);
      const size = new THREE.Vector3();
      box.getSize(size);
      const scale = 1.72 / (size.y > 0.01 ? size.y : 172);
      fbx.scale.setScalar(scale);

      fbx.updateMatrixWorld(true);
      const scaledBox = new THREE.Box3().setFromObject(fbx);
      const ctr = new THREE.Vector3();
      scaledBox.getCenter(ctr);
      fbx.position.x -= ctr.x;
      fbx.position.z -= ctr.z;
      fbx.position.y -= scaledBox.min.y;

      const kurtaMat = new THREE.MeshStandardMaterial({
        map: makeKurtaTexture(),
        color: 0xffffff,
        roughness: 0.65,
        metalness: 0.06,
      });
      const dhotiMat = new THREE.MeshStandardMaterial({
        map: makeDhotiTexture(),
        color: 0xffffff,
        roughness: 0.8,
        metalness: 0.02,
      });
      const mojariMat = new THREE.MeshStandardMaterial({
        color: 0x6b2d14,
        roughness: 0.55,
        metalness: 0.12,
      });

      const toRemove = [];
      let headMesh = null;
      fbx.traverse((obj) => {
        if (!obj.isMesh) return;
        const name = (obj.name || '').toLowerCase();
        // Remove Western hat & cigar (keep teeth so mouth isn't a dark hollow)
        if (name.includes('hat') || name.includes('cigar')) {
          toRemove.push(obj);
          return;
        }
        obj.castShadow = false;
        obj.receiveShadow = true;
        obj.frustumCulled = false;

        if (name.includes('jacket')) obj.material = kurtaMat;
        else if (name.includes('pants')) obj.material = dhotiMat;
        else if (name.includes('shoes')) obj.material = mojariMat;
        else if (name.includes('head')) headMesh = obj;
      });
      for (const m of toRemove) {
        m.parent?.remove(m);
        m.geometry?.dispose();
      }

      const boneNames = [
        'Hips', 'Spine', 'Spine2', 'Neck', 'Head',
        'LeftArm', 'LeftForeArm', 'LeftHand',
        'RightArm', 'RightForeArm', 'RightHand',
        'LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg',
      ];
      for (const bName of boneNames) {
        const b = findBone(fbx, bName);
        if (b) {
          bones[bName] = b;
          restQuat[bName] = b.quaternion.clone();
        }
      }

      // Compute exact world-aligned "arms hanging naturally at sides" quaternions
      fbx.updateMatrixWorld(true);
      if (bones.LeftArm && bones.LeftForeArm) {
        downQuat.LeftArm = computeAimedLocalQuat(bones.LeftArm, bones.LeftForeArm, new THREE.Vector3(0.22, -1, 0.05));
        bones.LeftArm.quaternion.copy(downQuat.LeftArm);
      }
      if (bones.RightArm && bones.RightForeArm) {
        downQuat.RightArm = computeAimedLocalQuat(bones.RightArm, bones.RightForeArm, new THREE.Vector3(-0.22, -1, 0.05));
        bones.RightArm.quaternion.copy(downQuat.RightArm);
      }
      fbx.updateMatrixWorld(true);
      if (bones.LeftForeArm && bones.LeftHand) {
        downQuat.LeftForeArm = computeAimedLocalQuat(bones.LeftForeArm, bones.LeftHand, new THREE.Vector3(0.10, -1, 0.18));
        bones.LeftForeArm.quaternion.copy(downQuat.LeftForeArm);
      }
      if (bones.RightForeArm && bones.RightHand) {
        downQuat.RightForeArm = computeAimedLocalQuat(bones.RightForeArm, bones.RightHand, new THREE.Vector3(-0.10, -1, 0.18));
        bones.RightForeArm.quaternion.copy(downQuat.RightForeArm);
      }

      // Attach Indian Uttariya shawl & low marigold mala lower on his chest (never near chin)
      if (bones.Spine2) {
        const shawlMat = new THREE.MeshStandardMaterial({ color: 0x9b1b30, roughness: 0.74 });
        const goldBorderMat = new THREE.MeshStandardMaterial({ color: 0xd9a436, roughness: 0.45, metalness: 0.35 });
        const shawl = new THREE.Mesh(new THREE.BoxGeometry(14, 34, 7), shawlMat);
        shawl.position.set(13, 0, 3);
        shawl.rotation.set(0.08, 0.1, -0.15);
        const shawlBorder = new THREE.Mesh(new THREE.BoxGeometry(14.4, 3.5, 7.4), goldBorderMat);
        shawlBorder.position.set(0, -15, 0);
        shawl.add(shawlBorder);
        bones.Spine2.add(shawl);

        const malaMat = new THREE.MeshStandardMaterial({ color: 0xff9514, roughness: 0.68 });
        const mala = new THREE.Mesh(new THREE.TorusGeometry(10, 1.6, 5, 10), malaMat);
        mala.position.set(0, 3, 5);
        mala.rotation.x = Math.PI / 2 - 0.55;
        bones.Spine2.add(mala);
      }

      // Measure Head_Geo bounds in Head bone space for properly positioned spectacles & white mustache
      if (bones.Head && headMesh) {
        bones.Head.updateMatrixWorld(true);
        const hBox = new THREE.Box3().setFromObject(headMesh);
        const hCenter = new THREE.Vector3();
        const hSize = new THREE.Vector3();
        hBox.getCenter(hCenter);
        hBox.getSize(hSize);

        // Convert world eye/nose positions into Head bone local space
        const invHead = new THREE.Matrix4().copy(bones.Head.matrixWorld).invert();
        const eyeWorldY = hBox.min.y + hSize.y * 0.56;
        const eyeWorldZ = hBox.max.z + 0.012;
        const eyeOffsetX = hSize.x * 0.21;

        const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.85 });
        const localEye = new THREE.Vector3();
        for (const side of [-1, 1]) {
          localEye.set(hCenter.x + side * eyeOffsetX, eyeWorldY, eyeWorldZ).applyMatrix4(invHead);
          const lensRim = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.32, 4, 10), rimMat);
          lensRim.position.copy(localEye);
          bones.Head.add(lensRim);
        }
        const bridgeLocal = new THREE.Vector3(hCenter.x, eyeWorldY + 0.005, eyeWorldZ).applyMatrix4(invHead);
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.35), rimMat);
        bridge.position.copy(bridgeLocal);
        bones.Head.add(bridge);

        // Neat silver-white Bengali Dadu mustache covering upper lip cleanly
        const stacheLocal = new THREE.Vector3(
          hCenter.x,
          hBox.min.y + hSize.y * 0.33,
          hBox.max.z - 0.008
        ).applyMatrix4(invHead);
        const stacheMat = new THREE.MeshStandardMaterial({ color: 0xe8e4da, roughness: 0.85 });
        const stache = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.6, 2.0), stacheMat);
        stache.position.copy(stacheLocal);
        bones.Head.add(stache);
      }

      root.add(fbx);
      daduModel = fbx;
    },
    undefined,
    () => {}
  );
  }, 700);

  function update(dt, time, playerX, playerZ, isNight, onGreet) {
    const dist = Math.hypot(playerX - state.x, playerZ - state.z);
    daduLight.intensity = isNight && dist < 24 ? 1.5 : 0;
    if (!daduModel) return;

    if (state.waveTimer > 0) state.waveTimer = Math.max(0, state.waveTimer - dt);

    let walking = false;
    if (dist > 5.8) {
      state.greeted = false;
    }
    if (dist < 4.8) {
      const targetYaw = Math.atan2(playerX - state.x, playerZ - state.z);
      let diff = targetYaw - root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      root.rotation.y += diff * Math.min(1, dt * 4.5);

      if (!state.greeted && dist < 4.2) {
        state.greeted = true;
        state.waveTimer = 2.6;
        onGreet?.();
      }
    } else {
      if (state.pauseTimer > 0) {
        state.pauseTimer -= dt;
      } else {
        walking = true;
        const speed = 1.05;
        state.z += state.dir * speed * dt;
        state.walkPhase += dt * 4.8;
        if (state.z <= state.minZ) {
          state.z = state.minZ;
          state.dir = 1;
          state.pauseTimer = 2.2;
        } else if (state.z >= state.maxZ) {
          state.z = state.maxZ;
          state.dir = -1;
          state.pauseTimer = 2.2;
        }
        const walkYaw = state.dir > 0 ? 0 : Math.PI;
        let diff = walkYaw - root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        root.rotation.y += diff * Math.min(1, dt * 5);
      }
    }

    const stride = walking ? Math.sin(state.walkPhase) : 0;
    const walkBob = walking ? Math.abs(Math.sin(state.walkPhase)) * 0.022 : 0;
    root.position.set(state.x, y + walkBob, state.z);

    // Apply natural downward arm quaternions + gentle walking swing
    if (bones.LeftArm && downQuat.LeftArm) {
      _swingQuat.setFromAxisAngle(_xAxis, -stride * 0.24);
      bones.LeftArm.quaternion.copy(downQuat.LeftArm).multiply(_swingQuat);
    }
    if (bones.LeftForeArm && downQuat.LeftForeArm) {
      bones.LeftForeArm.quaternion.copy(downQuat.LeftForeArm);
    }
    if (bones.RightArm && downQuat.RightArm) {
      const wavePitch = state.waveTimer > 0 ? -1.45 + Math.sin(time * 8.5) * 0.25 : stride * 0.24;
      _swingQuat.setFromAxisAngle(_xAxis, wavePitch);
      bones.RightArm.quaternion.copy(downQuat.RightArm).multiply(_swingQuat);
    }
    if (bones.RightForeArm && downQuat.RightForeArm) {
      if (state.waveTimer > 0) {
        _swingQuat.setFromAxisAngle(_xAxis, -0.45 + Math.sin(time * 9.5) * 0.35);
        bones.RightForeArm.quaternion.copy(downQuat.RightForeArm).multiply(_swingQuat);
      } else {
        bones.RightForeArm.quaternion.copy(downQuat.RightForeArm);
      }
    }

    // Gentle natural leg stride
    if (bones.LeftUpLeg && restQuat.LeftUpLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, stride * 0.28);
      bones.LeftUpLeg.quaternion.copy(restQuat.LeftUpLeg).multiply(_swingQuat);
    }
    if (bones.RightUpLeg && restQuat.RightUpLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, -stride * 0.28);
      bones.RightUpLeg.quaternion.copy(restQuat.RightUpLeg).multiply(_swingQuat);
    }
    if (bones.LeftLeg && restQuat.LeftLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, Math.max(0, -stride) * 0.30);
      bones.LeftLeg.quaternion.copy(restQuat.LeftLeg).multiply(_swingQuat);
    }
    if (bones.RightLeg && restQuat.RightLeg) {
      _swingQuat.setFromAxisAngle(_xAxis, Math.max(0, stride) * 0.30);
      bones.RightLeg.quaternion.copy(restQuat.RightLeg).multiply(_swingQuat);
    }
    if (bones.Spine && restQuat.Spine) {
      _swingQuat.setFromAxisAngle(_xAxis, Math.sin(time * 1.8) * 0.012);
      bones.Spine.quaternion.copy(restQuat.Spine).multiply(_swingQuat);
    }
  }

  return {
    root,
    update,
  };
}
